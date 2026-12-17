package collab

import (
	"log"
	"sync"
	"time"

	"github.com/gorilla/websocket"
	"weave/server/db"
)

type Client struct {
	ID     string
	Room   *Room
	Conn   *websocket.Conn
	Send   chan []byte
	mu     sync.Mutex
	closed bool
}

// SendMsg delivers a message to the client. It returns false once the
// client's send channel has been closed, instead of panicking.
func (c *Client) SendMsg(msg []byte) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed {
		return false
	}
	c.Send <- msg
	return true
}

// TrySend delivers a message without blocking. A full buffer returns false
// and leaves the channel open.
func (c *Client) TrySend(msg []byte) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed {
		return false
	}
	select {
	case c.Send <- msg:
		return true
	default:
		return false
	}
}

// CloseSend closes the outbound channel at most once.
func (c *Client) CloseSend() {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed {
		return
	}
	c.closed = true
	close(c.Send)
}

type Room struct {
	DocID      string
	Clients    map[*Client]bool
	Broadcast  chan []byte
	Register   chan *Client
	Unregister chan *Client
	mu         sync.RWMutex
}

type RoomManager struct {
	rooms map[string]*Room
	mu    sync.RWMutex
}

var Manager = &RoomManager{
	rooms: make(map[string]*Room),
}

func (rm *RoomManager) GetOrCreateRoom(docID string) *Room {
	rm.mu.Lock()
	defer rm.mu.Unlock()

	room, exists := rm.rooms[docID]
	if !exists {
		room = &Room{
			DocID:      docID,
			Clients:    make(map[*Client]bool),
			Broadcast:  make(chan []byte, 256),
			Register:   make(chan *Client),
			Unregister: make(chan *Client),
		}
		rm.rooms[docID] = room
		go room.Run()
	}
	return room
}

func (r *Room) Run() {
	for {
		select {
		case client := <-r.Register:
			r.mu.Lock()
			r.Clients[client] = true
			r.mu.Unlock()
			log.Printf("[Collab] Client joined doc room %s (total: %d)", r.DocID, len(r.Clients))

			// Send stored updates to newly joined client
			go r.sendInitialState(client)

		case client := <-r.Unregister:
			r.mu.Lock()
			if _, ok := r.Clients[client]; ok {
				delete(r.Clients, client)
				client.CloseSend()
			}
			clientCount := len(r.Clients)
			r.mu.Unlock()
			log.Printf("[Collab] Client left doc room %s (remaining: %d)", r.DocID, clientCount)

		case msg := <-r.Broadcast:
			r.mu.RLock()
			for client := range r.Clients {
				if !client.TrySend(msg) {
					client.CloseSend()
					delete(r.Clients, client)
				}
			}
			r.mu.RUnlock()
		}
	}
}

// sendInitialState loads all stored updates from SQLite and sends them as Yjs sync step 2,
// followed by sync step 1.
func (r *Room) sendInitialState(client *Client) {
	rows, err := db.DB.Query("SELECT update_data FROM document_updates WHERE doc_id = ? ORDER BY id ASC", r.DocID)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var updateData []byte
			if err := rows.Scan(&updateData); err == nil && len(updateData) > 0 {
				// Construct messageSync (0), messageYjsSyncStep2 (1), varUint8Array(updateData)
				msg := []byte{0, 1}
				msg = append(msg, writeVarUint(uint64(len(updateData)))...)
				msg = append(msg, updateData...)
				if !client.SendMsg(msg) {
					return
				}
			}
		}
	}

	// Send SyncStep1 with an empty state vector: [0, 0, 1, 0]
	// (Sync msg 0, SyncStep1 0, varUint(len)=1, state vector of an empty doc = [0]).
	// NOTE: [0, 0, 0] (len 0) is NOT a valid state vector and makes y-protocols
	// throw "Unexpected end of array" on every client connect.
	client.SendMsg([]byte{0, 0, 1, 0})
}

// PersistUpdate saves an incremental Yjs binary update to SQLite.
// Byte-identical updates are stored only once: clients echo their full state
// back on every sync, so without dedup each page load would append a full copy.
func (r *Room) PersistUpdate(updateData []byte) error {
	if len(updateData) == 0 {
		return nil
	}
	_, err := db.DB.Exec(`
		INSERT INTO document_updates (doc_id, update_data)
		SELECT ?, ?
		WHERE NOT EXISTS (
			SELECT 1 FROM document_updates WHERE doc_id = ? AND update_data = ?
		)`, r.DocID, updateData, r.DocID, updateData)
	if err != nil {
		log.Printf("[Collab] Error persisting update for doc %s: %v", r.DocID, err)
		return err
	}

	// Update document's updated_at
	now := time.Now().Format("2006-01-02 15:04:05")
	_, _ = db.DB.Exec("UPDATE documents SET updated_at = ? WHERE id = ?", now, r.DocID)
	return nil
}

// Helper varUint functions for Yjs protocol
func writeVarUint(val uint64) []byte {
	var buf []byte
	for val >= 0x80 {
		buf = append(buf, byte(val&0x7f)|0x80)
		val >>= 7
	}
	buf = append(buf, byte(val&0x7f))
	return buf
}

func readVarUint(buf []byte) (uint64, int) {
	var val uint64
	var shift uint
	for i, b := range buf {
		val |= uint64(b&0x7f) << shift
		if b&0x80 == 0 {
			return val, i + 1
		}
		shift += 7
	}
	return val, len(buf)
}
