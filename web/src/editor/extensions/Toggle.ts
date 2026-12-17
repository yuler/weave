import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { ToggleView } from './ToggleView'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    toggleBlock: {
      setToggle: (attributes?: { open?: boolean }) => ReturnType
      toggleToggle: (attributes?: { open?: boolean }) => ReturnType
      unsetToggle: () => ReturnType
    }
  }
}

export const ToggleBlock = Node.create({
  name: 'toggleBlock',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      open: {
        default: true,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-open') !== 'false',
        renderHTML: (attributes: Record<string, any>) => ({
          'data-open': attributes.open !== false ? 'true' : 'false',
        }),
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-type="toggle"]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }: { node: any; HTMLAttributes: Record<string, any> }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'toggle',
      }),
      0,
    ]
  },

  addNodeView() {
    return ReactNodeViewRenderer(ToggleView)
  },

  addCommands() {
    return {
      setToggle:
        (attributes?: { open?: boolean }) =>
        ({ commands }: { commands: any }) => {
          return commands.wrapIn(this.name, attributes)
        },
      toggleToggle:
        (attributes?: { open?: boolean }) =>
        ({ commands }: { commands: any }) => {
          return commands.toggleWrap(this.name, attributes)
        },
      unsetToggle:
        () =>
        ({ commands }: { commands: any }) => {
          return commands.lift(this.name)
        },
    }
  },
})
