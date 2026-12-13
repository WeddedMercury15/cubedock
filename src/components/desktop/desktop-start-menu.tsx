import { useEffect, useMemo, useRef, useState } from "react"

import { cn } from "cn"
import { useI18n, type MessageKey } from "@/i18n"
import type { PowerAction } from "@/lib/api/types"

import type { DesktopApp } from "./desktop-apps"

type DesktopStartMenuProps = {
  apps: DesktopApp[]
  pinned: string[]
  recent: string[]
  serverName: string
  serverStatus: string
  address?: string
  powerPending: boolean
  alignment: "center" | "left"
  onLaunch: (appId: string) => void
  onAppContext: (appId: string, event: React.MouseEvent) => void
  onOpenSettings: () => void
  onCopyAddress: () => void
  onExit: () => void
  onBackToServers: () => void
  onPower: (action: PowerAction) => void
}

const POWER_ICON = "\uE7E8"
const ACCOUNT_ICON = "\uE77B"
const COPY_ICON = "\uE8C8"

export function DesktopStartMenu({
  apps,
  pinned,
  recent,
  serverName,
  serverStatus,
  address,
  powerPending,
  alignment,
  onLaunch,
  onAppContext,
  onOpenSettings,
  onCopyAddress,
  onExit,
  onBackToServers,
  onPower,
}: DesktopStartMenuProps) {
  const { t, language } = useI18n()
  const [query, setQuery] = useState("")
  const [powerOpen, setPowerOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const powerRef = useRef<HTMLDivElement | null>(null)
  const accountRef = useRef<HTMLDivElement | null>(null)

  const visibleApps = useMemo(
    () => apps.filter((app) => app.showInStartMenu !== false),
    [apps]
  )

  const normalizedQuery = query.trim().toLocaleLowerCase()
  const results = useMemo(() => {
    if (!normalizedQuery) {
      return []
    }
    const locale = language === "en-US" ? "en-US" : "zh-Hans-CN"
    return visibleApps
      .filter((app) =>
        t(app.labelKey).toLocaleLowerCase().includes(normalizedQuery)
      )
      .sort((a, b) => t(a.labelKey).localeCompare(t(b.labelKey), locale))
  }, [language, normalizedQuery, t, visibleApps])

  const appMap = useMemo(
    () => new Map(visibleApps.map((app) => [app.id, app])),
    [visibleApps]
  )
  const pinnedApps = pinned
    .map((id) => appMap.get(id))
    .filter((app): app is DesktopApp => Boolean(app))
  const recentApps = recent
    .map((id) => appMap.get(id))
    .filter((app): app is DesktopApp => Boolean(app))
    .slice(0, 4)

  const sortedApps = useMemo(() => {
    const locale = language === "en-US" ? "en-US" : "zh-Hans-CN"
    return [...visibleApps].sort((a, b) =>
      t(a.labelKey).localeCompare(t(b.labelKey), locale)
    )
  }, [language, t, visibleApps])

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (!powerOpen && !accountOpen) {
      return
    }
    const handle = (event: PointerEvent) => {
      const target = event.target as Node
      if (powerRef.current?.contains(target) || accountRef.current?.contains(target)) {
        return
      }
      setPowerOpen(false)
      setAccountOpen(false)
    }
    window.addEventListener("pointerdown", handle, true)
    return () => window.removeEventListener("pointerdown", handle, true)
  }, [accountOpen, powerOpen])

  const powerActions: { action: PowerAction; labelKey: MessageKey }[] = [
    { action: "start", labelKey: "server.power.start" },
    { action: "restart", labelKey: "server.power.restart" },
    { action: "stop", labelKey: "server.power.stop" },
    { action: "kill", labelKey: "server.power.kill" },
  ]

  const menuSurface =
    "overflow-hidden rounded-lg border border-black/10 bg-[#f3f3f3]/97 p-1 text-[12px] text-neutral-900 shadow-[0_12px_32px_rgba(0,0,0,0.24)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#202020]/97 dark:text-neutral-100"

  return (
    <div
      data-start-menu
      className={cn(
        "absolute inset-x-0 bottom-[56px] z-[10020] flex px-3",
        alignment === "center" ? "justify-center" : "justify-start pl-2"
      )}
    >
      <aside
        className="desktop-start-menu-surface flex max-h-[min(700px,calc(100vh_-_4.5rem))] w-[min(640px,100%)] origin-bottom flex-col overflow-hidden rounded-lg border border-white/55 bg-[#f3f3f3]/90 shadow-[0_32px_64px_rgba(0,0,0,0.28)] backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#202020]/90"
        onPointerDown={(event) => event.stopPropagation()}
        onContextMenu={(event) => event.preventDefault()}
      >
        <div className="px-10 pb-3 pt-8">
          <div className="flex h-8 items-center rounded-[4px] border border-black/15 bg-white/92 transition-colors focus-within:border-[#0067c0] dark:border-white/15 dark:bg-white/[0.06] dark:focus-within:border-[#4cc2ff]">
            <span className="desktop-segoe-icon ml-2.5 text-[13px] leading-none text-neutral-500 dark:text-neutral-400">
              {"\uE721"}
            </span>
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              type="text"
              spellCheck={false}
              autoComplete="off"
              placeholder={t("desktop.searchApps")}
              aria-label={t("desktop.searchApps")}
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-xs text-neutral-800 outline-none placeholder:text-neutral-500 dark:text-neutral-100"
            />
          </div>
        </div>

        <div className="desktop-fluent-scrollbar min-h-0 flex-1 overflow-y-auto px-10 pb-4 pt-1">
          {normalizedQuery ? (
            results.length > 0 ? (
              <>
                <h2 className="mb-2 px-2 text-[13px] font-semibold text-neutral-900 dark:text-neutral-100">
                  {t("desktop.searchResults")}
                </h2>
                <div className="flex flex-col">
                  {results.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      className="flex h-10 items-center gap-3 rounded-[3px] px-2 text-left transition-colors duration-75 hover:bg-black/[0.05] active:bg-black/[0.085] dark:hover:bg-white/[0.06] dark:active:bg-white/[0.1]"
                      onClick={() => onLaunch(app.id)}
                      onContextMenu={(event) => {
                        event.preventDefault()
                        onAppContext(app.id, event)
                      }}
                    >
                      <img
                        src={app.icon}
                        alt=""
                        aria-hidden="true"
                        draggable={false}
                        className="size-8 shrink-0 select-none object-contain"
                      />
                      <span className="min-w-0 flex-1 truncate text-xs text-neutral-800 dark:text-neutral-100">
                        {t(app.labelKey)}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex min-h-48 flex-col items-center justify-center text-center text-neutral-400">
                <span className="desktop-segoe-icon text-[28px] leading-none">
                  {"\uE721"}
                </span>
                <p className="mt-2 text-xs">{t("desktop.noSearchResults")}</p>
              </div>
            )
          ) : showAll ? (
            <>
              <div className="mb-2 flex items-center justify-between px-2">
                <h2 className="text-[13px] font-semibold text-neutral-900 dark:text-neutral-100">
                  {t("desktop.moreApps")}
                </h2>
                <button
                  type="button"
                  className="flex items-center gap-1 rounded-[3px] px-2 py-1 text-[11px] text-neutral-600 transition-colors hover:bg-black/[0.05] dark:text-neutral-300 dark:hover:bg-white/[0.06]"
                  onClick={() => setShowAll(false)}
                >
                  <span className="desktop-segoe-icon text-[10px] leading-none">
                    {"\uE72B"}
                  </span>
                  {t("desktop.back")}
                </button>
              </div>
              <div className="flex flex-col">
                {sortedApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    className="flex h-10 items-center gap-3 rounded-[3px] px-2 text-left transition-colors duration-75 hover:bg-black/[0.05] active:bg-black/[0.085] dark:hover:bg-white/[0.06] dark:active:bg-white/[0.1]"
                    onClick={() => onLaunch(app.id)}
                    onContextMenu={(event) => {
                      event.preventDefault()
                      onAppContext(app.id, event)
                    }}
                  >
                    <img
                      src={app.icon}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      className="size-7 shrink-0 select-none object-contain"
                    />
                    <span className="min-w-0 flex-1 truncate text-xs text-neutral-800 dark:text-neutral-100">
                      {t(app.labelKey)}
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="mb-1 flex h-8 items-center justify-between px-2">
                <h2 className="text-[13px] font-semibold text-neutral-900 dark:text-neutral-100">
                  {t("desktop.pinned")}
                </h2>
                <button
                  type="button"
                  className="flex items-center gap-1 rounded-[3px] px-2 py-1 text-[11px] text-neutral-600 transition-colors hover:bg-black/[0.05] dark:text-neutral-300 dark:hover:bg-white/[0.06]"
                  onClick={() => setShowAll(true)}
                >
                  {t("desktop.moreApps")}
                  <span className="desktop-segoe-icon text-[9px] leading-none">
                    {"\uE76C"}
                  </span>
                </button>
              </div>

              {pinnedApps.length > 0 ? (
                <div className="grid grid-cols-4 gap-y-0.5 sm:grid-cols-6">
                  {pinnedApps.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      className="flex h-[88px] min-w-0 flex-col items-center justify-center gap-2 rounded-[4px] px-1.5 text-center transition-colors duration-75 hover:bg-black/[0.05] active:bg-black/[0.085] dark:hover:bg-white/[0.06] dark:active:bg-white/[0.1]"
                      onClick={() => onLaunch(app.id)}
                      onContextMenu={(event) => {
                        event.preventDefault()
                        onAppContext(app.id, event)
                      }}
                    >
                      <img
                        src={app.icon}
                        alt=""
                        aria-hidden="true"
                        draggable={false}
                        className="size-8 select-none object-contain"
                      />
                      <span className="block w-full truncate px-0.5 text-xs text-neutral-800 dark:text-neutral-100">
                        {t(app.labelKey)}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="px-2 py-6 text-xs text-neutral-500">
                  {t("desktop.noApps")}
                </p>
              )}

              <div className="mt-5 flex h-8 items-center justify-between px-2">
                <h2 className="text-[13px] font-semibold text-neutral-900 dark:text-neutral-100">
                  {t("desktop.recommended")}
                </h2>
              </div>

              {recentApps.length > 0 ? (
                <div className="grid grid-cols-2 gap-0.5">
                  {recentApps.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      className="flex min-w-0 items-center gap-3 rounded-[3px] px-2 py-1.5 text-left transition-colors duration-75 hover:bg-black/[0.05] dark:hover:bg-white/[0.06]"
                      onClick={() => onLaunch(app.id)}
                    >
                      <img
                        src={app.icon}
                        alt=""
                        aria-hidden="true"
                        draggable={false}
                        className="size-7 shrink-0 select-none object-contain"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-xs text-neutral-800 dark:text-neutral-100">
                          {t(app.labelKey)}
                        </span>
                        <span className="mt-0.5 block truncate text-[10px] text-neutral-500 dark:text-neutral-400">
                          {t("desktop.recentlyUsed")}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="px-2 py-2 text-[11px] text-neutral-500 dark:text-neutral-400">
                  {t("desktop.recommendedEmpty")}
                </p>
              )}
            </>
          )}
        </div>

        <footer className="relative flex h-14 shrink-0 items-center justify-between border-t border-black/[0.06] bg-black/[0.02] px-6 dark:border-white/[0.06] dark:bg-white/[0.02]">
          <div ref={accountRef} className="relative">
            <button
              type="button"
              className={cn(
                "flex h-10 items-center gap-2.5 rounded-[4px] px-2 pr-3 transition-colors duration-100",
                accountOpen
                  ? "bg-black/[0.06] dark:bg-white/[0.08]"
                  : "hover:bg-black/[0.05] dark:hover:bg-white/[0.06]"
              )}
              aria-expanded={accountOpen}
              onClick={() => {
                setAccountOpen((open) => !open)
                setPowerOpen(false)
              }}
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-white/80 text-neutral-600 ring-1 ring-black/10 dark:bg-white/[0.12] dark:text-neutral-200 dark:ring-white/15">
                <span className="desktop-segoe-icon text-[15px] leading-none">
                  {ACCOUNT_ICON}
                </span>
              </span>
              <span className="max-w-40 truncate text-xs text-neutral-800 dark:text-neutral-100">
                {serverName}
              </span>
            </button>

            {accountOpen && (
              <div className={cn("absolute bottom-[calc(100%_+_8px)] left-0 w-56", menuSurface)}>
                <div className="px-2.5 py-2">
                  <p className="truncate text-xs font-medium">{serverName}</p>
                  <p className="mt-0.5 text-[10px] text-neutral-500 dark:text-neutral-400">
                    {statusLabel(serverStatus, address)}
                  </p>
                </div>
                <div className="mx-2 my-1 h-px bg-black/10 dark:bg-white/10" />
                <button
                  type="button"
                  className="flex h-8 w-full items-center gap-2.5 rounded-[3px] px-2.5 text-left transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
                  onClick={() => {
                    setAccountOpen(false)
                    onBackToServers()
                  }}
                >
                  <span className="desktop-segoe-icon text-[12px] leading-none opacity-70">
                    {"\uE71D"}
                  </span>
                  <span className="truncate">{t("desktop.backToServers")}</span>
                </button>
                <button
                  type="button"
                  className="flex h-8 w-full items-center gap-2.5 rounded-[3px] px-2.5 text-left transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
                  onClick={() => {
                    setAccountOpen(false)
                    onCopyAddress()
                  }}
                >
                  <span className="desktop-segoe-icon text-[12px] leading-none opacity-70">
                    {COPY_ICON}
                  </span>
                  <span className="truncate">{t("desktop.copyAddress")}</span>
                </button>
                <button
                  type="button"
                  className="flex h-8 w-full items-center gap-2.5 rounded-[3px] px-2.5 text-left transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
                  onClick={() => {
                    setAccountOpen(false)
                    onOpenSettings()
                  }}
                >
                  <img
                    src="/assets/desktop/settings.png"
                    alt=""
                    aria-hidden="true"
                    className="size-4 -translate-x-0.5 select-none object-contain"
                  />
                  <span className="truncate">{t("desktop.apps.settings")}</span>
                </button>
                <div className="mx-2 my-1 h-px bg-black/10 dark:bg-white/10" />
                <button
                  type="button"
                  className="flex h-8 w-full items-center gap-2.5 rounded-[3px] px-2.5 text-left transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
                  onClick={() => {
                    setAccountOpen(false)
                    onExit()
                  }}
                >
                  <span className="desktop-segoe-icon text-[12px] leading-none opacity-70">
                    {"\uE7E8"}
                  </span>
                  <span className="truncate">{t("desktop.exit")}</span>
                </button>
              </div>
            )}
          </div>

          <div ref={powerRef} className="relative">
            <button
              type="button"
              aria-label={t("desktop.power")}
              title={t("desktop.power")}
              aria-expanded={powerOpen}
              className={cn(
                "flex size-9 items-center justify-center rounded-[4px] transition-colors duration-100",
                powerOpen
                  ? "bg-black/[0.06] dark:bg-white/[0.08]"
                  : "hover:bg-black/[0.05] dark:hover:bg-white/[0.06]"
              )}
              onClick={() => {
                setPowerOpen((open) => !open)
                setAccountOpen(false)
              }}
            >
              <span className="desktop-segoe-icon text-[15px] leading-none">
                {POWER_ICON}
              </span>
            </button>

            {powerOpen && (
              <div className={cn("absolute bottom-[calc(100%_+_8px)] right-0 w-56", menuSurface)}>
                <div className="px-2.5 py-2">
                  <p className="truncate text-xs font-medium">{serverName}</p>
                  <p className="mt-0.5 text-[10px] text-neutral-500 dark:text-neutral-400">
                    {statusLabel(serverStatus, address)}
                  </p>
                </div>
                <div className="mx-2 my-1 h-px bg-black/10 dark:bg-white/10" />
                {powerActions.map((item) => (
                  <button
                    key={item.action}
                    type="button"
                    disabled={powerPending}
                    className="flex h-8 w-full items-center gap-2.5 rounded-[3px] px-2.5 text-left transition-colors duration-75 hover:bg-black/[0.05] active:bg-black/[0.08] disabled:text-neutral-400 dark:hover:bg-white/[0.07] dark:disabled:text-neutral-500"
                    onClick={() => {
                      setPowerOpen(false)
                      onPower(item.action)
                    }}
                  >
                    <span className="desktop-segoe-icon text-[12px] leading-none opacity-70">
                      {POWER_ICON}
                    </span>
                    <span className="truncate">{t(item.labelKey)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </footer>
      </aside>
    </div>
  )
}

function statusLabel(status: string, address?: string) {
  return address ? `${status} · ${address}` : status
}
