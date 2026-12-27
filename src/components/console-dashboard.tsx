import {
  ChevronDownIcon,
  CpuIcon,
  MemoryStickIcon,
  NetworkIcon,
} from "lucide-react"

import { useI18n, type MessageKey } from "@/i18n"
import { formatBytes } from "@/lib/format"
import { serverStatusKey } from "@/components/status-badge"

type LiveStats = {
  cpuPercent?: number
  memoryRss?: number
  memoryLimit?: number
  networkRxBytes?: number
  networkTxBytes?: number
}

function formatTraffic(bytes: number) {
  return formatBytes(Math.max(0, bytes)).replace(/ ([A-Z]+)$/, "$1")
}

function clampPercent(value: number) {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, value))
}

export function ConsoleDashboard({
  status,
  stats,
  cpuAllocation,
  memoryLimitMb,
  collapsed,
  onToggle,
}: {
  status?: string
  stats: LiveStats | null
  cpuAllocation?: number
  memoryLimitMb?: number
  collapsed: boolean
  onToggle: () => void
}) {
  const { t } = useI18n()
  const label = (key: string) => t(`server.console.dashboard.${key}` as MessageKey)
  const statusKey = serverStatusKey(status ?? "unknown")
  const statusText = t(`servers.status.${statusKey}` as MessageKey)
  const statusTransitioning = ["starting", "stopping", "installing", "transferring"].includes(statusKey)

  const normalizedCpuLimit = cpuAllocation && cpuAllocation > 0 ? cpuAllocation : 100
  const cpuUsage = Math.max(0, Number(stats?.cpuPercent ?? 0))
  const cpuDisplay = Number.isFinite(cpuUsage) ? cpuUsage.toFixed(2) : "0.00"
  const cpuProgress = clampPercent((cpuUsage / normalizedCpuLimit) * 100)

  const memoryLimit = Number(stats?.memoryLimit ?? 0) || (memoryLimitMb ? memoryLimitMb * 1024 * 1024 : 0)
  const memoryBytes = Math.max(0, Number(stats?.memoryRss ?? 0))
  const memoryGb = memoryBytes / 1024 ** 3
  const memoryLimitGb = memoryLimit / 1024 ** 3
  const memoryDisplay = Number.isFinite(memoryGb) ? memoryGb.toFixed(2) : "0.00"
  const memoryLimitDisplay = memoryLimitGb > 0
    ? `${Math.round(memoryLimitGb)}${label("gb")}`
    : "—"
  const memoryProgress = memoryLimit > 0 ? clampPercent((memoryBytes / memoryLimit) * 100) : 0

  const rx = Math.max(0, Number(stats?.networkRxBytes ?? 0))
  const tx = Math.max(0, Number(stats?.networkTxBytes ?? 0))
  const format = (bytes: number) => formatTraffic(bytes)

  return (
    <div className="flex-none overflow-hidden rounded-lg border border-border bg-muted/40">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-accent/60"
        aria-expanded={!collapsed}
        aria-label={label(collapsed ? "expand" : "collapse")}
        title={label(collapsed ? "expand" : "collapse")}
        onClick={onToggle}
      >
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border bg-background px-2 py-1 text-xs font-semibold">
          <span
            className={`size-1.5 rounded-full bg-current ${statusTransitioning ? "animate-pulse" : ""}`}
          />
          {statusText}
        </span>
        <span className="flex min-w-0 items-center justify-end gap-3 text-xs font-medium text-muted-foreground">
          <span className="flex items-center gap-1">
            <CpuIcon className="size-3.5 text-primary" />
            <span className="tabular-nums">{cpuDisplay}%</span>
          </span>
          <span className="flex items-center gap-1">
            <MemoryStickIcon className="size-3.5 text-blue-500" />
            <span className="tabular-nums">{Math.round(memoryProgress)}%</span>
          </span>
          <span className="flex items-center gap-1">
            <NetworkIcon className="size-3.5 text-cyan-500" />
            <span className="tabular-nums text-blue-500">{format(tx)}↑</span>
            <span className="tabular-nums text-cyan-500">{format(rx)}↓</span>
          </span>
          <ChevronDownIcon
            className={`size-4 shrink-0 transition-transform duration-200 ${collapsed ? "-rotate-90" : "rotate-0"}`}
          />
        </span>
      </button>

      <div
        className="grid transition-[grid-template-rows] duration-200 ease-out"
        style={{ gridTemplateRows: collapsed ? "0fr" : "1fr" }}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="p-2">
            <div className="grid gap-2 md:grid-cols-3">
              <div className="min-w-0 rounded-lg border bg-background px-3 py-2">
                <div className="mb-1 truncate text-xs text-muted-foreground">{label("cpuUsage")}</div>
                <div className="truncate text-sm font-semibold tabular-nums md:text-base">
                  {cpuDisplay}% / {normalizedCpuLimit}%
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${cpuProgress}%` }}
                  />
                </div>
              </div>
              <div className="min-w-0 rounded-lg border bg-background px-3 py-2">
                <div className="mb-1 truncate text-xs text-muted-foreground">{label("memoryUsage")}</div>
                <div className="truncate text-sm font-semibold tabular-nums md:text-base">
                  {memoryDisplay} / {memoryLimitDisplay}
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${memoryProgress}%` }}
                  />
                </div>
              </div>
              <div className="min-w-0 rounded-lg border bg-background px-3 py-2">
                <div className="mb-1 truncate text-xs text-muted-foreground">{label("networkTraffic")}</div>
                <div className="flex items-center gap-2 truncate text-sm font-semibold tabular-nums md:text-base">
                  <span className="text-blue-500">{format(tx)}↑</span>
                  <span className="text-cyan-500">{format(rx)}↓</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
