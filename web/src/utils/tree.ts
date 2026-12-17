import type { Document, DocumentTreeNode } from '../types'

/**
 * Builds a nested tree structure from a flat array of documents.
 */
export function buildDocumentTree(docs: Document[]): DocumentTreeNode[] {
  const map = new Map<string, DocumentTreeNode>()
  const roots: DocumentTreeNode[] = []

  // Initialize node map
  for (const doc of docs) {
    map.set(doc.id, { ...doc, children: [] })
  }

  // Construct hierarchy
  for (const doc of docs) {
    const node = map.get(doc.id)!
    if (doc.parentId && map.has(doc.parentId)) {
      map.get(doc.parentId)!.children.push(node)
    } else {
      roots.push(node)
    }
  }

  // Sort children recursively
  const sortNodes = (nodes: DocumentTreeNode[]) => {
    nodes.sort((a, b) => {
      const orderA = a.sortOrder ?? 0
      const orderB = b.sortOrder ?? 0
      if (orderA !== orderB) return orderA - orderB
      return a.createdAt.localeCompare(b.createdAt)
    })
    for (const n of nodes) {
      if (n.children.length > 0) {
        sortNodes(n.children)
      }
    }
  }

  sortNodes(roots)
  return roots
}

/**
 * Gets the ancestor path (root to target) for breadcrumb navigation.
 */
export function getDocumentPath(docs: Document[], targetId: string): Document[] {
  const map = new Map<string, Document>()
  for (const doc of docs) {
    map.set(doc.id, doc)
  }

  const path: Document[] = []
  let current = map.get(targetId)

  // Prevent circular loops
  const visited = new Set<string>()
  while (current && !visited.has(current.id)) {
    visited.add(current.id)
    path.unshift(current)
    if (!current.parentId) break
    current = map.get(current.parentId)
  }

  return path
}

/**
 * Flattens all descendant IDs of a document (useful for avoiding moving a parent inside its own child).
 */
export function getDescendantIds(treeNodes: DocumentTreeNode[], targetId: string): Set<string> {
  const descendants = new Set<string>()

  function findNode(nodes: DocumentTreeNode[]): DocumentTreeNode | null {
    for (const n of nodes) {
      if (n.id === targetId) return n
      const found = findNode(n.children)
      if (found) return found
    }
    return null
  }

  function collect(node: DocumentTreeNode) {
    for (const child of node.children) {
      descendants.add(child.id)
      collect(child)
    }
  }

  const targetNode = findNode(treeNodes)
  if (targetNode) {
    collect(targetNode)
  }

  return descendants
}
