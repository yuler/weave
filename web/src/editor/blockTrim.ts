import type { Editor } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'

/**
 * Checks if a ProseMirror node is an empty block.
 * An empty block is a textblock (e.g. paragraph, heading) that contains
 * only whitespace/blank text and no atom/leaf non-text content (e.g. images).
 */
export function isBlockEmpty(node: ProseMirrorNode | null | undefined): boolean {
  if (!node || !node.isTextblock) return false

  let hasNonText = false
  node.descendants((child) => {
    if (!child.isText && (child.isAtom || child.isLeaf)) {
      hasNonText = true
      return false
    }
  })
  if (hasNonText) return false

  // Strip all standard whitespace, zero-width space, BOM, non-breaking space
  const text = node.textContent.replace(/[\s\u200B\uFEFF\u00A0]+/g, '')
  return text.length === 0
}

/**
 * Trims leading and trailing empty blocks from the editor document.
 * If the document only contains empty blocks, collapses them to a single empty paragraph.
 * Returns true if the document was modified, false otherwise.
 */
export function trimEditorEmptyBlocks(editor: Editor | null | undefined): boolean {
  if (!editor || !editor.state) return false
  const { doc } = editor.state
  const childCount = doc.childCount
  if (childCount === 0) return false

  let leadCount = 0
  for (let i = 0; i < childCount; i++) {
    if (isBlockEmpty(doc.child(i))) {
      leadCount++
    } else {
      break
    }
  }

  // If the entire document is empty blocks
  if (leadCount === childCount) {
    if (childCount <= 1) return false
    editor.commands.setContent({
      type: 'doc',
      content: [{ type: 'paragraph' }],
    })
    return true
  }

  let trailCount = 0
  for (let i = childCount - 1; i >= 0; i--) {
    if (isBlockEmpty(doc.child(i))) {
      trailCount++
    } else {
      break
    }
  }

  if (leadCount === 0 && trailCount === 0) {
    return false
  }

  const tr = editor.state.tr

  // Delete trailing empty blocks first so leading indices/positions stay intact
  if (trailCount > 0) {
    let trailStartPos = 0
    const targetIndex = childCount - trailCount
    for (let i = 0; i < targetIndex; i++) {
      trailStartPos += doc.child(i).nodeSize
    }
    tr.delete(trailStartPos, doc.content.size)
  }

  // Delete leading empty blocks
  if (leadCount > 0) {
    let leadEndPos = 0
    for (let i = 0; i < leadCount; i++) {
      leadEndPos += doc.child(i).nodeSize
    }
    tr.delete(0, leadEndPos)
  }

  if (tr.docChanged) {
    editor.view.dispatch(tr)
    return true
  }

  return false
}
