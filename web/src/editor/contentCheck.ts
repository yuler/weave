import type { Editor } from '@tiptap/react'

/**
 * Returns true if the editor contains actual meaningful content
 * (e.g. non-empty text, images, tables, code blocks, callouts, horizontal rules, task lists, etc.).
 * Returns false if the editor is null, empty, or contains only blank paragraphs/whitespace.
 */
export function checkHasContent(ed: Editor | null): boolean {
  if (!ed) return false
  if (ed.isEmpty) return false

  const text = ed.getText().trim()
  if (text.length > 0) return true

  let hasContent = false
  ed.state.doc.descendants((node) => {
    if (hasContent) return false

    // Skip doc container
    if (node.type.name === 'doc') {
      return true
    }

    // Text node: only content if it has non-whitespace characters
    if (node.isText) {
      if (node.text && node.text.trim().length > 0) {
        hasContent = true
        return false
      }
      return true
    }

    // Paragraph or hardBreak: only content if textContent has non-whitespace
    if (node.type.name === 'paragraph' || node.type.name === 'hardBreak') {
      if (node.textContent.trim().length > 0) {
        hasContent = true
        return false
      }
      return true
    }

    // Any other block/leaf/atom node (image, table, codeBlock, callout, horizontalRule, etc.) is content
    if (node.isAtom || node.isLeaf || node.textContent.trim().length > 0) {
      hasContent = true
      return false
    }

    return true
  })

  return hasContent
}
