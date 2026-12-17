package collab

import (
	"log"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true // Allow all origins for dev / CORS
	},
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
}

const (
	writeWait      = 10 * time.Second
	pongWait       = 60 * time.Second
	pingPeriod     = (pongWait * 9) / 10
	maxMessageSize = 10 * 1024 * 1024 // 10MB
)

func ServeDocWS(w http.ResponseWriter, r *http.Request) {
	docID := chi.URLParam(r, "id")
	if docID == "" {
		http.Error(w, "missing doc id", http.StatusBadRequest)
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("[Collab] WebSocket upgrade error: %v", err)
		return
	}

	room := Manager.GetOrCreateRoom(docID)
	client := &Client{
		ID:   uuid.New().String(),
		Room: room,
		Conn: conn,
		Send: make(chan []byte, 256),
	}

	room.Register <- client

	go client.writePump()
	go client.readPump()
}

func (c *Client) readPump() {
	defer func() {
		c.Room.Unregister <- c
		c.Conn.Close()
	}()

	c.Conn.SetReadLimit(maxMessageSize)
	c.Conn.SetReadDeadline(time.Now().Add(pongWait))
	c.Conn.SetPongHandler(func(string) error {
		c.Conn.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})

	for {
		messageType, message, err := c.Conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("[Collab] WebSocket read error: %v", err)
			}
			break
		}

		if messageType != websocket.BinaryMessage || len(message) == 0 {
			continue
		}

		// Yjs Protocol handling
		// message[0] == 0: messageSync
		// message[0] == 1: messageAwareness
		msgType := message[0]

		if msgType == 0 && len(message) >= 2 {
			syncType := message[1]
			// syncType == 1 (SyncStep2) or syncType == 2 (Update)
			if syncType == 1 || syncType == 2 {
				// Parse update data
				// message is: [0, syncType, ...varUint(length), ...updateBytes]
				if len(message) > 2 {
					length, n := readVarUint(message[2:])
					if n > 0 && len(message) >= 2+n+int(length) {
						updateData := message[2+n : 2+n+int(length)]
						if err := c.Room.PersistUpdate(updateData); err == nil && len(updateData) > 0 {
							ack := PersistAckMessage(updateData)
							if !c.TrySend(ack) {
								log.Printf("[Collab] Persist ack dropped for doc %s", c.Room.DocID)
							}
						}
					}
				}
			}
		}

		// Broadcast message to all other connected clients in the room
		c.Room.mu.RLock()
		for otherClient := range c.Room.Clients {
			if otherClient != c {
				if !otherClient.TrySend(message) {
					otherClient.CloseSend()
					delete(c.Room.Clients, otherClient)
				}
			}
		}
		c.Room.mu.RUnlock()
	}
}

func (c *Client) writePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		c.Conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.Send:
			c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				// Channel closed by room
				c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			if err := c.Conn.WriteMessage(websocket.BinaryMessage, message); err != nil {
				return
			}

		case <-ticker.C:
			c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.Conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
