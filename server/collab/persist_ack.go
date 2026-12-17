package collab

import (
	"encoding/binary"
	"hash/fnv"
)

// messagePersistAck is a server → client note that an update was stored.
// y-websocket uses 0 (sync), 1 (awareness), 2 (auth), and 3 (query awareness).
const messagePersistAck = 4

// PersistAckMessage is [4, 8-byte big-endian FNV-1a 64 of the stored update].
func PersistAckMessage(updateData []byte) []byte {
	sum := fnv1a64(updateData)
	msg := make([]byte, 9)
	msg[0] = messagePersistAck
	binary.BigEndian.PutUint64(msg[1:], sum)
	return msg
}

func fnv1a64(data []byte) uint64 {
	h := fnv.New64a()
	_, _ = h.Write(data)
	return h.Sum64()
}
