"use client"

import * as React from "react"
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
} from "motion/react"

import { cn } from "@/lib/utils"

export type RailTocItem = { id: string; label: string; depth?: number }

const RAIL_X = 5
const LABEL_GAP = 14
const TRAVEL_SPRING = { stiffness: 140, damping: 26, mass: 0.6 }
const TURN_SPRING = { stiffness: 260, damping: 30 }
// rail length the plane must back up before it turns around, so scroll jitter can't flip it
const TURN_SLACK = 2

const PLANE = "M12 2 20.5 21 12 17.5 3.5 21z"
// the plane is narrower than a dot, so the rail and dots under it are cut away
const PLANE_HOLE = 4

const useIsoLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect

type Point = { x: number; y: number }
type Geometry = { nodes: Point[]; d: string; width: number; height: number }

function buildPath(nodes: Point[]) {
  if (!nodes.length) return ""
  const points: Point[] = [{ x: nodes[0].x, y: 0 }, nodes[0]]
  for (let i = 1; i < nodes.length; i++) {
    const from = nodes[i - 1]
    const to = nodes[i]
    if (from.x !== to.x) {
      const bend = (to.y - from.y) * 0.3
      points.push({ x: from.x, y: from.y + bend }, { x: to.x, y: to.y - bend })
    }
    points.push(to)
  }
  return points.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ")
}

// the rail only ever runs downward, so y is monotonic along its length
function lengthAtY(path: SVGPathElement, total: number, y: number) {
  if (!Number.isFinite(total) || total <= 0) return 0
  let lo = 0
  let hi = total
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (!Number.isFinite(mid)) break
    try {
      if (path.getPointAtLength(mid).y < y) lo = mid
      else hi = mid
    } catch {
      break
    }
  }
  return Number.isFinite(hi) ? hi : 0
}

export type RailTocProps = React.ComponentProps<"nav"> & {
  items: RailTocItem[]
  containerRef?: React.RefObject<HTMLElement | null>
  offset?: number
  indent?: number
  title?: string
  onItemClick?: (item: RailTocItem, index: number) => void
}

const RailToc = ({
  className,
  items,
  containerRef,
  offset = 80,
  indent = 12,
  title = "大纲",
  onItemClick,
  ...props
}: RailTocProps) => {
  const reduceMotion = useReducedMotion()
  const maskId = `rail-toc-${React.useId().replace(/[^\w-]/g, "")}`

  const listRef = React.useRef<HTMLUListElement>(null)
  const rowRefs = React.useRef<(HTMLLIElement | null)[]>([])
  const pathRef = React.useRef<SVGPathElement>(null)
  const holeRefs = React.useRef<(SVGCircleElement | null)[]>([])

  const [geometry, setGeometry] = React.useState<Geometry>()
  const [reached, setReached] = React.useState(1)

  const lengths = React.useRef<number[]>([])
  const total = React.useRef(0)
  const placed = React.useRef(false)
  const pinned = React.useRef<number | null>(null)
  const userScrolled = React.useRef(false)
  const facing = React.useRef<1 | -1>(1)
  const turnFrom = React.useRef(0)

  const target = useMotionValue(0)
  const travel = useSpring(target, TRAVEL_SPRING)
  const distance = reduceMotion ? target : travel

  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const heading = useMotionValue(180)
  const turn = useSpring(heading, TURN_SPRING)
  const filled = useMotionValue(0)

  const getScroller = React.useCallback((): HTMLElement | Window => {
    if (containerRef?.current) return containerRef.current
    if (typeof document !== "undefined") {
      const main = document.querySelector("main")
      if (main && main.scrollHeight > main.clientHeight + 1) return main
    }
    return window
  }, [containerRef])

  const pose = React.useCallback(
    (l: number) => {
      if (!Number.isFinite(l)) return
      const path = pathRef.current
      const length = total.current
      if (!path || !length || !Number.isFinite(length) || length <= 0) return
      const clamped = Math.max(0, Math.min(length, l))
      try {
        const at = path.getPointAtLength(clamped)
        const behind = path.getPointAtLength(Math.max(0, clamped - 1))
        const ahead = path.getPointAtLength(Math.min(length, clamped + 1))
        x.set(at.x)
        holeRefs.current.forEach((hole) => {
          hole?.setAttribute("cx", `${at.x}`)
          hole?.setAttribute("cy", `${at.y}`)
        })
        y.set(at.y)
        const angle =
          (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI +
          90 +
          (facing.current < 0 ? 180 : 0)
        // unwrapped against the current heading so the turn spring takes the short way round
        const prev = heading.get()
        if (Number.isFinite(angle)) {
          if (Number.isFinite(prev)) {
            heading.set(angle + 360 * Math.round((prev - angle) / 360))
          } else {
            heading.set(angle)
          }
        }
        filled.set(length > 0 ? clamped / length : 0)
        setReached(lengths.current.filter((n) => Number.isFinite(n) && n <= clamped + 0.5).length)
      } catch {
        // Safe fallback if path is in an invalid/detached state
      }
    },
    [x, y, heading, filled],
  )

  useMotionValueEvent(distance, "change", pose)

  const aim = React.useCallback(
    (next: number) => {
      if (!Number.isFinite(next)) return
      const from = turnFrom.current
      if ((next - from) * facing.current > 0) turnFrom.current = next
      else if (Math.abs(next - from) > TURN_SLACK) {
        facing.current = facing.current > 0 ? -1 : 1
        turnFrom.current = next
      }
      target.set(next)
    },
    [target],
  )

  const sync = React.useCallback(() => {
    const nodes = lengths.current
    if (!nodes.length) return
    // Guard against desynchronization when items count changed but lengths hasn't updated yet
    if (nodes.length !== items.length) return

    // a clicked heading holds the plane until the reader scrolls, since headings near the end can't scroll up to the anchor
    if (pinned.current !== null) {
      const pinTarget = nodes[pinned.current] ?? nodes[0]
      if (Number.isFinite(pinTarget)) aim(pinTarget)
      return
    }

    const scroller = getScroller()
    const isWin = scroller === window || !(scroller instanceof HTMLElement)
    const scrollTop = isWin ? window.scrollY : scroller.scrollTop
    const viewHeight = isWin ? window.innerHeight : scroller.clientHeight
    const scrollHeight = isWin
      ? document.documentElement.scrollHeight
      : scroller.scrollHeight
    const originTop = isWin ? 0 : scroller.getBoundingClientRect().top

    // the anchor starts at the top edge and sweeps to the bottom near the end, so the first and last headings are both reachable
    const remaining = Math.max(0, scrollHeight - viewHeight - scrollTop)
    const line = Math.min(offset, scrollTop)
    const anchor = Number.isFinite(line) && Number.isFinite(remaining)
      ? line + Math.max(0, viewHeight - line - remaining)
      : 0

    const tops = items.map((item) => {
      const el = document.getElementById(item.id)
      return el ? el.getBoundingClientRect().top - originTop : Infinity
    })

    const index = tops.findLastIndex((top) => Number.isFinite(top) && top <= anchor)
    let next: number
    if (index === -1) {
      next = Number.isFinite(nodes[0]) ? nodes[0] : 0
    } else if (index >= nodes.length - 1) {
      next = Number.isFinite(nodes[nodes.length - 1]) ? nodes[nodes.length - 1] : (nodes[0] ?? 0)
    } else {
      const span = tops[index + 1] - tops[index]
      const progress = span > 0 && Number.isFinite(span) ? (anchor - tops[index]) / span : 0
      const nodeStart = nodes[index]
      const nodeEnd = nodes[index + 1]
      if (!Number.isFinite(nodeStart) || !Number.isFinite(nodeEnd)) {
        next = Number.isFinite(nodeStart) ? nodeStart : (nodes[0] ?? 0)
      } else {
        next =
          nodeStart +
          Math.min(1, Math.max(0, progress)) * (nodeEnd - nodeStart)
      }
    }

    if (!Number.isFinite(next)) {
      next = nodes[0] ?? 0
    }
    if (!Number.isFinite(next)) return

    aim(next)
    if (!placed.current) {
      placed.current = true
      travel.jump(next)
      pose(next)
      turn.jump(heading.get())
    }
  }, [getScroller, items, offset, aim, travel, turn, heading, pose])

  useIsoLayoutEffect(() => {
    const list = listRef.current
    if (!list || !items.length) {
      setGeometry(undefined)
      return
    }

    const measure = () => {
      const nodes = items.map((item, i) => {
        const row = rowRefs.current[i]
        const y = row ? row.offsetTop + row.offsetHeight / 2 : 0
        const x = RAIL_X + (item.depth ?? 0) * indent
        return {
          x: Number.isFinite(x) ? x : 0,
          y: Number.isFinite(y) ? y : 0,
        }
      })
      const maxX = nodes.length ? Math.max(...nodes.map((n) => n.x)) : 0
      setGeometry({
        nodes,
        d: buildPath(nodes),
        width: Math.max(0, maxX) + RAIL_X + 4,
        height: list.offsetHeight || 0,
      })
    }

    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(list)
    document.fonts?.ready.then(measure).catch(() => {})
    return () => ro.disconnect()
  }, [items, indent])

  useIsoLayoutEffect(() => {
    const path = pathRef.current
    if (!path || !geometry || !geometry.nodes.length) return
    let pathLen = 0
    try {
      pathLen = path.getTotalLength()
    } catch {
      pathLen = 0
    }
    if (!Number.isFinite(pathLen) || pathLen <= 0) {
      total.current = 0
      lengths.current = []
      return
    }

    total.current = pathLen
    lengths.current = geometry.nodes.map((n) =>
      lengthAtY(path, pathLen, n.y),
    )
    sync()
    const currentDist = distance.get()
    if (Number.isFinite(currentDist)) {
      pose(currentDist)
    }
  }, [geometry, sync, pose, distance])

  React.useEffect(() => {
    const scroller = getScroller()
    const onIntent = () => {
      userScrolled.current = true
    }
    const onScroll = () => {
      if (pinned.current !== null && userScrolled.current) pinned.current = null
      sync()
    }
    scroller.addEventListener("scroll", onScroll, { passive: true })
    scroller.addEventListener("wheel", onIntent, { passive: true })
    scroller.addEventListener("touchstart", onIntent, { passive: true })
    scroller.addEventListener("pointerdown", onIntent)
    window.addEventListener("keydown", onIntent)
    window.addEventListener("resize", sync)
    return () => {
      scroller.removeEventListener("scroll", onScroll)
      scroller.removeEventListener("wheel", onIntent)
      scroller.removeEventListener("touchstart", onIntent)
      scroller.removeEventListener("pointerdown", onIntent)
      window.removeEventListener("keydown", onIntent)
      window.removeEventListener("resize", sync)
    }
  }, [getScroller, sync])

  const select = (index: number) => {
    const item = items[index]
    if (!item) return
    const el = document.getElementById(item.id)
    if (!el) return
    pinned.current = index
    userScrolled.current = false
    sync()
    const scroller = getScroller()
    const isWin = scroller === window || !(scroller instanceof HTMLElement)
    const top = !isWin
      ? el.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop
      : el.getBoundingClientRect().top + window.scrollY
    const behavior = reduceMotion ? "auto" : "smooth"
    scroller.scrollTo({ top: top - offset, behavior })

    el.classList.add("heading-focus-highlight")
    setTimeout(() => {
      el.classList.remove("heading-focus-highlight")
    }, 1200)

    onItemClick?.(item, index)
  }

  const active = Math.max(0, reached - 1)
  const railColor = "[--rail:var(--rail,#2563eb)]"

  return (
    <nav
      data-slot="rail-toc"
      aria-label={title}
      className={cn("w-full select-none text-xs font-sans", railColor, className)}
      {...props}
    >
      {title && (
        <p
          data-slot="rail-toc-title"
          className="mb-3 flex items-center gap-2 font-semibold text-[11px] uppercase tracking-wider text-slate-400"
        >
          <svg
            viewBox="0 0 16 16"
            className="-ml-0.5 h-3.5 w-3.5 text-slate-400"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M2 4h12M2 8h8M2 12h10" />
          </svg>
          {title}
        </p>
      )}

      {items.length === 0 ? (
        <p className="text-[11px] text-slate-400 pl-3 py-2">暂无大纲内容</p>
      ) : (
        <ul ref={listRef} data-slot="rail-toc-list" className="relative">
          {geometry && (
            <svg
              className="pointer-events-none absolute left-0 top-0 overflow-visible"
              width={geometry.width}
              height={geometry.height}
              aria-hidden
            >
              <linearGradient
                id={`${maskId}-fade`}
                gradientUnits="userSpaceOnUse"
                x1={0}
                y1={0}
                x2={0}
                y2={geometry.nodes[0].y - 4}
              >
                <stop offset="0" stopColor="black" />
                <stop offset="1" stopColor="white" />
              </linearGradient>
              <mask
                id={maskId}
                maskUnits="userSpaceOnUse"
                x={-8}
                y={-8}
                width={geometry.width + 16}
                height={geometry.height + 16}
              >
                <rect
                  x={-8}
                  y={-8}
                  width={geometry.width + 16}
                  height={geometry.height + 16}
                  fill={`url(#${maskId}-fade)`}
                />
                {geometry.nodes.map((node, i) => (
                  <circle key={i} cx={node.x} cy={node.y} r={4} fill="black" />
                ))}
                <circle
                  ref={(el) => {
                    holeRefs.current[0] = el
                  }}
                  r={PLANE_HOLE}
                  fill="black"
                />
              </mask>
              <mask
                id={`${maskId}-nodes`}
                maskUnits="userSpaceOnUse"
                x={-8}
                y={-8}
                width={geometry.width + 16}
                height={geometry.height + 16}
              >
                <rect
                  x={-8}
                  y={-8}
                  width={geometry.width + 16}
                  height={geometry.height + 16}
                  fill="white"
                />
                <circle
                  ref={(el) => {
                    holeRefs.current[1] = el
                  }}
                  r={PLANE_HOLE}
                  fill="black"
                />
              </mask>
              <g mask={`url(#${maskId})`}>
                <path
                  ref={pathRef}
                  d={geometry.d}
                  fill="none"
                  strokeWidth="1.25"
                  strokeDasharray="2 5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="stroke-blue-100"
                />
                <motion.path
                  d={geometry.d}
                  fill="none"
                  strokeWidth="1.5"
                  stroke="var(--rail)"
                  strokeLinejoin="round"
                  style={{ pathLength: filled }}
                />
              </g>
              <g mask={`url(#${maskId}-nodes)`}>
                {geometry.nodes.map((node, i) => {
                  const covered = i < reached
                  const isActive = i === active
                  return (
                    <circle
                      key={items[i]?.id ?? i}
                      cx={node.x}
                      cy={node.y}
                      r={isActive ? 3.5 : 2.5}
                      strokeWidth="1.25"
                      className={cn(
                        "transition-all duration-200",
                        isActive
                          ? "fill-blue-600 stroke-blue-100"
                          : covered
                          ? "fill-blue-300 stroke-blue-400"
                          : "fill-white stroke-blue-200",
                      )}
                    />
                  )
                })}
              </g>
            </svg>
          )}

          {geometry && (
            <motion.div
              data-slot="rail-toc-plane"
              className="pointer-events-none absolute left-0 top-0 -ml-2 -mt-2 h-4 w-4 text-blue-600 [filter:drop-shadow(0_1px_2px_rgba(37,99,235,0.25))]"
              style={{ x, y, rotate: reduceMotion ? heading : turn }}
              aria-hidden
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 overflow-visible">
                <path
                  d={PLANE}
                  fill="currentColor"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
            </motion.div>
          )}

          {items.map((item, i) => {
            const isActive = i === active
            return (
              <li
                key={item.id}
                ref={(el) => {
                  rowRefs.current[i] = el
                }}
              >
                <button
                  type="button"
                  onClick={() => select(i)}
                  aria-current={isActive ? "location" : undefined}
                  title={item.label}
                  className={cn(
                    "block w-full rounded-md py-1.5 pr-2 text-left leading-5 truncate transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/20",
                    isActive
                      ? "font-medium text-blue-600 bg-blue-50/50"
                      : "text-slate-500 hover:text-slate-800 hover:bg-slate-100/60",
                  )}
                  style={{
                    paddingLeft: RAIL_X + (item.depth ?? 0) * indent + LABEL_GAP,
                  }}
                >
                  {item.label}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </nav>
  )
}

export { RailToc }
export default RailToc
