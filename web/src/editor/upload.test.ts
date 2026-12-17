import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateImageFile, MAX_IMAGE_SIZE } from './upload.ts'

test('validateImageFile accepts valid image types under 5MB', () => {
  const pngFile = new File(['fake-png-content'], 'test.png', { type: 'image/png' })
  assert.equal(validateImageFile(pngFile).ok, true)

  const jpgFile = new File(['fake-jpg-content'], 'photo.jpg', { type: 'image/jpeg' })
  assert.equal(validateImageFile(jpgFile).ok, true)

  const webpFile = new File(['fake-webp-content'], 'photo.webp', { type: 'image/webp' })
  assert.equal(validateImageFile(webpFile).ok, true)

  const gifFile = new File(['fake-gif-content'], 'animation.gif', { type: 'image/gif' })
  assert.equal(validateImageFile(gifFile).ok, true)
})

test('validateImageFile rejects files over 5MB', () => {
  const largeBlob = new Uint8Array(MAX_IMAGE_SIZE + 1)
  const largeFile = new File([largeBlob], 'huge.png', { type: 'image/png' })
  const result = validateImageFile(largeFile)
  assert.equal(result.ok, false)
  assert.match(result.error || '', /5MB/)
})

test('validateImageFile rejects non-image formats', () => {
  const textFile = new File(['hello world'], 'doc.txt', { type: 'text/plain' })
  const textResult = validateImageFile(textFile)
  assert.equal(textResult.ok, false)
  assert.match(textResult.error || '', /仅支持/)

  const svgFile = new File(['<svg></svg>'], 'vector.svg', { type: 'image/svg+xml' })
  const svgResult = validateImageFile(svgFile)
  assert.equal(svgResult.ok, false)
  assert.match(svgResult.error || '', /仅支持/)
})
