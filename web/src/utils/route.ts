/**
 * Route utility functions for Weave.
 * Supports /docs/:id clean paths with backwards-compatibility for legacy ?doc=:id query params.
 */

export function isWorkspacePath(): boolean {
  if (typeof window === 'undefined') return false
  const path = window.location.pathname
  if (path.startsWith('/docs')) return true
  const params = new URLSearchParams(window.location.search)
  return params.has('doc')
}

export function isLandingPath(): boolean {
  return !isWorkspacePath()
}

export function getDocIdFromUrl(): string | null {
  const path = window.location.pathname
  const match = path.match(/^\/docs\/([^/?#]+)/)
  if (match) {
    return decodeURIComponent(match[1])
  }

  // Fallback to query parameter for backwards compatibility
  const params = new URLSearchParams(window.location.search)
  const queryDoc = params.get('doc')
  if (queryDoc) {
    return queryDoc
  }

  return null
}

export type DocView = 'read' | 'edit'

export function getDocViewFromUrl(): DocView {
  const params = new URLSearchParams(window.location.search)
  return params.get('mode') === 'edit' ? 'edit' : 'read'
}

export function getDocPath(id: string, view: DocView = 'read'): string {
  const path = `/docs/${encodeURIComponent(id)}`
  return view === 'edit' ? `${path}?mode=edit` : path
}

export function getDocUrl(id: string): string {
  return `${window.location.origin}${getDocPath(id)}`
}

export function navigateToDoc(id: string | null, replace = false, view: DocView = 'read'): void {
  const target = id ? getDocPath(id, view) : '/docs'
  const hash = id != null && id === getDocIdFromUrl() ? window.location.hash : ''
  const next = `${target}${hash}`
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (current === next) return
  if (replace) {
    window.history.replaceState({}, '', next)
  } else {
    window.history.pushState({}, '', next)
  }
}

export function navigateToHome(replace = false): void {
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (current === '/') return
  if (replace) {
    window.history.replaceState({}, '', '/')
  } else {
    window.history.pushState({}, '', '/')
  }
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function navigateToWorkspace(docId?: string | null): void {
  const target = docId ? getDocPath(docId, 'read') : '/docs'
  window.history.pushState({}, '', target)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function replaceDocHash(heading: string | null): void {
  const base = `${window.location.pathname}${window.location.search}`
  const next = heading ? `${base}#${encodeURIComponent(heading.trim())}` : base
  const current = `${base}${window.location.hash}`
  if (current === next) return
  window.history.replaceState({}, '', next)
}

export function getDocHash(): string | null {
  const raw = window.location.hash.replace(/^#/, '')
  if (!raw) return null
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

export function replaceDocView(view: DocView): void {
  navigateToDoc(getDocIdFromUrl(), true, view)
}
