export interface User {
  id: string
  name: string
  avatar: string
  color: string
  createdAt?: string
}

export interface CollaboratorUser {
  id: string
  clientId: number
  name: string
  avatar?: string
  color: string
  isGuest?: boolean
  isCurrentUser?: boolean
  mode?: 'read' | 'edit'
}

export interface Document {
  id: string
  title: string
  icon?: string
  cover?: string
  parentId?: string | null
  sortOrder?: number
  ownerId: string
  ownerName?: string
  createdAt: string
  updatedAt: string
}

export interface DocumentTreeNode extends Document {
  children: DocumentTreeNode[]
}

export interface Block {
  id: string
  type: string
  markdown: string
  hash: string
}

export interface DocDetail {
  id: string
  title: string
  generation: number
  markdown: string
  blocks: Block[]
}

export interface DocPageSummary {
  id: string
  index: number
  title: string
  bytes: number
  updatedAt: number
}

export interface DocPagesResponse {
  pages: DocPageSummary[]
  rev: number
}

export interface DocAccessResponse {
  access: string
  owner: {
    id: string
    name: string
    avatarUrl: string
  }
}

