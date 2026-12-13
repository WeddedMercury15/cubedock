import { useState } from "react"

import { cn } from "cn"
import { useI18n } from "@/i18n"

type DesktopResourceMonitorProps = {
  serverName: string
  statusText: string
  address?: string
  cpuPercent?: number
  memoryMb?: number
}

function formatValue(value?: number, suffix = "") {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return "—"
  }
  return `${Math.round(value)}${suffix}`
}

export function DesktopResourceMonitor({
  serverName,
  statusText,
  address,
  cpuPercent,
  memoryMb,
}: DesktopResourceMonitorProps) {
  const { t } = useI18n()
  const [open, setOpen] = useState(true)

  const rows = [
    {
      id: "cpu",
      label: t("desktop.monitor.cpu"),
      value: formatValue(cpuPercent, "%"),
      ratio: typeof cpuPercent === "number" ? cpuPercent / 100 : 0,
    },
    {
      id: "memory",
      label: t("desktop.monitor.memory"),
      value: formatValue(memoryMb, " MB"),
      ratio: typeof memoryMb === "number" ? memoryMb / 4096 : 0,
    },
  ]

  return (
    <div
      data-desktop-widget
      className="absolute right-4 top-4 z-[5] w-[232px] select-none overflow-hidden rounded-xl border border-white/15 bg-[#1b1f24]/55 text-white shadow-[0_10px_36px_rgba(0,0,0,0.32)] backdrop-blur-xl"
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06]"
        onClick={() => setOpen((current) => !current)}
      >
        <span className="size-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11px] font-medium">
            {serverName}
          </span>
          <span className="block truncate text-[10px] text-white/55">
            {statusText}
          </span>
        </span>
        <span
          className={cn(
            "desktop-segoe-icon shrink-0 text-[10px] leading-none text-white/60 transition-transform duration-200",
            open && "rotate-180"
          )}
        >
          {"\uE70D"}
        </span>
      </button>

      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-out",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        )}
      >
        <div className="overflow-hidden">
          <div className="space-y-2.5 px-3 pb-3">
            {rows.map((row) => (
              <div key={row.id}>
                <div className="mb-1 flex items-center justify-between text-[10px] text-white/60">
                  <span>{row.label}</span>
                  <span className="font-mono text-white/85">{row.value}</span>
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-white/12">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-[width] duration-500"
                    style={{
                      width: `${Math.min(100, Math.max(2, Math.round(row.ratio * 100)))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
            {address && (
              <p className="truncate border-t border-white/10 pt-2 font-mono text-[10px] text-white/50">
                {address}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
