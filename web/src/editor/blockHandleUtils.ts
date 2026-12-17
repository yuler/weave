import type { Node as ProseMirrorNode, ResolvedPos } from '@tiptap/pm/model'

/**
 * Safely resolves a position within a ProseMirror document.
 * Returns null if the position is invalid, negative, exceeds document content size,
 * or resolves past the document's top-level children (where index(0) === childCount).
 */
export const getSafeResolvedPos = (
  doc: ProseMirrorNode | null | undefined,
  pos: number | null
): { resolved: ResolvedPos; index: number } | null => {
  if (pos === null || !doc) return null
  if (pos < 0 || pos > doc.content.size) return null
  try {
    const resolved = doc.resolve(pos)
    const index = resolved.index(0)
    if (index < 0 || index >= doc.childCount) return null
    return { resolved, index }
  } catch {
    return null
  }
}
