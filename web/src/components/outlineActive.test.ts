import assert from 'node:assert/strict'
import { test } from 'node:test'
import { outlineDepth, pickActiveOutlineId } from './outlineActive.ts'

test('outline keeps h2 and h3 and drops h1 and h4', () => {
  assert.equal(outlineDepth(1), null)
  assert.equal(outlineDepth(2), 1)
  assert.equal(outlineDepth(3), 2)
  assert.equal(outlineDepth(4), null)
})

test('heading becomes active when it enters the viewport', () => {
  const items = [
    { id: 'h2', top: 40 },
    { id: 'h3', top: 520 },
  ]
  assert.equal(
    pickActiveOutlineId({
      fallbackId: 'title',
      items,
      portBottom: 800,
      atBottom: false,
    }),
    'h3',
  )
  assert.equal(
    pickActiveOutlineId({
      fallbackId: 'title',
      items,
      portBottom: 400,
      atBottom: false,
    }),
    'h2',
  )
})

test('last heading lights up once it is on screen, and at the scroll end', () => {
  const aboveTheFold = [
    { id: 'h2', top: -1400 },
    { id: 'last', top: 640 },
  ]
  assert.equal(
    pickActiveOutlineId({
      fallbackId: 'title',
      items: aboveTheFold,
      portBottom: 800,
      atBottom: false,
    }),
    'last',
  )

  const stillBelow = [
    { id: 'h2', top: 120 },
    { id: 'last', top: 980 },
  ]
  assert.equal(
    pickActiveOutlineId({
      fallbackId: 'title',
      items: stillBelow,
      portBottom: 800,
      atBottom: false,
    }),
    'h2',
  )
  assert.equal(
    pickActiveOutlineId({
      fallbackId: 'title',
      items: stillBelow,
      portBottom: 800,
      atBottom: true,
    }),
    'last',
  )
})
