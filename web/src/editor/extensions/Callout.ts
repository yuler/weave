import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { CalloutView } from './CalloutView'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    callout: {
      setCallout: (attributes?: { emoji?: string; theme?: string }) => ReturnType
      toggleCallout: (attributes?: { emoji?: string; theme?: string }) => ReturnType
      unsetCallout: () => ReturnType
    }
  }
}

export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      emoji: {
        default: '💡',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-callout-emoji') || '💡',
        renderHTML: (attributes: Record<string, any>) => ({
          'data-callout-emoji': attributes.emoji,
        }),
      },
      theme: {
        default: 'amber',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-callout-theme') || 'amber',
        renderHTML: (attributes: Record<string, any>) => ({
          'data-callout-theme': attributes.theme,
        }),
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-type="callout"]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }: { node: any; HTMLAttributes: Record<string, any> }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'callout',
      }),
      0,
    ]
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutView)
  },

  addCommands() {
    return {
      setCallout:
        (attributes?: { emoji?: string; theme?: string }) =>
        ({ commands }: { commands: any }) => {
          return commands.wrapIn(this.name, attributes)
        },
      toggleCallout:
        (attributes?: { emoji?: string; theme?: string }) =>
        ({ commands }: { commands: any }) => {
          return commands.toggleWrap(this.name, attributes)
        },
      unsetCallout:
        () =>
        ({ commands }: { commands: any }) => {
          return commands.lift(this.name)
        },
    }
  },
})
