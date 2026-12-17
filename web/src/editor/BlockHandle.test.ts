import test from 'node:test'
import assert from 'node:assert/strict'
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { TaskList } from '@tiptap/extension-task-list'
import { TaskItem } from '@tiptap/extension-task-item'
import { BlockId } from './extensions/BlockId.ts'
import { getSafeResolvedPos } from './blockHandleUtils.ts'

test('getSafeResolvedPos handles null, out-of-bounds and end-of-doc boundaries safely', () => {
  const editor = new Editor({
    extensions: [StarterKit.configure({ undoRedo: false }), TaskList, TaskItem.configure({ nested: true }), BlockId],
    content: {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Roadmap' }] },
        {
          type: 'taskList',
          content: [
            {
              type: 'taskItem',
              attrs: { checked: false },
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Task 1' }] }],
            },
          ],
        },
        { type: 'paragraph' },
      ],
    },
  })

  const doc = editor.state.doc

  // 1. null pos
  assert.equal(getSafeResolvedPos(doc, null), null)

  // 2. negative pos
  assert.equal(getSafeResolvedPos(doc, -1), null)

  // 3. out of bounds pos (> doc.content.size)
  assert.equal(getSafeResolvedPos(doc, doc.content.size + 1), null)
  assert.equal(getSafeResolvedPos(doc, doc.content.size + 100), null)

  // 4. boundary at doc.content.size (where index(0) equals childCount)
  assert.equal(getSafeResolvedPos(doc, doc.content.size), null)

  // 5. valid positions inside heading (child 0) and paragraph (child 2)
  const validHeading = getSafeResolvedPos(doc, 1)
  assert.ok(validHeading)
  assert.equal(validHeading.index, 0)

  const lastNode = doc.lastChild!
  const pStart = doc.content.size - lastNode.nodeSize
  const validP = getSafeResolvedPos(doc, pStart + 1)
  assert.ok(validP)
  assert.equal(validP.index, 2)

  // 6. Delete the paragraph (simulate backspace at cursor after task list)
  const tr = editor.state.tr.delete(pStart, doc.content.size)
  editor.view.dispatch(tr)

  // Now pStart + 1 is out of range of the new document
  assert.equal(getSafeResolvedPos(editor.state.doc, pStart + 1), null)

  // Calling doc.resolve directly would throw RangeError, but getSafeResolvedPos safely returns null:
  assert.doesNotThrow(() => {
    const res = getSafeResolvedPos(editor.state.doc, pStart + 1)
    assert.equal(res, null)
  })

  editor.destroy()
})
