import type { Block, DocAccessResponse, DocDetail, DocPagesResponse, Document, User } from './types'

const TOKEN_KEY = 'weave_token'

export function getAuthToken(): string | null {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const s = sessionStorage.getItem(TOKEN_KEY)
      if (s) return s
    }
    if (typeof localStorage !== 'undefined') {
      const l = localStorage.getItem(TOKEN_KEY)
      if (l) return l
    }
    return null
  } catch {
    return null
  }
}

export function setAuthToken(token: string) {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(TOKEN_KEY, token)
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TOKEN_KEY, token)
    }
  } catch {
    // ignore
  }
}

export function clearAuthToken() {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(TOKEN_KEY)
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY)
    }
  } catch {
    // ignore
  }
}

export interface AuthConfig {
  ssoEnabled: boolean
  timewayWebUrl?: string
  allowedEmailDomains: string[]
  isDevelopment: boolean
}

export interface RequestCodeResponse {
  message: string
  expiresIn: number
  devCode?: string
}

let cachedAuthConfig: AuthConfig | null = null

export async function fetchAuthConfig(): Promise<AuthConfig> {
  try {
    cachedAuthConfig = await request<AuthConfig>('/api/auth/config')
    return cachedAuthConfig
  } catch {
    const fallback: AuthConfig = {
      ssoEnabled: false,
      allowedEmailDomains: [],
      isDevelopment: import.meta.env.DEV,
    }
    cachedAuthConfig = fallback
    return fallback
  }
}

export function getTimewayOrigin(): string {
  let envUrl = cachedAuthConfig?.timewayWebUrl || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_TIMEWAY_WEB_URL) || ''
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost'
  const isLocalClient = currentHost === 'localhost' || currentHost === '127.0.0.1'

  if (!envUrl) {
    return isLocalClient ? 'http://localhost:8001' : `http://${currentHost}:8001`
  }

  if (!isLocalClient && (envUrl.includes('localhost') || envUrl.includes('127.0.0.1'))) {
    envUrl = `http://${currentHost}:8001/sso`
  }

  try {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8011'
    const url = new URL(envUrl, origin)
    return url.origin
  } catch {
    return envUrl.replace(/\/sso\/?$/, '').replace(/\/api\/v1\/?$/, '')
  }
}

export function resolveAvatarUrl(avatar: string | undefined | null): string {
  if (!avatar) return ''
  const clean = avatar.trim()
  if (!clean) return ''
  if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('data:')) {
    return clean
  }
  // Timeway avatar relative path (e.g. /api/v1/uploads/avatars/... or /uploads/avatars/...)
  if (clean.startsWith('/api/v1/uploads/') || clean.startsWith('/uploads/avatars/') || clean.startsWith('api/v1/uploads/')) {
    const origin = getTimewayOrigin()
    if (origin) {
      const normalizedPath = clean.startsWith('/') ? clean : `/${clean}`
      return `${origin.replace(/\/+$/, '')}${normalizedPath}`
    }
  }
  return clean
}

export function getTimewaySSOUrl(customRedirectUri?: string): string {
  let envUrl = cachedAuthConfig?.timewayWebUrl || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_TIMEWAY_WEB_URL) || ''
  if (!envUrl) return ''

  const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost'
  const isLocalClient = currentHost === 'localhost' || currentHost === '127.0.0.1'

  // If envUrl is missing or accidentally points to localhost when accessed from a remote IP/host
  if (!isLocalClient && (envUrl.includes('localhost') || envUrl.includes('127.0.0.1'))) {
    envUrl = `http://${currentHost}:8001/sso`
  }

  const redirect = customRedirectUri || (typeof window !== 'undefined' ? window.location.href.split('?')[0] : '')
  try {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8011'
    const url = new URL(envUrl, origin)
    url.searchParams.set('redirect_uri', redirect)
    return url.toString()
  } catch {
    return `${envUrl}?redirect_uri=${encodeURIComponent(redirect)}`
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken()
  const headers = new Headers(options.headers || {})
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const res = await fetch(path, {
    ...options,
    headers,
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `Request failed with status ${res.status}`)
  }

  if (res.status === 204) {
    return {} as T
  }

  return res.json()
}

export const api = {
  // Auth
  getAuthConfig: () => fetchAuthConfig(),
  getUsers: () => request<User[]>('/api/auth/users'),
  requestCode: (email: string) =>
    request<RequestCodeResponse>('/api/auth/request-code', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  verifyCode: (email: string, code: string) =>
    request<{ token: string; user: User }>('/api/auth/verify-code', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),
  login: (data: { userId?: string; name?: string }) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  ssoCallback: (ticket: string) =>
    request<{ token: string; user: User }>('/api/auth/sso/callback', {
      method: 'POST',
      body: JSON.stringify({ ticket }),
    }),
  getMe: () => request<User>('/api/auth/me'),
  updateGuestName: (name: string) =>
    request<{ token: string; user: User }>('/api/auth/guest/name', {
      method: 'PUT',
      body: JSON.stringify({ name }),
    }),

  // Documents
  getDocuments: () => request<Document[]>('/api/documents'),
  getDocument: (id: string) => request<Document>(`/api/documents/${id}`),
  createDocument: (data: string | { title: string; icon?: string; cover?: string; parentId?: string | null }) => {
    const body = typeof data === 'string' ? { title: data } : data
    return request<Document>('/api/documents', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  updateDocument: (
    id: string,
    data: string | { title?: string; icon?: string; cover?: string; parentId?: string | null; sortOrder?: number }
  ) => {
    const body = typeof data === 'string' ? { title: data } : data
    return request<{
      id: string
      title: string
      icon?: string
      cover?: string
      parentId?: string | null
      sortOrder?: number
      updatedAt: string
    }>(`/api/documents/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  },
  reorderDocuments: (items: { id: string; parentId?: string | null; sortOrder: number }[]) =>
    request<{ status: string }>('/api/documents/reorder', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),
  deleteDocument: (id: string) =>
    request<void>(`/api/documents/${id}`, {
      method: 'DELETE',
    }),

  // Doc Blocks & Pages matching allsum.io API
  getDocDetails: (id: string, page = 'default') =>
    request<DocDetail>(`/api/docs/${id}?page=${encodeURIComponent(page)}`),
  updateDocDetails: (
    id: string,
    data: { title?: string; markdown?: string; blocks?: Block[] },
    page = 'default'
  ) =>
    request<DocDetail>(`/api/docs/${id}?page=${encodeURIComponent(page)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  getDocPages: (id: string) => request<DocPagesResponse>(`/api/docs/${id}/pages`),
  getDocAccess: (id: string) => request<DocAccessResponse>(`/api/docs/${id}/access`),

  // Media / File Upload
  uploadImage: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return request<{ url: string; filename: string; size: number }>('/api/upload', {
      method: 'POST',
      body: formData,
    })
  },
}
