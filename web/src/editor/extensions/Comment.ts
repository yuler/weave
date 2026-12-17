import { Mark, mergeAttributes } from '@tiptap/core'

export interface CommentOptions {
  HTMLAttributes: Record<string, any>
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    comment: {
      /**
       * Set a comment mark on current selection
       */
      setComment: (attributes: {
        id: string
        text: string
        authorName: string
        authorColor?: string
        createdAt?: string
        quotedText?: string
        isAi?: string
        aiReply?: string
      }) => ReturnType
      /**
       * Toggle a comment mark
       */
      toggleComment: (attributes: {
        id: string
        text: string
        authorName: string
        authorColor?: string
        createdAt?: string
        quotedText?: string
        isAi?: string
        aiReply?: string
      }) => ReturnType
      /**
       * Unset a comment mark
       */
      unsetComment: () => ReturnType
    }
  }
}

export const Comment = Mark.create<CommentOptions>({
  name: 'comment',

  inclusive: false,

  addOptions() {
    return {
      HTMLAttributes: {},
    }
  },

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-comment-id'),
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.id) return {}
          return { 'data-comment-id': attributes.id }
        },
      },
      text: {
        default: '',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-comment-text') || '',
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.text) return {}
          return { 'data-comment-text': attributes.text }
        },
      },
      authorName: {
        default: '',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-author-name') || '',
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.authorName) return {}
          return { 'data-author-name': attributes.authorName }
        },
      },
      authorColor: {
        default: '#6366f1',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-author-color') || '#6366f1',
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.authorColor) return {}
          return { 'data-author-color': attributes.authorColor }
        },
      },
      createdAt: {
        default: '',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-created-at') || '',
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.createdAt) return {}
          return { 'data-created-at': attributes.createdAt }
        },
      },
      quotedText: {
        default: '',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-quoted-text') || '',
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.quotedText) return {}
          return { 'data-quoted-text': attributes.quotedText }
        },
      },
      isAi: {
        default: 'false',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-is-ai') || 'false',
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.isAi) return {}
          return { 'data-is-ai': attributes.isAi }
        },
      },
      aiReply: {
        default: '',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-ai-reply') || '',
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.aiReply) return {}
          return { 'data-ai-reply': attributes.aiReply }
        },
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'mark[data-comment-id]',
      },
      {
        tag: 'span[data-comment-id]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }: { HTMLAttributes: Record<string, any> }) {
    return [
      'mark',
      mergeAttributes(
        this.options.HTMLAttributes,
        {
          class:
            'comment-highlight bg-amber-100/90 hover:bg-amber-200/90 border-b-2 border-amber-400 text-inherit cursor-pointer rounded-xs px-0.5 transition-colors',
        },
        HTMLAttributes
      ),
      0,
    ]
  },

  addCommands() {
    return {
      setComment:
        (attributes: { id: string; text: string; authorName: string; authorColor?: string; createdAt?: string }) =>
        ({ commands }: { commands: any }) => {
          return commands.setMark(this.name, attributes)
        },
      toggleComment:
        (attributes: { id: string; text: string; authorName: string; authorColor?: string; createdAt?: string }) =>
        ({ commands }: { commands: any }) => {
          return commands.toggleMark(this.name, attributes)
        },
      unsetComment:
        () =>
        ({ commands }: { commands: any }) => {
          return commands.unsetMark(this.name)
        },
    }
  },
})
