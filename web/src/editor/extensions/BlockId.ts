import { Extension } from '@tiptap/core'
import { Plugin, PluginKey, Transaction, EditorState } from '@tiptap/pm/state'
import { Node as ProseMirrorNode } from '@tiptap/pm/model'

export const TOP_LEVEL_BLOCK_TYPES = [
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

export const blockIdPluginKey = new PluginKey('blockId')

/**
 * Generate a 12-character random hex string matching allsum.io block IDs.
 * (e.g. "72e2d1a5a15f", "e56acf65f29f")
 */
export function generateBlockId(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(6)
    crypto.getRandomValues(arr)
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')
  }
  return Math.random().toString(16).slice(2, 14).padEnd(12, '0')
}

export const BlockId = Extension.create({
  name: 'blockId',

  addGlobalAttributes() {
    return [
      {
        types: TOP_LEVEL_BLOCK_TYPES,
        attributes: {
          blockId: {
            default: null,
            keepOnSplit: false,
            parseHTML: (element) => element.getAttribute('data-block-id') || element.id?.replace(/^block-/, ''),
            renderHTML: (attributes) => {
              if (!attributes.blockId) return {}
              return {
                'data-block-id': String(attributes.blockId),
                'id': `block-${attributes.blockId}`,
              }
            },
          },
        },
      },
    ]
  },

  addProseMirrorPlugins() {
    const supportedTypes = new Set(TOP_LEVEL_BLOCK_TYPES)

    return [
      new Plugin({
        key: blockIdPluginKey,
        appendTransaction(transactions: readonly Transaction[], _oldState: EditorState, newState: EditorState) {
          if (!transactions.some((tr) => tr.docChanged)) return null

          const seen = new Set<string>()
          let tr = newState.tr
          let modified = false

          newState.doc.forEach((node: ProseMirrorNode, pos: number) => {
            if (!supportedTypes.has(node.type.name)) return

            const currentId = node.attrs.blockId
            if (currentId && !seen.has(currentId)) {
              seen.add(currentId)
              return
            }

            let newId = generateBlockId()
            while (seen.has(newId)) {
              newId = generateBlockId()
            }
            seen.add(newId)

            tr = tr.setNodeAttribute(pos, 'blockId', newId)
            modified = true
          })

          if (!modified) return null
          return tr.setMeta('addToHistory', false).setMeta(blockIdPluginKey, true)
        },
      }),
    ]
  },
})
