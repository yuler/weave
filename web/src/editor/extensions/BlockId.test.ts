import test from 'node:test'
import assert from 'node:assert/strict'
import { generateBlockId, TOP_LEVEL_BLOCK_TYPES } from './BlockId.ts'

test('generateBlockId returns 12-char lowercase hex string matching allsum.io', () => {
  const id1 = generateBlockId()
  const id2 = generateBlockId()

  assert.equal(id1.length, 12)
  assert.equal(id2.length, 12)
  assert.match(id1, /^[0-9a-f]{12}$/)
  assert.match(id2, /^[0-9a-f]{12}$/)
  assert.notEqual(id1, id2)
})

test('TOP_LEVEL_BLOCK_TYPES covers expected blocks matching allsum.io taxonomy', () => {
  const expected = [
    'paragraph',
    'heading',
    'bulletList',
    'orderedList',
    'taskList',
    'blockquote',
    'codeBlock',
    'horizontalRule',
    'table',
    'image',
    'callout',
    'toggleBlock',
  ]
  for (const exp of expected) {
    assert.ok(TOP_LEVEL_BLOCK_TYPES.includes(exp), `Missing block type: ${exp}`)
  }
})
