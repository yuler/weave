import test from 'node:test'
import assert from 'node:assert/strict'
import { clearAuthToken, getAuthToken, resolveAvatarUrl, setAuthToken } from './api.ts'

test('resolveAvatarUrl handles empty and absolute URLs', () => {
  assert.equal(resolveAvatarUrl(''), '')
  assert.equal(resolveAvatarUrl(undefined), '')
  assert.equal(resolveAvatarUrl(null), '')
  assert.equal(resolveAvatarUrl('https://example.com/avatar.png'), 'https://example.com/avatar.png')
  assert.equal(resolveAvatarUrl('http://example.com/avatar.png'), 'http://example.com/avatar.png')
  assert.equal(resolveAvatarUrl('data:image/png;base64,abc'), 'data:image/png;base64,abc')
})

test('resolveAvatarUrl preserves local preset avatars', () => {
  assert.equal(resolveAvatarUrl('/avatars/yule.jpg'), '/avatars/yule.jpg')
  assert.equal(resolveAvatarUrl('/avatars/qiwenyi.jpg'), '/avatars/qiwenyi.jpg')
})

test('resolveAvatarUrl prefixes timeway relative avatar paths with timeway origin', () => {
  const result = resolveAvatarUrl('/api/v1/uploads/avatars/yule_12345.jpg')
  assert.match(result, /^http:\/\/.*:8001\/api\/v1\/uploads\/avatars\/yule_12345\.jpg$/)

  const result2 = resolveAvatarUrl('api/v1/uploads/avatars/user.png')
  assert.match(result2, /^http:\/\/.*:8001\/api\/v1\/uploads\/avatars\/user\.png$/)
})

function createMockStorage() {
  const store = new Map<string, string>()
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => store.set(key, val),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
  }
}

test('auth token management without relying on user object localStorage', () => {
  // @ts-expect-error mock storage for test
  globalThis.sessionStorage = createMockStorage()
  // @ts-expect-error mock storage for test
  globalThis.localStorage = createMockStorage()

  clearAuthToken()
  assert.equal(getAuthToken(), null)
  setAuthToken('test-jwt-token-123')
  assert.equal(getAuthToken(), 'test-jwt-token-123')
  clearAuthToken()
  assert.equal(getAuthToken(), null)
})
