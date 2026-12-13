import { useEffect, useMemo, useRef, useState } from "react"

import { cn } from "cn"
import { useI18n } from "@/i18n"

import type { DesktopApp } from "./desktop-apps"
import type {
  DesktopIconPosition,
  DesktopIconSize,
  DesktopPoint,
} from "./desktop-types"

type DesktopIconsProps = {
  apps: DesktopApp[]
  iconSize: DesktopIconSize
  positions: Record<string, DesktopIconPosition>
  alignToGrid: boolean
  selected: Set<string>
  onSelect: (ids: Set<string>) => void
  onLaunch: (appId: string) => void
  onContextMenu: (appId: string, event: React.MouseEvent) => void
  onPositionsChange: (positions: Record<string, DesktopIconPosition>) => void
}

type IconLayout = {
  width: number
  height: number
  columnGap: number
  rowGap: number
  icon: number
  label: string
  radius: string
}

const LAYOUTS: Record<DesktopIconSize, IconLayout> = {
  small: {
    width: 60,
    height: 68,
    columnGap: 8,
    rowGap: 4,
    icon: 32,
    label: "text-[10px] leading-[13px]",
    radius: "rounded-[2px]",
  },
  medium: {
    width: 76,
    height: 88,
    columnGap: 12,
    rowGap: 8,
    icon: 44,
    label: "text-xs leading-[15px]",
    radius: "rounded-[3px]",
  },
  large: {
    width: 96,
    height: 112,
    columnGap: 16,
    rowGap: 8,
    icon: 56,
    label: "text-xs leading-[15px]",
    radius: "rounded-[4px]",
  },
}

const PADDING = 12
const DRAG_THRESHOLD = 4
const MARQUEE_THRESHOLD = 4

function clamp(value: number, minimum: number, maximum: number) {
  if (maximum < minimum) {
    return minimum
  }
  return Math.min(Math.max(value, minimum), maximum)
}

function slotKey(position: DesktopIconPosition) {
  return `${position.column}:${position.row}`
}

export function DesktopIcons({
  apps,
  iconSize,
  positions,
  alignToGrid,
  selected,
  onSelect,
  onLaunch,
  onContextMenu,
  onPositionsChange,
}: DesktopIconsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const { t } = useI18n()
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [drag, setDrag] = useState<{
    id: string
    dx: number
    dy: number
    origin: DesktopPoint
  } | null>(null)
  const [marquee, setMarquee] = useState<{
    start: DesktopPoint
    current: DesktopPoint
    visible: boolean
  } | null>(null)

  const layout = LAYOUTS[iconSize]

  useEffect(() => {
    const element = containerRef.current
    if (!element) {
      return
    }
    const measure = () =>
      setSize({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const metrics = useMemo(() => {
    const columnWidth = layout.width + layout.columnGap
    const rowHeight = layout.height + layout.rowGap
    const availableWidth = Math.max(1, size.width - PADDING * 2)
    const availableHeight = Math.max(1, size.height - PADDING * 2)
    return {
      columnCount: Math.max(
        1,
        Math.floor((availableWidth + layout.columnGap) / columnWidth)
      ),
      rowCount: Math.max(
        1,
        Math.floor((availableHeight + layout.rowGap) / rowHeight)
      ),
      columnWidth,
      rowHeight,
    }
  }, [layout, size.height, size.width])

  const resolved = useMemo(() => {
    const occupied = new Set<string>()
    const result = new Map<string, DesktopIconPosition>()

    const defaultSlot = (index: number): DesktopIconPosition => ({
      column: Math.floor(index / metrics.rowCount),
      row: index % metrics.rowCount,
    })

    const nearestFree = (preferred: DesktopIconPosition) => {
      const target = {
        column: clamp(Math.round(preferred.column), 0, metrics.columnCount - 1),
        row: clamp(Math.round(preferred.row), 0, metrics.rowCount - 1),
      }
      if (!occupied.has(slotKey(target))) {
        return target
      }
      let best = target
      let bestDistance = Number.POSITIVE_INFINITY
      for (let column = 0; column < metrics.columnCount; column += 1) {
        for (let row = 0; row < metrics.rowCount; row += 1) {
          const candidate = { column, row }
          if (occupied.has(slotKey(candidate))) {
            continue
          }
          const distance =
            Math.abs(column - target.column) + Math.abs(row - target.row)
          if (distance < bestDistance) {
            best = candidate
            bestDistance = distance
          }
        }
      }
      return best
    }

    apps.forEach((app, index) => {
      const stored = positions[app.id]
      let slot: DesktopIconPosition
      if (stored) {
        slot = alignToGrid
          ? nearestFree(stored)
          : {
              column: clamp(stored.column, 0, metrics.columnCount - 1),
              row: clamp(stored.row, 0, metrics.rowCount - 1),
            }
      } else {
        slot = nearestFree(defaultSlot(index))
      }
      occupied.add(slotKey(slot))
      result.set(app.id, slot)
    })

    return result
  }, [alignToGrid, apps, metrics, positions])

  const pixelFor = (slot: DesktopIconPosition): DesktopPoint => ({
    x: PADDING + slot.column * metrics.columnWidth,
    y: PADDING + slot.row * metrics.rowHeight,
  })

  const slotFromPixel = (point: DesktopPoint): DesktopIconPosition => ({
    column: clamp(
      Math.round((point.x - PADDING) / metrics.columnWidth),
      0,
      metrics.columnCount - 1
    ),
    row: clamp(
      Math.round((point.y - PADDING) / metrics.rowHeight),
      0,
      metrics.rowCount - 1
    ),
  })

  const localPoint = (event: PointerEvent | React.PointerEvent) => {
    const bounds = containerRef.current?.getBoundingClientRect()
    return {
      x: event.clientX - (bounds?.left ?? 0),
      y: event.clientY - (bounds?.top ?? 0),
    }
  }

  const beginIconPointer = (
    event: React.PointerEvent<HTMLButtonElement>,
    appId: string
  ) => {
    if (event.button !== 0) {
      return
    }
    event.stopPropagation()

    const additive = event.ctrlKey || event.metaKey
    const alreadySelected = selected.has(appId)
    const nextSelection = additive
      ? new Set(
          selected.has(appId)
            ? [...selected].filter((id) => id !== appId)
            : [...selected, appId]
        )
      : alreadySelected
        ? new Set(selected)
        : new Set([appId])
    onSelect(nextSelection)

    const startX = event.clientX
    const startY = event.clientY
    const origin = pixelFor(resolved.get(appId) ?? { column: 0, row: 0 })
    let moved = false
    let last = { x: startX, y: startY }

    const handleMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX
      const dy = moveEvent.clientY - startY
      if (!moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) {
        return
      }
      moved = true
      last = { x: moveEvent.clientX, y: moveEvent.clientY }
      setDrag({ id: appId, dx, dy, origin })
    }

    const finish = () => {
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerup", finish)
      window.removeEventListener("pointercancel", finish)
      setDrag(null)
      if (!moved) {
        return
      }
      const current = resolved.get(appId)
      if (!current) {
        return
      }
      const next: Record<string, DesktopIconPosition> = {}
      for (const app of apps) {
        const slot = resolved.get(app.id)
        if (slot) {
          next[app.id] = { ...slot }
        }
      }

      if (!alignToGrid) {
        next[appId] = {
          column: clamp(
            current.column + (last.x - startX) / metrics.columnWidth,
            0,
            metrics.columnCount - 1
          ),
          row: clamp(
            current.row + (last.y - startY) / metrics.rowHeight,
            0,
            metrics.rowCount - 1
          ),
        }
        onPositionsChange(next)
        return
      }

      const target = slotFromPixel({
        x: origin.x + (last.x - startX),
        y: origin.y + (last.y - startY),
      })
      if (target.column === current.column && target.row === current.row) {
        return
      }
      const occupying = apps.find(
        (app) =>
          app.id !== appId &&
          resolved.get(app.id)?.column === target.column &&
          resolved.get(app.id)?.row === target.row
      )
      next[appId] = target
      if (occupying) {
        next[occupying.id] = current
      }
      onPositionsChange(next)
    }

    window.addEventListener("pointermove", handleMove)
    window.addEventListener("pointerup", finish)
    window.addEventListener("pointercancel", finish)
  }

  const beginMarquee = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || event.target !== event.currentTarget) {
      return
    }
    onSelect(new Set())
    const start = localPoint(event)
    const additive = event.ctrlKey || event.metaKey
    const baseSelection = additive ? new Set(selected) : new Set<string>()
    let visible = false

    const handleMove = (moveEvent: PointerEvent) => {
      const current = localPoint(moveEvent)
      if (
        !visible &&
        Math.hypot(current.x - start.x, current.y - start.y) <
          MARQUEE_THRESHOLD
      ) {
        return
      }
      visible = true
      setMarquee({ start, current, visible })
      const left = Math.min(start.x, current.x)
      const top = Math.min(start.y, current.y)
      const right = Math.max(start.x, current.x)
      const bottom = Math.max(start.y, current.y)
      const next = new Set(baseSelection)
      for (const app of apps) {
        const slot = resolved.get(app.id)
        if (!slot) {
          continue
        }
        const point = pixelFor(slot)
        const intersects =
          point.x <= right &&
          point.x + layout.width >= left &&
          point.y <= bottom &&
          point.y + layout.height >= top
        if (intersects) {
          next.add(app.id)
        }
      }
      onSelect(next)
    }

    const finish = () => {
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerup", finish)
      window.removeEventListener("pointercancel", finish)
      setMarquee(null)
    }

    window.addEventListener("pointermove", handleMove)
    window.addEventListener("pointerup", finish)
    window.addEventListener("pointercancel", finish)
  }

  const marqueeStyle = marquee?.visible
    ? {
        left: Math.min(marquee.start.x, marquee.current.x),
        top: Math.min(marquee.start.y, marquee.current.y),
        width: Math.abs(marquee.current.x - marquee.start.x),
        height: Math.abs(marquee.current.y - marquee.start.y),
      }
    : null

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 touch-none select-none"
      onPointerDown={beginMarquee}
    >
      {apps.map((app) => {
        const slot = resolved.get(app.id)
        if (!slot) {
          return null
        }
        const point = pixelFor(slot)
        const dragging = drag?.id === app.id
        const isSelected = selected.has(app.id)
        return (
          <button
            key={app.id}
            type="button"
            draggable={false}
            data-desktop-shortcut={app.id}
            aria-pressed={isSelected}
            className={cn(
              "group absolute left-0 top-0 flex touch-none select-none flex-col items-center justify-center gap-1 border px-1 text-center text-white outline-none transition-colors duration-100",
              layout.radius,
              isSelected
                ? "border-white/[0.32] bg-white/[0.20]"
                : "border-transparent hover:border-white/[0.16] hover:bg-white/[0.10]",
              dragging ? "z-20 opacity-80" : "z-0"
            )}
            style={{
              width: layout.width,
              height: layout.height,
              transform: `translate3d(${point.x + (dragging ? drag.dx : 0)}px, ${
                point.y + (dragging ? drag.dy : 0)
              }px, 0)`,
            }}
            onPointerDown={(event) => beginIconPointer(event, app.id)}
            onClick={(event) => {
              if (event.ctrlKey || event.metaKey) {
                return
              }
              onSelect(new Set([app.id]))
            }}
            onDoubleClick={() => {
              onLaunch(app.id)
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                onLaunch(app.id)
              }
            }}
            onContextMenu={(event) => {
              event.preventDefault()
              event.stopPropagation()
              onSelect(new Set([app.id]))
              onContextMenu(app.id, event)
            }}
            onDragStart={(event) => event.preventDefault()}
          >
            <img
              src={app.icon}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="select-none object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.28)]"
              style={{ width: layout.icon, height: layout.icon }}
            />
            <span
              className={cn(
                "desktop-shortcut-label max-w-full truncate rounded-sm px-1 py-0.5 font-medium",
                layout.label
              )}
            >
              {t(app.labelKey)}
            </span>
          </button>
        )
      })}

      {marqueeStyle && (
        <div
          aria-hidden="true"
          className="desktop-marquee pointer-events-none absolute z-10 box-border"
          style={marqueeStyle}
        />
      )}
    </div>
  )
}
