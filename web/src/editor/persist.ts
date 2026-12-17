// Wire format shared with server/collab persist acks.
// Message type 4 is unused by y-websocket (0 sync, 1 awareness, 2 auth, 3 query awareness).

export const PERSIST_ACK = 4

export type SaveStatus = 'synced' | 'unsynced' | 'saving' | 'offline'

const FNV_OFFSET = 0xcbf29ce484222325n
const FNV_PRIME = 0x100000001b3n
const FNV_MASK = 0xffffffffffffffffn

/** FNV-1a 64, same algorithm as Go's hash/fnv.New64a. */
export function fnv1a64Hex(data: Uint8Array): string {
  let hash = FNV_OFFSET
  for (let i = 0; i < data.length; i++) {
    hash ^= BigInt(data[i]!)
    hash = (hash * FNV_PRIME) & FNV_MASK
  }
  return hash.toString(16).padStart(16, '0')
}

export function uint64Hex(bytes: Uint8Array): string {
  let n = 0n
  for (const b of bytes) n = (n << 8n) | BigInt(b)
  return n.toString(16).padStart(16, '0')
}

type YDecoder = { arr: Uint8Array; pos: number }

export function readPersistAck(decoder: YDecoder): string | null {
  const bytes = decoder.arr.subarray(decoder.pos, decoder.pos + 8)
  if (bytes.length < 8) return null
  decoder.pos += 8
  return uint64Hex(bytes)
}

function writeVarUint(value: number): number[] {
  const bytes: number[] = []
  let rest = value
  while (rest > 0x7f) {
    bytes.push((rest & 0x7f) | 0x80)
    rest = Math.floor(rest / 128)
  }
  bytes.push(rest & 0x7f)
  return bytes
}

/** Yjs sync update frame: messageSync(0), messageYjsUpdate(2), varuint length, bytes. */
export function encodeYjsSyncUpdate(update: Uint8Array): ArrayBuffer {
  const len = writeVarUint(update.length)
  const msg = new Uint8Array(2 + len.length + update.length)
  msg[0] = 0
  msg[1] = 2
  msg.set(len, 2)
  msg.set(update, 2 + len.length)
  return msg.buffer
}
