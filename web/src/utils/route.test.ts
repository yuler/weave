import test from 'node:test'
import assert from 'node:assert/strict'
import { getDocPath, isLandingPath, isWorkspacePath } from './route.ts'

test('route helpers path resolution', () => {
  assert.equal(getDocPath('doc-123'), '/docs/doc-123')
  assert.equal(getDocPath('doc-123', 'edit'), '/docs/doc-123?mode=edit')
  assert.equal(getDocPath('doc with spaces'), '/docs/doc%20with%20spaces')
})

test('route helpers path detection with mock window', () => {
  // Save original window
  const originalWindow = globalThis.window

  try {
    // Test landing page '/'
    globalThis.window = {
      location: {
        pathname: '/',
        search: '',
      },
    } as unknown as Window & typeof globalThis

    assert.equal(isLandingPath(), true)
    assert.equal(isWorkspacePath(), false)

    // Test workspace page '/docs'
    globalThis.window = {
      location: {
        pathname: '/docs',
        search: '',
      },
    } as unknown as Window & typeof globalThis

    assert.equal(isLandingPath(), false)
    assert.equal(isWorkspacePath(), true)

    // Test workspace page '/docs/doc-123'
    globalThis.window = {
      location: {
        pathname: '/docs/doc-123',
        search: '',
      },
    } as unknown as Window & typeof globalThis

    assert.equal(isLandingPath(), false)
    assert.equal(isWorkspacePath(), true)

    // Test legacy query doc '?doc=doc-123'
    globalThis.window = {
      location: {
        pathname: '/',
        search: '?doc=doc-123',
      },
    } as unknown as Window & typeof globalThis

    assert.equal(isLandingPath(), false)
    assert.equal(isWorkspacePath(), true)
  } finally {
    globalThis.window = originalWindow
  }
})
