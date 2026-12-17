package collab

import (
	"encoding/binary"
	"hash/fnv"
	"testing"
)

func TestSendAfterCloseDoesNotPanic(t *testing.T) {
	client := &Client{Send: make(chan []byte, 1)}
	client.CloseSend()
	client.CloseSend()
	if client.SendMsg([]byte{1}) {
		t.Fatal("send after close should fail")
	}
	if client.TrySend([]byte{1}) {
		t.Fatal("try send after close should fail")
	}
}

func TestPersistAckMessageMatchesFNV1a(t *testing.T) {
	update := []byte{0x01, 0x02, 0x03}
	msg := PersistAckMessage(update)
	if len(msg) != 9 {
		t.Fatalf("ack length = %d, want 9", len(msg))
	}
	if msg[0] != messagePersistAck {
		t.Fatalf("ack type = %d, want %d", msg[0], messagePersistAck)
	}

	h := fnv.New64a()
	_, _ = h.Write(update)
	if got := binary.BigEndian.Uint64(msg[1:]); got != h.Sum64() {
		t.Fatalf("ack hash = %x, want %x", got, h.Sum64())
	}
}
