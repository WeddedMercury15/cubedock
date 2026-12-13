import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"

import { cn } from "cn"

export type DesktopMenuItem = {
  id: string
  label?: string
  icon?: ReactNode
  checked?: boolean
  disabled?: boolean
  danger?: boolean
  dividerBefore?: boolean
  submenu?: DesktopMenuItem[]
  onSelect?: () => void
}

type DesktopContextMenuProps = {
  x: number
  y: number
  items: DesktopMenuItem[]
  onClose: () => void
}

const MENU_WIDTH = 208
const SUBMENU_WIDTH = 184
const SCREEN_MARGIN = 8
const SUBMENU_CLOSE_DELAY = 140

const MENU_SURFACE =
  "rounded-lg border border-black/[0.08] bg-[#f3f3f3]/96 p-1 text-xs text-neutral-800 shadow-[0_8px_28px_rgba(0,0,0,0.26)] backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#2c2c2c]/96 dark:text-neutral-100"

const ROW_BASE =
  "flex h-8 w-full items-center gap-2 rounded text-left transition-colors duration-75"

const ROW_INTERACTIVE =
  "hover:bg-black/[0.05] active:bg-black/[0.08] dark:hover:bg-white/[0.06] dark:active:bg-white/[0.09]"

function MenuRowBody({
  item,
  chevron,
}: {
  item: DesktopMenuItem
  chevron?: boolean
}) {
  return (
    <>
      <span className="flex size-4 shrink-0 items-center justify-center">
        {item.checked ? (
          <span className="desktop-segoe-icon text-[12px] leading-none">
            {"\uE73E"}
          </span>
        ) : (
          item.icon
        )}
      </span>
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {chevron && (
        <span className="desktop-segoe-icon ml-auto shrink-0 text-[10px] leading-none opacity-70">
          {"\uE76C"}
        </span>
      )}
    </>
  )
}

export function DesktopContextMenu({
  x,
  y,
  items,
  onClose,
}: DesktopContextMenuProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [position, setPosition] = useState<{ left: number; top: number } | null>(
    null
  )
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null)
  const [submenuSide, setSubmenuSide] = useState<"right" | "left">("right")
  const submenuTimer = useRef(0)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  // Keep the whole menu inside the screen using its measured size.
  useLayoutEffect(() => {
    const element = containerRef.current
    if (!element) {
      return
    }
    const rect = element.getBoundingClientRect()
    const left = Math.max(
      SCREEN_MARGIN,
      Math.min(x, window.innerWidth - rect.width - SCREEN_MARGIN)
    )
    const top = Math.max(
      SCREEN_MARGIN,
      Math.min(y, window.innerHeight - rect.height - SCREEN_MARGIN)
    )
    setPosition((current) =>
      current && current.left === left && current.top === top
        ? current
        : { left, top }
    )
  }, [items, x, y])

  useEffect(() => {
    const isInside = (target: EventTarget | null) =>
      target instanceof Node && Boolean(containerRef.current?.contains(target))

    const handlePointerDown = (event: PointerEvent) => {
      if (isInside(event.target)) {
        return
      }
      onCloseRef.current()
    }
    const handleContextMenu = (event: MouseEvent) => {
      if (isInside(event.target)) {
        return
      }
      onCloseRef.current()
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation()
        onCloseRef.current()
      }
    }
    const handleScroll = () => onCloseRef.current()
    const handleBlur = () => onCloseRef.current()

    window.addEventListener("pointerdown", handlePointerDown, true)
    window.addEventListener("contextmenu", handleContextMenu, true)
    window.addEventListener("keydown", handleKeyDown, true)
    window.addEventListener("scroll", handleScroll, true)
    window.addEventListener("blur", handleBlur)
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown, true)
      window.removeEventListener("contextmenu", handleContextMenu, true)
      window.removeEventListener("keydown", handleKeyDown, true)
      window.removeEventListener("scroll", handleScroll, true)
      window.removeEventListener("blur", handleBlur)
    }
  }, [])

  useEffect(() => {
    return () => window.clearTimeout(submenuTimer.current)
  }, [])

  const cancelSubmenuClose = () => {
    window.clearTimeout(submenuTimer.current)
  }

  const scheduleSubmenuClose = () => {
    cancelSubmenuClose()
    submenuTimer.current = window.setTimeout(
      () => setOpenSubmenu(null),
      SUBMENU_CLOSE_DELAY
    )
  }

  const openSubmenuFor = (itemId: string, row: HTMLElement) => {
    cancelSubmenuClose()
    const rect = row.getBoundingClientRect()
    const spaceRight = window.innerWidth - SCREEN_MARGIN - rect.right
    setSubmenuSide(spaceRight >= SUBMENU_WIDTH + 4 ? "right" : "left")
    setOpenSubmenu(itemId)
  }

  const select = (item: DesktopMenuItem) => {
    if (item.disabled || item.submenu) {
      return
    }
    item.onSelect?.()
    onCloseRef.current()
  }

  const left = position?.left ?? x
  const top = position?.top ?? y

  return (
    <div
      ref={containerRef}
      role="menu"
      className={cn("desktop-surface fixed z-[10050]", MENU_SURFACE)}
      style={{ left, top, width: MENU_WIDTH }}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerLeave={scheduleSubmenuClose}
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      {items.map((item) => (
        <div
          key={item.id}
          className="relative"
          onPointerEnter={(event) => {
            if (item.submenu) {
              openSubmenuFor(item.id, event.currentTarget)
              return
            }
            if (openSubmenu) {
              scheduleSubmenuClose()
            }
          }}
        >
          {item.dividerBefore && (
            <div className="mx-2 my-1 h-px bg-black/10 dark:bg-white/10" />
          )}
          <button
            type="button"
            role={
              item.submenu
                ? "menuitem"
                : item.checked === undefined
                  ? "menuitem"
                  : "menuitemcheckbox"
            }
            aria-checked={item.checked}
            aria-haspopup={item.submenu ? "menu" : undefined}
            aria-expanded={item.submenu ? openSubmenu === item.id : undefined}
            disabled={item.disabled}
            className={cn(
              ROW_BASE,
              "px-2",
              item.disabled
                ? "cursor-default opacity-40"
                : [ROW_INTERACTIVE, item.danger && "text-[#c42b1c] dark:text-[#ff99a4]"],
              item.submenu && openSubmenu === item.id && !item.disabled
                ? "bg-black/[0.05] dark:bg-white/[0.06]"
                : null
            )}
            onClick={() => select(item)}
          >
            <MenuRowBody item={item} chevron={Boolean(item.submenu)} />
          </button>

          {item.submenu && openSubmenu === item.id && (
            <div
              role="menu"
              className={cn(
                "absolute -top-1",
                MENU_SURFACE,
                submenuSide === "left" ? "right-full mr-1" : "left-full ml-1"
              )}
              style={{ width: SUBMENU_WIDTH }}
              onPointerEnter={cancelSubmenuClose}
            >
              {item.submenu.map((child) => (
                <div key={child.id}>
                  {child.dividerBefore && (
                    <div className="mx-2 my-1 h-px bg-black/10 dark:bg-white/10" />
                  )}
                  <button
                    type="button"
                    role={
                      child.checked === undefined
                        ? "menuitem"
                        : "menuitemcheckbox"
                    }
                    aria-checked={child.checked}
                    disabled={child.disabled}
                    className={cn(
                      ROW_BASE,
                      "px-2",
                      child.disabled
                        ? "cursor-default opacity-40"
                        : [
                            ROW_INTERACTIVE,
                            child.danger && "text-[#c42b1c] dark:text-[#ff99a4]",
                          ]
                    )}
                    onClick={() => select(child)}
                  >
                    <MenuRowBody item={child} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
