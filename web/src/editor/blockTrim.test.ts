import test from 'node:test'
import assert from 'node:assert/strict'
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { isBlockEmpty, trimEditorEmptyBlocks } from './blockTrim.ts'

test('isBlockEmpty returns false for null/undefined or non-textblock', () => {
  assert.equal(isBlockEmpty(null), false)
  assert.equal(isBlockEmpty(undefined), false)
})

test('trimEditorEmptyBlocks returns false for null or empty editor', () => {
  assert.equal(trimEditorEmptyBlocks(null), false)
  assert.equal(trimEditorEmptyBlocks(undefined), false)
})

test('trimEditorEmptyBlocks trims both leading and trailing empty paragraphs', () => {
  const editor = new Editor({
    extensions: [StarterKit],
    content: {
      type: 'doc',
      content: [
        { type: 'paragraph' },
        { type: 'paragraph', content: [{ type: 'text', text: '   ' }] },
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Document Title' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'First paragraph' }] },
        { type: 'paragraph' },
        { type: 'paragraph', content: [{ type: 'text', text: '\n\t  ' }] },
      ],
    },
  })

  assert.equal(editor.state.doc.childCount, 6)
  const changed = trimEditorEmptyBlocks(editor)
  assert.equal(changed, true)
  assert.equal(editor.state.doc.childCount, 2)
  assert.equal(editor.state.doc.child(0).type.name, 'heading')
  assert.equal(editor.state.doc.child(0).textContent, 'Document Title')
  assert.equal(editor.state.doc.child(1).type.name, 'paragraph')
  assert.equal(editor.state.doc.child(1).textContent, 'First paragraph')
})

test('trimEditorEmptyBlocks collapses entirely empty document to 1 paragraph', () => {
  const editor = new Editor({
    extensions: [StarterKit],
    content: {
      type: 'doc',
      content: [
        { type: 'paragraph' },
        { type: 'paragraph', content: [{ type: 'text', text: '   ' }] },
        { type: 'paragraph' },
      ],
    },
  })

  assert.equal(editor.state.doc.childCount, 3)
  const changed = trimEditorEmptyBlocks(editor)
  assert.equal(changed, true)
  assert.equal(editor.state.doc.childCount, 1)
  assert.equal(editor.state.doc.child(0).type.name, 'paragraph')
  assert.equal(editor.state.doc.child(0).textContent, '')

  // Calling again returns false because it is already 1 empty paragraph
  const secondCall = trimEditorEmptyBlocks(editor)
  assert.equal(secondCall, false)
})

test('trimEditorEmptyBlocks does nothing when already trimmed', () => {
  const editor = new Editor({
    extensions: [StarterKit],
    content: {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Title' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Paragraph' }] },
      ],
    },
  })

  assert.equal(editor.state.doc.childCount, 2)
  const changed = trimEditorEmptyBlocks(editor)
  assert.equal(changed, false)
  assert.equal(editor.state.doc.childCount, 2)
})

test('trimEditorEmptyBlocks preserves non-text blocks like horizontalRule', () => {
  const editor = new Editor({
    extensions: [StarterKit],
    content: {
      type: 'doc',
      content: [
        { type: 'paragraph' },
        { type: 'horizontalRule' },
        { type: 'paragraph' },
      ],
    },
  })

  assert.equal(editor.state.doc.childCount, 3)
  const changed = trimEditorEmptyBlocks(editor)
  assert.equal(changed, true)
  assert.equal(editor.state.doc.childCount, 1)
  assert.equal(editor.state.doc.child(0).type.name, 'horizontalRule')
})
