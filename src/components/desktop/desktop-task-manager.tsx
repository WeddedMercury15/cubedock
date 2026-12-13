import { useMemo, useState } from "react"

import { cn } from "cn"
import { useI18n } from "@/i18n"

import type { DesktopApp } from "./desktop-apps"
import type { DesktopWindowState } from "./desktop-types"

type DesktopTaskManagerProps = {
  apps: DesktopApp[]
  windows: DesktopWindowState[]
  activeId: string | null
  serverName: string
  statusText: string
  cpuPercent?: number
  memoryMb?: number
  address?: string
  onOpenApp: (appId: string) => void
  onActivateWindow: (windowId: string) => void
  onEndTask: (windowId: string) => void
}

const NAV_ICONS = ["\uE9D9", "\uE9D2"]

export function DesktopTaskManager({
  apps,
  windows,
  activeId,
  serverName,
  statusText,
  cpuPercent,
  memoryMb,
  address,
  onOpenApp,
  onActivateWindow,
  onEndTask,
}: DesktopTaskManagerProps) {
  const { t } = useI18n()
  const [tab, setTab] = useState<"processes" | "performance">("processes")
  const [query, setQuery] = useState("")

  const appMap = useMemo(() => new Map(apps.map((app) => [app.id, app])), [apps])

  const rows = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase()
    return windows.flatMap((win) => {
      const app = appMap.get(win.appId)
      if (!app) {
        return []
      }
      const label = t(app.labelKey)
      if (normalized && !label.toLocaleLowerCase().includes(normalized)) {
        return []
      }
      return [{ win, app, label }]
    })
  }, [appMap, query, t, windows])

  const tabs = [
    { id: "processes" as const, label: t("desktop.taskManager.processes") },
    { id: "performance" as const, label: t("desktop.taskManager.performance") },
  ]

  return (
    <div className="flex h-full min-h-0 bg-[#f3f3f3] text-neutral-900 dark:bg-[#202020] dark:text-neutral-100">
      <aside className="flex w-52 shrink-0 flex-col gap-1 p-2">
        <div className="flex items-center gap-3 px-3 py-3">
          <img
            src="/assets/desktop/task-manager.png"
            alt=""
            aria-hidden="true"
            className="size-7 select-none object-contain"
          />
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold">
              {t("desktop.apps.taskManager")}
            </span>
            <span className="block truncate text-[10px] text-neutral-500 dark:text-neutral-400">
              {serverName}
            </span>
          </span>
        </div>

        {tabs.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className={cn(
              "flex h-9 items-center gap-3 rounded px-3 text-left text-sm transition-colors duration-100",
              tab === item.id
                ? "bg-black/[0.05] font-medium dark:bg-white/[0.07]"
                : "text-neutral-700 hover:bg-black/[0.035] dark:text-neutral-300 dark:hover:bg-white/[0.05]"
            )}
            onClick={() => setTab(item.id)}
          >
            <span className="desktop-segoe-icon text-[15px] leading-none opacity-80">
              {NAV_ICONS[index]}
            </span>
            <span className="truncate">{item.label}</span>
          </button>
        ))}

        <div className="mt-auto rounded-md border border-black/[0.06] bg-white/50 p-3 text-[11px] dark:border-white/[0.06] dark:bg-white/[0.04]">
          <p className="truncate font-medium">{serverName}</p>
          <p className="mt-0.5 text-neutral-500 dark:text-neutral-400">
            {statusText}
          </p>
          {address && (
            <p className="mt-1 truncate font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
              {address}
            </p>
          )}
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 px-3 pt-3">
          <div className="flex h-8 min-w-0 flex-1 items-center rounded border border-black/10 bg-white/70 px-2 dark:border-white/10 dark:bg-white/[0.06]">
            <span className="desktop-segoe-icon mr-2 text-[13px] leading-none text-neutral-500">
              {"\uE721"}
            </span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("desktop.taskManager.search")}
              spellCheck={false}
              className="h-full min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-neutral-500"
            />
          </div>
          <button
            type="button"
            className="h-8 rounded border border-black/10 bg-white/70 px-3 text-xs transition-colors hover:bg-black/[0.04] dark:border-white/10 dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
            onClick={() => onOpenApp("run")}
          >
            {t("desktop.taskManager.runNewTask")}
          </button>
        </div>

        {tab === "processes" ? (
          <div className="min-h-0 flex-1 overflow-auto px-3 pb-3 pt-3 desktop-fluent-scrollbar">
            <div className="grid grid-cols-[minmax(0,1fr)_92px_64px_72px] items-center gap-2 border-b border-black/10 pb-1.5 text-[11px] text-neutral-500 dark:border-white/10 dark:text-neutral-400">
              <span>{t("desktop.taskManager.name")}</span>
              <span>{t("desktop.taskManager.status")}</span>
              <span className="text-right">
                {t("desktop.taskManager.cpu")}
              </span>
              <span className="text-right">
                {t("desktop.taskManager.memory")}
              </span>
            </div>

            {rows.length === 0 ? (
              <p className="py-10 text-center text-xs text-neutral-500 dark:text-neutral-400">
                {t("desktop.taskManager.empty")}
              </p>
            ) : (
              rows.map(({ win, app, label }) => (
                <div
                  key={win.id}
                  role="button"
                  tabIndex={0}
                  className={cn(
                    "group grid h-9 cursor-default grid-cols-[minmax(0,1fr)_92px_64px_72px] items-center gap-2 rounded px-1 text-xs transition-colors",
                    win.id === activeId
                      ? "bg-black/[0.045] dark:bg-white/[0.07]"
                      : "hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
                  )}
                  onClick={() => onActivateWindow(win.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      onActivateWindow(win.id)
                    }
                  }}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <img
                      src={app.icon}
                      alt=""
                      aria-hidden="true"
                      className="size-4 shrink-0 select-none object-contain"
                    />
                    <span className="truncate">{label}</span>
                  </span>
                  <span className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                    {win.mode === "minimized"
                      ? t("desktop.taskManager.statusMinimized")
                      : t("desktop.taskManager.statusRunning")}
                  </span>
                  <span className="text-right text-[11px] text-neutral-500 dark:text-neutral-400">
                    {win.id === activeId && typeof cpuPercent === "number"
                      ? `${Math.round(cpuPercent)}%`
                      : "0%"}
                  </span>
                  <span className="flex items-center justify-end gap-2 text-right text-[11px] text-neutral-500 dark:text-neutral-400">
                    {win.id === activeId && typeof memoryMb === "number"
                      ? `${Math.round(memoryMb)} MB`
                      : "—"}
                    <button
                      type="button"
                      title={t("desktop.taskManager.endTask")}
                      aria-label={t("desktop.taskManager.endTask")}
                      className="flex size-5 shrink-0 items-center justify-center rounded text-neutral-500 opacity-0 transition-opacity hover:bg-black/10 hover:text-[#c42b1c] group-hover:opacity-100 focus-visible:opacity-100 dark:hover:bg-white/10"
                      onClick={(event) => {
                        event.stopPropagation()
                        onEndTask(win.id)
                      }}
                    >
                      <span className="desktop-segoe-icon text-[11px] leading-none">
                        {"\uE711"}
                      </span>
                    </button>
                  </span>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-auto p-4 desktop-fluent-scrollbar">
            <div className="grid gap-3 sm:grid-cols-2">
              <PerformanceCard
                title={t("desktop.taskManager.cpu")}
                value={
                  typeof cpuPercent === "number"
                    ? `${Math.round(cpuPercent)}%`
                    : "—"
                }
                detail={t("desktop.taskManager.cpuDetail")}
                ratio={
                  typeof cpuPercent === "number"
                    ? Math.min(cpuPercent / 100, 1)
                    : 0
                }
              />
              <PerformanceCard
                title={t("desktop.taskManager.memory")}
                value={typeof memoryMb === "number" ? `${Math.round(memoryMb)} MB` : "—"}
                detail={t("desktop.taskManager.memoryDetail")}
                ratio={
                  typeof memoryMb === "number"
                    ? Math.min(memoryMb / 4096, 1)
                    : 0
                }
              />
              <PerformanceCard
                title={t("desktop.taskManager.status")}
                value={statusText}
                detail={serverName}
                ratio={0.34}
              />
              <PerformanceCard
                title={t("desktop.taskManager.windows")}
                value={String(windows.length)}
                detail={t("desktop.taskManager.windowsDetail")}
                ratio={Math.min(windows.length / 10, 1)}
              />
            </div>
          </div>
        )}

        <footer className="flex h-8 shrink-0 items-center justify-between border-t border-black/10 px-3 text-[11px] text-neutral-500 dark:border-white/10 dark:text-neutral-400">
          <span>
            {t("desktop.taskManager.processCount", {
              count: String(windows.length),
            })}
          </span>
          <span>
            {typeof cpuPercent === "number"
              ? `${Math.round(cpuPercent)}% · ${
                  typeof memoryMb === "number" ? `${Math.round(memoryMb)} MB` : "—"
                }`
              : "—"}
          </span>
        </footer>
      </main>
    </div>
  )
}

function PerformanceCard({
  title,
  value,
  detail,
  ratio,
}: {
  title: string
  value: string
  detail: string
  ratio: number
}) {
  return (
    <div className="rounded-lg border border-black/[0.07] bg-white/55 p-3 shadow-sm dark:border-white/[0.07] dark:bg-white/[0.045]">
      <p className="text-xs text-neutral-500 dark:text-neutral-400">{title}</p>
      <p className="mt-1 text-xl font-semibold tracking-tight">{value}</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.1]">
        <div
          className="h-full rounded-full bg-[#0067c0] dark:bg-[#4cc2ff]"
          style={{ width: `${Math.max(4, Math.round(ratio * 100))}%` }}
        />
      </div>
      <p className="mt-2 truncate text-[11px] text-neutral-500 dark:text-neutral-400">
        {detail}
      </p>
    </div>
  )
}
