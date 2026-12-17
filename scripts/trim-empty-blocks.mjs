#!/usr/bin/env node
import { DatabaseSync } from 'node:sqlite'
import { copyFileSync, existsSync } from 'node:fs'
import * as Y from '../web/node_modules/yjs/dist/yjs.mjs'

const dbPath = process.argv[2] || 'server/data/weave.db'
const targetDocId = process.argv[3] || 'all'

console.log(`[trim] Database: ${dbPath}`)
console.log(`[trim] Target document: ${targetDocId}`)

if (!existsSync(dbPath)) {
  console.error(`[trim] Database file not found: ${dbPath}`)
  process.exit(1)
}

// Create backup before applying changes
const timestamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
const backupPath = `${dbPath}.bak.${timestamp}`
copyFileSync(dbPath, backupPath)
console.log(`[trim] Backup created at: ${backupPath}`)

const db = new DatabaseSync(dbPath)

function isEmptyBlockNode(node) {
  if (!node) return false
  const tag = node.nodeName
  if (tag === 'paragraph' || tag === 'heading') {
    const str = node.toString ? node.toString() : ''
    if (str.includes('<image') || str.includes('<img')) {
      return false
    }
    const text = str.replace(/<[^>]+>/g, '').replace(/[\s\u200B\uFEFF\u00A0]+/g, '')
    return text.length === 0
  }
  return false
}

// 1. Process document_updates
const docs = targetDocId === 'all'
  ? db.prepare('SELECT DISTINCT doc_id FROM document_updates').all().map(r => r.doc_id)
  : [targetDocId]

let totalTrimmedDocs = 0

for (const docId of docs) {
  const rows = db.prepare('SELECT update_data FROM document_updates WHERE doc_id = ? ORDER BY id ASC').all(docId)
  if (rows.length === 0) {
    console.log(`[trim] ${docId}: No updates found`)
    continue
  }

  const ydoc = new Y.Doc()
  for (const row of rows) {
    Y.applyUpdate(ydoc, new Uint8Array(row.update_data))
  }

  const fragment = ydoc.getXmlFragment('default')
  const origLen = fragment.length
  if (origLen === 0) continue

  let head = 0
  while (head < fragment.length && isEmptyBlockNode(fragment.get(head))) {
    head++
  }

  let tail = 0
  while (tail < (fragment.length - head) && isEmptyBlockNode(fragment.get(fragment.length - 1 - tail))) {
    tail++
  }

  let changed = false
  if (head === origLen) {
    if (origLen > 1) {
      fragment.delete(1, origLen - 1)
      changed = true
      console.log(`[trim] ${docId}: Collapsed ${origLen} blank blocks to 1 empty paragraph`)
    }
  } else if (head > 0 || tail > 0) {
    if (tail > 0) {
      fragment.delete(fragment.length - tail, tail)
    }
    if (head > 0) {
      fragment.delete(0, head)
    }
    changed = true
    console.log(`[trim] ${docId}: Trimmed head: ${head}, tail: ${tail} (${origLen} -> ${fragment.length})`)
  }

  if (changed) {
    totalTrimmedDocs++
    const compacted = Y.encodeStateAsUpdate(ydoc)
    db.prepare('DELETE FROM document_updates WHERE doc_id = ?').run(docId)
    db.prepare('INSERT INTO document_updates (doc_id, update_data) VALUES (?, ?)').run(docId, Buffer.from(compacted))
  } else {
    console.log(`[trim] ${docId}: No head/tail empty blocks (length: ${origLen})`)
  }
}

// 2. Process doc_blocks
const docBlocksList = targetDocId === 'all'
  ? db.prepare('SELECT DISTINCT doc_id, page_id FROM doc_blocks').all()
  : db.prepare('SELECT DISTINCT doc_id, page_id FROM doc_blocks WHERE doc_id = ?').all(targetDocId)

for (const { doc_id, page_id } of docBlocksList) {
  const blocks = db.prepare('SELECT id, block_order, type, markdown, hash FROM doc_blocks WHERE doc_id = ? AND page_id = ? ORDER BY block_order ASC').all(doc_id, page_id)
  
  let head = 0
  while (head < blocks.length && blocks[head].markdown.trim() === '') {
    head++
  }
  let tail = 0
  while (tail < (blocks.length - head) && blocks[blocks.length - 1 - tail].markdown.trim() === '') {
    tail++
  }

  if (head > 0 || tail > 0) {
    console.log(`[trim] doc_blocks ${doc_id}/${page_id}: Trimmed head: ${head}, tail: ${tail} (${blocks.length} -> ${blocks.length - head - tail})`)
    db.prepare('DELETE FROM doc_blocks WHERE doc_id = ? AND page_id = ?').run(doc_id, page_id)
    const remaining = blocks.slice(head, blocks.length - tail)
    const stmt = db.prepare('INSERT INTO doc_blocks (id, doc_id, page_id, block_order, type, markdown, hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, datetime(), datetime())')
    for (let i = 0; i < remaining.length; i++) {
      const b = remaining[i]
      stmt.run(b.id, doc_id, page_id, i, b.type, b.markdown, b.hash)
    }
  }
}

// 3. Integrity check
const check = db.prepare('PRAGMA quick_check;').get()
console.log(`[trim] Database integrity: ${check.quick_check}`)
console.log(`[trim] Completed: trimmed ${totalTrimmedDocs} documents`)
