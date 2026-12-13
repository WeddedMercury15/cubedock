import { useEffect, useMemo, useState } from "react"

import { cn } from "cn"
import { useI18n } from "@/i18n"

type DesktopCalendarFlyoutProps = {
  showSeconds: boolean
  timeZone: string
}

export function DesktopCalendarFlyout({
  showSeconds,
  timeZone,
}: DesktopCalendarFlyoutProps) {
  const { t, language } = useI18n()
  const [now, setNow] = useState(() => new Date())
  const [selectedKey, setSelectedKey] = useState(() => {
    const today = new Date()
    return `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`
  })
  const [view, setView] = useState(() => {
    const today = new Date()
    return new Date(today.getFullYear(), today.getMonth(), 1)
  })

  useEffect(() => {
    const timer = window.setInterval(
      () => setNow(new Date()),
      showSeconds ? 1000 : 15_000
    )
    return () => window.clearInterval(timer)
  }, [showSeconds])

  const locale = language === "en-US" ? "en-US" : "zh-CN"
  const resolvedTimeZone = resolveTimeZone(timeZone)

  const time = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
        ...(showSeconds ? { second: "2-digit" as const } : {}),
        hour12: false,
        timeZone: resolvedTimeZone,
      }).format(now),
    [locale, now, resolvedTimeZone, showSeconds]
  )

  const fullDate = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "long",
        timeZone: resolvedTimeZone,
      }).format(now),
    [locale, now, resolvedTimeZone]
  )

  const weekdayLabels = useMemo(() => {
    const weekStart = locale === "en-US" ? 0 : 1
    const formatter = new Intl.DateTimeFormat(locale, { weekday: "narrow" })
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(2024, 0, 7 + ((weekStart + index) % 7))
      return formatter.format(date)
    })
  }, [locale])

  const weekStart = locale === "en-US" ? 0 : 1

  const cells = useMemo(() => {
    const year = view.getFullYear()
    const month = view.getMonth()
    const firstWeekday = (new Date(year, month, 1).getDay() - weekStart + 7) % 7
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const list: (Date | null)[] = []
    for (let index = 0; index < firstWeekday; index += 1) {
      list.push(null)
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      list.push(new Date(year, month, day))
    }
    while (list.length % 7 !== 0) {
      list.push(null)
    }
    return list
  }, [view, weekStart])

  const monthLabel = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
  }).format(view)

  const today = new Date()
  const todayKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`

  return (
    <div
      data-calendar-flyout
      className="absolute bottom-14 right-2 z-[10021] w-[360px] overflow-hidden rounded-lg border border-black/[0.08] bg-[#f3f3f3]/95 shadow-[0_24px_60px_rgba(0,0,0,0.32)] backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#202020]/95"
      onPointerDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      <div className="flex items-start justify-between px-5 pb-2 pt-4">
        <div>
          <p className="text-3xl font-semibold leading-9 tracking-tight text-neutral-900 tabular-nums dark:text-white">
            {time}
          </p>
          <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-300">
            {fullDate}
          </p>
        </div>
        <button
          type="button"
          className="mt-1 flex size-7 items-center justify-center rounded-[4px] text-neutral-600 transition-colors hover:bg-black/[0.06] dark:text-neutral-300 dark:hover:bg-white/[0.08]"
          onClick={() => setNow(new Date())}
          title={t("desktop.calendar.today")}
          aria-label={t("desktop.calendar.today")}
        >
          <span className="desktop-segoe-icon text-[12px] leading-none">
            {"\uE72C"}
          </span>
        </button>
      </div>

      <div className="px-4 pb-4">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-xs font-medium text-neutral-800 dark:text-neutral-100">
            {monthLabel}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={t("desktop.calendar.previousMonth")}
              className="flex size-7 items-center justify-center rounded-[4px] text-neutral-600 transition-colors hover:bg-black/[0.06] dark:text-neutral-300 dark:hover:bg-white/[0.08]"
              onClick={() =>
                setView((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))
              }
            >
              <span className="desktop-segoe-icon text-[10px] leading-none">
                {"\uE76B"}
              </span>
            </button>
            <button
              type="button"
              aria-label={t("desktop.calendar.nextMonth")}
              className="flex size-7 items-center justify-center rounded-[4px] text-neutral-600 transition-colors hover:bg-black/[0.06] dark:text-neutral-300 dark:hover:bg-white/[0.08]"
              onClick={() =>
                setView((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))
              }
            >
              <span className="desktop-segoe-icon text-[10px] leading-none">
                {"\uE76C"}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-y-0.5 text-center">
          {weekdayLabels.map((label, index) => (
            <span
              key={`${label}-${index}`}
              className="pb-1 text-[11px] text-neutral-500 dark:text-neutral-400"
            >
              {label}
            </span>
          ))}
          {cells.map((date, index) => {
            if (!date) {
              return <span key={`empty-${index}`} className="h-8" />
            }
            const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
            const isToday = key === todayKey
            const isSelected = key === selectedKey
            return (
              <button
                key={key}
                type="button"
                className={cn(
                  "mx-auto flex size-8 items-center justify-center rounded-full text-xs tabular-nums transition-colors duration-75",
                  isToday
                    ? "bg-[#0067c0] font-medium text-white dark:bg-[#4cc2ff] dark:text-[#202020]"
                    : isSelected
                      ? "bg-black/[0.06] text-neutral-900 ring-1 ring-inset ring-black/25 dark:bg-white/[0.08] dark:text-white dark:ring-white/25"
                      : "text-neutral-800 hover:bg-black/[0.06] dark:text-neutral-100 dark:hover:bg-white/[0.08]"
                )}
                onClick={() => setSelectedKey(key)}
              >
                {date.getDate()}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function resolveTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date())
    return timeZone
  } catch {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  }
}
