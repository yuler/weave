// Outline shows 二级 (H2) and 三级 (H3). The page title stands in for 一级.
const MIN_OUTLINE_LEVEL = 2
const MAX_OUTLINE_LEVEL = 3

export function outlineDepth(level: number): number | null {
  if (level < MIN_OUTLINE_LEVEL || level > MAX_OUTLINE_LEVEL) return null
  return level - 1
}

/**
 * Active row for the outline.
 *
 * A heading lights up once its top enters the scrollport, matching Nuxt
 * ContentToc's useScrollspy (an intersecting heading is active). The lowest
 * heading that has entered wins, so the marker moves as soon as the next
 * title scrolls into view.
 *
 * VitePress outline does the tail the same way: at the end of the scroller
 * the last heading is active, even when there is not enough content below it
 * to bring that heading up to the top of the viewport.
 */
export function pickActiveOutlineId(options: {
  fallbackId: string
  items: { id: string; top: number }[]
  portBottom: number
  atBottom: boolean
}): string {
  const { fallbackId, items, portBottom, atBottom } = options
  if (items.length === 0) return fallbackId
  if (atBottom) return items[items.length - 1].id

  let active = fallbackId
  for (const item of items) {
    if (item.top > portBottom) break
    active = item.id
  }
  return active
}
