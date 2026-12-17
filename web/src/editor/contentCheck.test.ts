import test from 'node:test'
import assert from 'node:assert/strict'
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { checkHasContent } from './contentCheck.ts'

test('checkHasContent returns false for null editor', () => {
  assert.equal(checkHasContent(null), false)
})

test('checkHasContent returns false for empty editor', () => {
  const editor = new Editor({
    extensions: [StarterKit],
    content: {
      type: 'doc',
      content: [
        { type: 'paragraph' }
      ]
    },
  })
  assert.equal(checkHasContent(editor), false)
  editor.destroy()
})

test('checkHasContent returns false for multiple empty paragraphs', () => {
  const editor = new Editor({
    extensions: [StarterKit],
    content: {
      type: 'doc',
      content: [
        { type: 'paragraph' },
        { type: 'paragraph' },
        { type: 'paragraph', content: [{ type: 'text', text: '   ' }] },
        { type: 'paragraph' }
      ]
    },
  })
  assert.equal(checkHasContent(editor), false)
  editor.destroy()
})

test('checkHasContent returns true for text content', () => {
  const editor = new Editor({
    extensions: [StarterKit],
    content: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Hello world' }]
        }
      ]
    },
  })
  assert.equal(checkHasContent(editor), true)
  editor.destroy()
})

test('checkHasContent returns true for heading with text', () => {
  const editor = new Editor({
    extensions: [StarterKit],
    content: {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Heading' }]
        }
      ]
    },
  })
  assert.equal(checkHasContent(editor), true)
  editor.destroy()
})

test('checkHasContent returns true for horizontal rule', () => {
  const editor = new Editor({
    extensions: [StarterKit],
    content: {
      type: 'doc',
      content: [
        { type: 'horizontalRule' }
      ]
    },
  })
  assert.equal(checkHasContent(editor), true)
  editor.destroy()
})
