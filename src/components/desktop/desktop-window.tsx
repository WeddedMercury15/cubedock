import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

import { cn } from "cn"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n"

import { appUrl, type DesktopApp } from "./desktop-apps"
import type {
  DesktopBounds,
  DesktopSnapZone,
  DesktopWindowState,
} from "./desktop-types"

type SnapPreview = DesktopSnapZone | "max" | null

type DesktopWindowProps = {
  win: DesktopWindowState
  app: DesktopApp
  title: string
  uuid: string
  active: boolean
  blocked: boolean
  area: { width: number; height: number }
  rect: DesktopBounds
  tablet: boolean
  children: React.ReactNode
  onFocus: () => void
  onClose: () => void
  onMinimize: () => void
  onToggleMaximize: () => void
  onSnap: (zone: DesktopSnapZone) => void
  onUpdateBounds: (bounds: DesktopBounds) => void
  onFloat: (bounds: DesktopBounds) => void
  onSnapPreview: (preview: SnapPreview) => void
  onTitleBarContext: (event: React.MouseEvent) => void
}

const RESIZE_HANDLES = [
  ["n", "inset-x-2 top-0 h-1 cursor-n-resize"],
  ["s", "inset-x-2 bottom-0 h-1 cursor-s-resize"],
  ["w", "inset-y-2 left-0 w-1 cursor-w-resize"],
  ["e", "inset-y-2 right-0 w-1 cursor-e-resize"],
  ["nw", "left-0 top-0 size-3 cursor-nw-resize"],
  ["ne", "right-0 top-0 size-3 cursor-ne-resize"],
  ["sw", "bottom-0 left-0 size-3 cursor-sw-resize"],
  ["se", "bottom-0 right-0 size-3 cursor-se-resize"],
] as const

type ResizeEdge = (typeof RESIZE_HANDLES)[number][0]

const MIN_VISIBLE = 96
const SNAP_EDGE_THRESHOLD = 10
const MAXIMIZED_RESTORE_DRAG_DISTANCE = 4
const MIN_VISIBLE_TITLE_BAR_HEIGHT = 32

function clamp(value: number, minimum: number, maximum: number) {
  if (maximum < minimum) {
    return minimum
  }
  return Math.min(Math.max(value, minimum), maximum)
}

function releasePointerCapture(element: Element, pointerId: number) {
  try {
    if (element.hasPointerCapture(pointerId)) {
      element.releasePointerCapture(pointerId)
    }
  } catch {
    // The pointer may already be released.
  }
}

function ServerFrame({
  url,
  onActivate,
}: {
  url: string
  onActivate: () => void
}) {
  const [loaded, setLoaded] = useState(false)

  return (
    <div className="relative h-full w-full bg-white dark:bg-neutral-950">
      {!loaded && (
        <div className="absolute inset-0 grid place-items-center">
          <Spinner />
        </div>
      )}
      <iframe
        src={`${url}?embed=1`}
        title={url}
        className="h-full w-full border-0 bg-transparent"
        onLoad={(event) => {
          setLoaded(true)
          event.currentTarget.contentWindow?.addEventListener(
            "focus",
            onActivate
          )
        }}
      />
    </div>
  )
}

function SnapLayoutFlyout({
  x,
  y,
  onPick,
  onEnter,
  onLeave,
}: {
  x: number
  y: number
  onPick: (zone: DesktopSnapZone) => void
  onEnter: () => void
  onLeave: () => void
}) {
  const { t } = useI18n()

  const layout = (
    zones: { zone: DesktopSnapZone; span: number }[],
    label: string,
    columns = 2
  ) => (
    <div className="flex flex-col gap-1">
      <div
        className="grid h-14 gap-1 rounded-[4px] bg-black/[0.07] p-1 dark:bg-white/[0.08]"
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gridTemplateRows: zones.length > columns ? "repeat(2, minmax(0, 1fr))" : undefined,
        }}
      >
        {zones.map(({ zone, span }) => (
          <button
            key={zone}
            type="button"
            aria-label={t("desktop.window.snap")}
            className="rounded-[3px] bg-black/[0.11] transition-colors duration-75 hover:bg-[#0067c0]/55 dark:bg-white/[0.14] dark:hover:bg-[#4cc2ff]/45"
            style={{ gridColumn: `span ${span} / span ${span}` }}
            onClick={() => onPick(zone)}
          />
        ))}
      </div>
      <span className="text-center text-[10px] text-neutral-600 dark:text-neutral-300">
        {label}
      </span>
    </div>
  )

  return createPortal(
    <div
      className="desktop-surface fixed z-[10060] w-[312px] rounded-lg border border-black/10 bg-[#f7f7f7]/98 p-3 shadow-[0_12px_36px_rgba(0,0,0,0.3)] backdrop-blur-xl dark:border-white/10 dark:bg-[#2b2b2b]/98"
      style={{ left: x, top: y }}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <p className="mb-2 text-[11px] text-neutral-600 dark:text-neutral-300">
        {t("desktop.window.snapHint")}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {layout(
          [
            { zone: "left", span: 1 },
            { zone: "right", span: 1 },
          ],
          t("desktop.window.snapHalves")
        )}
        {layout(
          [
            { zone: "left-wide", span: 2 },
            { zone: "right", span: 1 },
          ],
          t("desktop.window.snapWideLeft"),
          3
        )}
        {layout(
          [
            { zone: "left", span: 1 },
            { zone: "right-wide", span: 2 },
          ],
          t("desktop.window.snapWideRight"),
          3
        )}
        {layout(
          [
            { zone: "tl", span: 1 },
            { zone: "tr", span: 1 },
            { zone: "bl", span: 1 },
            { zone: "br", span: 1 },
          ],
          t("desktop.window.snapQuarters")
        )}
      </div>
    </div>,
    document.body
  )
}

export function DesktopWindow({
  win,
  app,
  title,
  uuid,
  active,
  blocked,
  area,
  rect,
  tablet,
  children,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onSnap,
  onUpdateBounds,
  onFloat,
  onSnapPreview,
  onTitleBarContext,
}: DesktopWindowProps) {
  const { t } = useI18n()
  const elementRef = useRef<HTMLElement | null>(null)
  const [draft, setDraft] = useState<DesktopBounds | null>(null)
  const [interacting, setInteracting] = useState(false)
  const [minimizedTransform, setMinimizedTransform] = useState<string | null>(
    null
  )
  const [snapAnchor, setSnapAnchor] = useState<{ x: number; y: number } | null>(
    null
  )
  const snapCloseTimer = useRef(0)

  const maximized =
    win.mode === "maximized" ||
    (win.mode === "minimized" && win.restoreMode === "maximized")
  const minimized = win.mode === "minimized"
  const snapped = Boolean(win.snap)
  const effectiveRect = draft ?? rect
  const legacy = app.legacyControls === true

  useLayoutEffect(() => {
    if (!minimized) {
      setMinimizedTransform(null)
      return
    }
    const element = elementRef.current
    if (!element) {
      return
    }
    const bounds = element.getBoundingClientRect()
    const target = document.querySelector<HTMLElement>(
      `[data-taskbar-target="${win.id}"]`
    )
    const targetBounds = target?.getBoundingClientRect()
    if (!targetBounds || bounds.width <= 0 || bounds.height <= 0) {
      setMinimizedTransform("scale(0.2)")
      return
    }
    const centerX = bounds.left + bounds.width / 2
    const centerY = bounds.top + bounds.height / 2
    const targetX = targetBounds.left + targetBounds.width / 2
    const targetY = targetBounds.top + targetBounds.height / 2
    const scale = Math.max(
      0.05,
      Math.min(
        targetBounds.width / bounds.width,
        targetBounds.height / bounds.height
      )
    )
    setMinimizedTransform(
      `translate(${targetX - centerX}px, ${targetY - centerY}px) scale(${scale})`
    )
  }, [minimized, win.id])

  useEffect(() => {
    return () => window.clearTimeout(snapCloseTimer.current)
  }, [])

  function previewFor(x: number, y: number): SnapPreview {
    const nearLeft = x <= SNAP_EDGE_THRESHOLD
    const nearRight = x >= area.width - SNAP_EDGE_THRESHOLD
    const nearTop = y <= SNAP_EDGE_THRESHOLD
    const nearBottom = y >= area.height - SNAP_EDGE_THRESHOLD

    if (nearLeft && nearTop) return "tl"
    if (nearRight && nearTop) return "tr"
    if (nearLeft && nearBottom) return "bl"
    if (nearRight && nearBottom) return "br"
    if (nearTop) return "max"
    if (nearLeft) return "left"
    if (nearRight) return "right"
    return null
  }

  function relayoutFromMaximized(
    clientX: number,
    clientY: number,
    titleBarOffsetY: number
  ): DesktopBounds {
    const width = clamp(
      win.bounds.width,
      app.minWidth,
      Math.max(area.width, app.minWidth)
    )
    const height = clamp(
      win.bounds.height,
      app.minHeight,
      Math.max(area.height, app.minHeight)
    )
    return {
      x: Math.round(
        clamp(
          clientX - width / 2,
          MIN_VISIBLE - width,
          Math.max(area.width - MIN_VISIBLE, 0)
        )
      ),
      y: Math.round(
        clamp(
          clientY - clamp(titleBarOffsetY, 0, MIN_VISIBLE_TITLE_BAR_HEIGHT),
          0,
          Math.max(area.height - MIN_VISIBLE_TITLE_BAR_HEIGHT, 0)
        )
      ),
      width: Math.round(width),
      height: Math.round(height),
    }
  }

  function beginDrag(event: React.PointerEvent<HTMLElement>) {
    if (tablet || event.button !== 0) {
      return
    }
    if ((event.target as HTMLElement).closest("[data-window-control]")) {
      return
    }

    event.preventDefault()
    const surface = event.currentTarget
    const pointerId = event.pointerId
    surface.setPointerCapture?.(pointerId)
    setInteracting(true)

    let startX = event.clientX
    let startY = event.clientY
    const titleBarOffsetY = event.clientY - rect.y
    const detached = maximized || snapped
    let origin = rect
    let working = rect
    let floating = !detached
    let dragged = false
    let preview: SnapPreview = null

    const handleMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - startX
      const deltaY = moveEvent.clientY - startY

      if (!dragged) {
        if (Math.hypot(deltaX, deltaY) < MAXIMIZED_RESTORE_DRAG_DISTANCE) {
          return
        }
        dragged = true
        if (!floating) {
          // Restore the maximized/snapped window under the cursor before moving.
          const restored = relayoutFromMaximized(
            moveEvent.clientX,
            moveEvent.clientY,
            titleBarOffsetY
          )
          floating = true
          origin = restored
          working = restored
          startX = moveEvent.clientX
          startY = moveEvent.clientY
          setDraft(restored)
          onFloat(restored)
          return
        }
      }

      const next: DesktopBounds = {
        x: clamp(
          origin.x + moveEvent.clientX - startX,
          MIN_VISIBLE - origin.width,
          area.width - MIN_VISIBLE
        ),
        y: clamp(
          origin.y + moveEvent.clientY - startY,
          0,
          Math.max(area.height - MIN_VISIBLE_TITLE_BAR_HEIGHT, 0)
        ),
        width: origin.width,
        height: origin.height,
      }
      working = next
      setDraft(next)

      const nextPreview = previewFor(moveEvent.clientX, moveEvent.clientY)
      if (nextPreview !== preview) {
        preview = nextPreview
        onSnapPreview(nextPreview)
      }
    }

    const finish = () => {
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerup", finish)
      window.removeEventListener("pointercancel", finish)
      releasePointerCapture(surface, pointerId)
      setInteracting(false)
      setDraft(null)
      onSnapPreview(null)
      if (!dragged) {
        return
      }
      if (preview === "max") {
        onToggleMaximize()
        return
      }
      if (preview) {
        onSnap(preview)
        return
      }
      onUpdateBounds(working)
    }

    window.addEventListener("pointermove", handleMove)
    window.addEventListener("pointerup", finish)
    window.addEventListener("pointercancel", finish)
  }

  function beginResize(
    event: React.PointerEvent<HTMLSpanElement>,
    edge: ResizeEdge
  ) {
    if (tablet || maximized || snapped || app.resizable === false) {
      return
    }
    if (event.button !== 0) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    const surface = event.currentTarget
    const pointerId = event.pointerId
    surface.setPointerCapture?.(pointerId)
    setInteracting(true)
    setDraft(rect)

    const initial = rect
    const startX = event.clientX
    const startY = event.clientY
    const minimumWidth = Math.min(app.minWidth, Math.max(area.width, 1))
    const minimumHeight = Math.min(app.minHeight, Math.max(area.height, 1))
    let working = rect

    const handleMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - startX
      const deltaY = moveEvent.clientY - startY
      let left = initial.x
      let top = initial.y
      let right = initial.x + initial.width
      let bottom = initial.y + initial.height

      if (edge.includes("e")) {
        right = clamp(
          right + deltaX,
          left + minimumWidth,
          Math.max(area.width, left + minimumWidth)
        )
      }
      if (edge.includes("s")) {
        bottom = clamp(
          bottom + deltaY,
          top + minimumHeight,
          Math.max(area.height, top + minimumHeight)
        )
      }
      if (edge.includes("w")) {
        left = clamp(initial.x + deltaX, 0, right - minimumWidth)
      }
      if (edge.includes("n")) {
        top = clamp(initial.y + deltaY, 0, bottom - minimumHeight)
      }

      working = {
        x: Math.round(left),
        y: Math.round(top),
        width: Math.round(Math.max(right - left, minimumWidth)),
        height: Math.round(Math.max(bottom - top, minimumHeight)),
      }
      setDraft(working)
    }

    const finish = () => {
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerup", finish)
      window.removeEventListener("pointercancel", finish)
      releasePointerCapture(surface, pointerId)
      setInteracting(false)
      setDraft(null)
      onUpdateBounds(working)
    }

    window.addEventListener("pointermove", handleMove)
    window.addEventListener("pointerup", finish)
    window.addEventListener("pointercancel", finish)
  }

  const openSnapFlyout = (element: HTMLElement) => {
    window.clearTimeout(snapCloseTimer.current)
    const bounds = element.getBoundingClientRect()
    setSnapAnchor({
      x: Math.max(8, Math.min(bounds.right - 312, window.innerWidth - 320)),
      y: bounds.bottom + 4,
    })
  }

  const scheduleSnapClose = () => {
    window.clearTimeout(snapCloseTimer.current)
    snapCloseTimer.current = window.setTimeout(() => setSnapAnchor(null), 220)
  }

  const canMinimize = app.canMinimize !== false
  const canMaximize = app.canMaximize !== false

  return (
    <section
      ref={elementRef}
      aria-label={title}
      aria-hidden={minimized || undefined}
      data-desktop-window={app.id}
      className={cn(
        "absolute flex flex-col overflow-hidden border bg-[#f3f3f3] dark:bg-[#202020]",
        "animate-[desktop-window-open_167ms_cubic-bezier(0,0,0,1)]",
        maximized ? "rounded-none" : "rounded-lg",
        app.forceLight && "desktop-window-force-light",
        blocked && "pointer-events-none",
        active
          ? "border-black/[0.11] shadow-[0_32px_64px_rgba(0,0,0,0.24),0_2px_21px_rgba(0,0,0,0.2)] dark:border-white/[0.12] dark:shadow-[0_32px_64px_rgba(0,0,0,0.55),0_2px_21px_rgba(0,0,0,0.45)]"
          : "border-black/[0.07] shadow-[0_16px_32px_rgba(0,0,0,0.16)] dark:border-white/[0.07] dark:shadow-[0_16px_32px_rgba(0,0,0,0.4)]"
      )}
      style={{
        left: effectiveRect.x,
        top: effectiveRect.y,
        width: effectiveRect.width,
        height: effectiveRect.height,
        zIndex: win.z,
        transform: minimized ? (minimizedTransform ?? "none") : undefined,
        opacity: minimized ? (minimizedTransform ? 0 : 1) : 1,
        pointerEvents: minimized ? "none" : undefined,
        transition: interacting
          ? "none"
          : minimized
            ? "transform 167ms cubic-bezier(0.55,0.55,0,1), opacity 100ms linear"
            : "transform 333ms cubic-bezier(0,0,0,1), opacity 83ms linear, left 167ms cubic-bezier(0.55,0.55,0,1), top 167ms cubic-bezier(0.55,0.55,0,1), width 167ms cubic-bezier(0.55,0.55,0,1), height 167ms cubic-bezier(0.55,0.55,0,1)",
      }}
      onPointerDownCapture={onFocus}
    >
      <header
        className={cn(
          "desktop-window-titlebar relative z-30 flex shrink-0 items-center bg-[#f3f3f3] dark:bg-[#202020]",
          legacy ? "h-[23px] pl-1.5" : "h-8 border-b border-black/[0.055] pl-3 dark:border-white/[0.055]"
        )}
        onPointerDown={beginDrag}
        onContextMenu={(event) => {
          event.preventDefault()
          event.stopPropagation()
          onTitleBarContext(event)
        }}
        onDoubleClick={(event) => {
          if (
            tablet ||
            !canMaximize ||
            (event.target as HTMLElement).closest("[data-window-control]")
          ) {
            return
          }
          onToggleMaximize()
        }}
      >
        <div className="flex min-w-0 flex-1 items-center overflow-hidden">
          <img
            src={app.icon}
            alt=""
            draggable={false}
            className={cn(
              "shrink-0 select-none object-contain",
              legacy ? "size-3" : "size-4",
              active ? "opacity-100" : "opacity-60"
            )}
          />
          <h2
            className={cn(
              "min-w-0 flex-1 truncate font-normal",
              legacy ? "ml-1 text-[11px]" : "ml-3 text-xs",
              "text-neutral-800 dark:text-neutral-100",
              active ? "opacity-100" : "opacity-50"
            )}
          >
            {title}
          </h2>
        </div>

        <div
          className={cn(
            "flex shrink-0 items-stretch",
            legacy ? "absolute right-0 top-0 h-[23px]" : "h-full",
            active
              ? "text-neutral-800 dark:text-neutral-100"
              : "text-neutral-500"
          )}
          onPointerDown={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          {canMinimize && (
            <button
              type="button"
              data-window-control
              title={t("desktop.window.minimize")}
              aria-label={t("desktop.window.minimize")}
              className={cn(
                "flex h-full items-center justify-center transition-colors duration-75",
                legacy
                  ? "desktop-window-control-legacy w-[37px]"
                  : "w-[46px] hover:bg-black/[0.055] active:bg-black/[0.09] dark:hover:bg-white/[0.06] dark:active:bg-white/[0.1]"
              )}
              onClick={onMinimize}
            >
              <svg viewBox="0 0 10 10" className="size-3" aria-hidden="true">
                <path d="M 1 5.5 H 9" fill="none" stroke="currentColor" strokeWidth={1} />
              </svg>
            </button>
          )}

          {canMaximize && !legacy && (
            <button
              type="button"
              data-window-control
              title={
                maximized
                  ? t("desktop.window.restore")
                  : t("desktop.window.maximize")
              }
              aria-label={
                maximized
                  ? t("desktop.window.restore")
                  : t("desktop.window.maximize")
              }
              className="flex h-full w-[46px] items-center justify-center transition-colors duration-75 hover:bg-black/[0.055] active:bg-black/[0.09] dark:hover:bg-white/[0.06] dark:active:bg-white/[0.1]"
              onPointerEnter={(event) => openSnapFlyout(event.currentTarget)}
              onPointerLeave={scheduleSnapClose}
              onClick={onToggleMaximize}
            >
              {maximized ? (
                <svg viewBox="0 0 10 10" className="size-3" aria-hidden="true">
                  <path
                    d="M 3.5 1.5 H 8.5 V 6.5 H 7.5 M 1.5 3.5 H 6.5 V 8.5 H 1.5 Z"
                    fill="none"
                    stroke="currentColor"
                    strokeLinejoin="round"
                    strokeWidth={1}
                  />
                </svg>
              ) : (
                <svg viewBox="0 0 10 10" className="size-3" aria-hidden="true">
                  <rect
                    x="1.5"
                    y="1.5"
                    width="7"
                    height="7"
                    rx="0.75"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1}
                  />
                </svg>
              )}
            </button>
          )}

          <button
            type="button"
            data-window-control
            title={t("desktop.window.close")}
            aria-label={t("desktop.window.close")}
            className={cn(
              "flex h-full items-center justify-center transition-colors duration-75 hover:bg-[#c42b1c] hover:text-white active:bg-[#a92318] active:text-white",
              legacy ? "w-[37px]" : "w-[46px]"
            )}
            onClick={onClose}
          >
            <svg viewBox="0 0 10 10" className="size-3" aria-hidden="true">
              <path
                d="M 1.5 1.5 L 8.5 8.5 M 8.5 1.5 L 1.5 8.5"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth={1}
              />
            </svg>
          </button>
        </div>
      </header>

      <div
        className={cn(
          "min-h-0 flex-1 overflow-hidden",
          app.kind === "system" && app.forceLight
            ? "bg-[#f0f0f0]"
            : "bg-white dark:bg-neutral-950"
        )}
      >
        {app.kind === "server" ? (
          <ServerFrame url={appUrl(uuid, app)} onActivate={onFocus} />
        ) : (
          children
        )}
      </div>

      {!maximized && !snapped && app.resizable !== false && !tablet && (
        <>
          {RESIZE_HANDLES.map(([edge, className]) => (
            <span
              key={edge}
              aria-hidden="true"
              className={cn("absolute z-40", className)}
              onPointerDown={(event) => beginResize(event, edge)}
            />
          ))}
        </>
      )}

      {interacting && (
        <div aria-hidden="true" className="absolute inset-0 z-50" />
      )}

      {snapAnchor && (
        <SnapLayoutFlyout
          x={snapAnchor.x}
          y={snapAnchor.y}
          onPick={(zone) => {
            setSnapAnchor(null)
            onSnap(zone)
          }}
          onEnter={() => window.clearTimeout(snapCloseTimer.current)}
          onLeave={scheduleSnapClose}
        />
      )}
    </section>
  )
}
