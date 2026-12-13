import { useEffect, useMemo, useRef, useState } from "react"

import { cn } from "cn"
import { useI18n, type MessageKey } from "@/i18n"

import {
  DESKTOP_SYSTEM_WALLPAPER_URLS,
  createDesktopWallpaperStyle,
  resolveDesktopSystemWallpaper,
} from "./desktop-wallpapers"
import type {
  DesktopTaskbarAlignment,
  DesktopTaskbarCombination,
  DesktopWallpaperFit,
  DesktopWallpaperPreference,
} from "./desktop-types"
import type { DesktopSettings } from "./use-desktop-settings"

type SettingsPage =
  | "personalization"
  | "background"
  | "colors"
  | "taskbar"
  | "time"
  | "system"

export type { SettingsPage }

type DesktopSystemSettingsProps = {
  page: SettingsPage
  onPageChange: (page: SettingsPage) => void
  settings: DesktopSettings
  update: (patch: Partial<DesktopSettings>) => void
  isDark: boolean
  theme: string
  setTheme: (theme: "light" | "dark" | "system") => void
  serverName: string
  statusText: string
  address?: string
  onCopyAddress: () => void
}

const TIME_ZONES = [
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Asia/Kolkata",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Moscow",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Australia/Sydney",
  "UTC",
]

type Option<T extends string> = { value: T; label: string }

function WinSelect<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T
  options: Option<T>[]
  onChange: (value: T) => void
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const selected = options.find((option) => option.value === value)

  useEffect(() => {
    if (!open) {
      return
    }
    const handle = (event: PointerEvent) => {
      if (containerRef.current?.contains(event.target as Node)) {
        return
      }
      setOpen(false)
    }
    window.addEventListener("pointerdown", handle, true)
    return () => window.removeEventListener("pointerdown", handle, true)
  }, [open])

  return (
    <div ref={containerRef} className={cn("relative shrink-0", className)}>
      <button
        type="button"
        aria-expanded={open}
        className="flex h-8 w-full items-center justify-between gap-2 rounded border border-black/15 bg-black/[0.035] px-2.5 text-left text-xs shadow-none transition-colors hover:bg-black/[0.06] dark:border-white/15 dark:bg-white/[0.06] dark:hover:bg-white/[0.09]"
        onClick={() => setOpen((current) => !current)}
      >
        <span className="truncate">{selected?.label ?? value}</span>
        <span className="desktop-segoe-icon shrink-0 text-[9px] leading-none opacity-70">
          {"\uE70D"}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%_+_4px)] z-[50] max-h-64 w-full min-w-[9rem] overflow-y-auto rounded-lg border border-black/10 bg-[#f3f3f3]/98 p-1 text-xs shadow-xl shadow-black/25 backdrop-blur-xl desktop-fluent-scrollbar dark:border-white/10 dark:bg-[#252525]/98">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              className={cn(
                "flex h-8 w-full items-center rounded px-2.5 text-left transition-colors",
                option.value === value
                  ? "bg-black/[0.06] dark:bg-white/[0.08]"
                  : "hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
              )}
              onClick={() => {
                onChange(option.value)
                setOpen(false)
              }}
            >
              <span className="min-w-0 flex-1 truncate">{option.label}</span>
              {option.value === value && (
                <span className="desktop-segoe-icon ml-2 text-[11px] leading-none">
                  {"\uE73E"}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function WinSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: () => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={cn(
        "relative h-5 w-10 shrink-0 rounded-full border transition-colors duration-100",
        checked
          ? "border-transparent bg-[#0067c0] dark:bg-[#4cc2ff]"
          : "border-black/40 bg-transparent hover:bg-black/[0.05] dark:border-white/40 dark:hover:bg-white/[0.06]"
      )}
      onClick={onChange}
    >
      <span
        className={cn(
          "absolute top-1/2 size-3 -translate-y-1/2 rounded-full transition-[left,background-color] duration-100",
          checked
            ? "left-[22px] bg-white dark:bg-[#202020]"
            : "left-[4px] bg-neutral-700 dark:bg-neutral-200"
        )}
      />
    </button>
  )
}

function SettingsRow({
  icon,
  label,
  description,
  children,
  divider = true,
  onClick,
}: {
  icon: string
  label: string
  description?: string
  children?: React.ReactNode
  divider?: boolean
  onClick?: () => void
}) {
  const content = (
    <>
      <span className="desktop-segoe-icon mt-0.5 shrink-0 text-[16px] leading-none text-neutral-700 dark:text-neutral-200">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[11px] leading-4 text-neutral-500 dark:text-neutral-400">
            {description}
          </span>
        )}
      </span>
      {children}
    </>
  )

  const className = cn(
    "flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left",
    divider && "border-b border-black/[0.06] last:border-b-0 dark:border-white/[0.06]",
    onClick && "transition-colors hover:bg-black/[0.035] dark:hover:bg-white/[0.04]"
  )

  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick}>
        {content}
      </button>
    )
  }

  return <div className={className}>{content}</div>
}

export function DesktopSystemSettings({
  page,
  onPageChange: setPage,
  settings,
  update,
  isDark,
  theme,
  setTheme,
  serverName,
  statusText,
  address,
  onCopyAddress,
}: DesktopSystemSettingsProps) {
  const { t } = useI18n()

  const wallpaperPreferenceOptions: Option<DesktopWallpaperPreference>[] = [
    { value: "system", label: t("desktop.settings.wallpaperFollowSystem") },
    { value: "light", label: t("desktop.settings.wallpaperLight") },
    { value: "dark", label: t("desktop.settings.wallpaperDark") },
  ]

  const wallpaperFitOptions: Option<DesktopWallpaperFit>[] = [
    { value: "fill", label: t("desktop.settings.fitFill") },
    { value: "fit", label: t("desktop.settings.fitFit") },
    { value: "stretch", label: t("desktop.settings.fitStretch") },
    { value: "tile", label: t("desktop.settings.fitTile") },
    { value: "center", label: t("desktop.settings.fitCenter") },
  ]

  const themeOptions: Option<"light" | "dark" | "system">[] = [
    { value: "light", label: t("desktop.settings.modeLight") },
    { value: "dark", label: t("desktop.settings.modeDark") },
    { value: "system", label: t("desktop.settings.modeSystem") },
  ]

  const alignmentOptions: Option<DesktopTaskbarAlignment>[] = [
    { value: "center", label: t("desktop.settings.alignCenter") },
    { value: "left", label: t("desktop.settings.alignLeft") },
  ]

  const combinationOptions: Option<DesktopTaskbarCombination>[] = [
    { value: "always", label: t("desktop.settings.combineAlways") },
    { value: "when-full", label: t("desktop.settings.combineWhenFull") },
    { value: "never", label: t("desktop.settings.combineNever") },
  ]

  const timeZoneOptions = useMemo<Option<string>[]>(() => {
    const zones = new Set([settings.timeZone, ...TIME_ZONES])
    return [...zones].map((zone) => ({ value: zone, label: zone }))
  }, [settings.timeZone])

  const wallpaper = resolveDesktopSystemWallpaper(settings.wallpaper, isDark)
  const previewStyle = createDesktopWallpaperStyle(
    DESKTOP_SYSTEM_WALLPAPER_URLS[wallpaper],
    settings.wallpaperFit
  )

  const personalizationEntries: {
    page: SettingsPage
    icon: string
    labelKey: MessageKey
    descriptionKey: MessageKey
  }[] = [
    {
      page: "background",
      icon: "\uE91B",
      labelKey: "desktop.settings.background",
      descriptionKey: "desktop.settings.backgroundDesc",
    },
    {
      page: "colors",
      icon: "\uE790",
      labelKey: "desktop.settings.colors",
      descriptionKey: "desktop.settings.colorsDesc",
    },
    {
      page: "taskbar",
      icon: "\uE7F4",
      labelKey: "desktop.settings.taskbar",
      descriptionKey: "desktop.settings.taskbarDesc",
    },
  ]

  const categoryTitle =
    page === "time"
      ? t("desktop.settings.timeLanguage")
      : page === "system"
        ? t("desktop.settings.system")
        : t("desktop.settings.personalization")

  const subPageTitle =
    page === "background"
      ? t("desktop.settings.background")
      : page === "colors"
        ? t("desktop.settings.colors")
        : page === "taskbar"
          ? t("desktop.settings.taskbar")
          : null

  const sidebarItems: { page: SettingsPage; icon: string; labelKey: MessageKey }[] = [
    {
      page: "personalization",
      icon: "\uE771",
      labelKey: "desktop.settings.personalization",
    },
    {
      page: "time",
      icon: "\uE823",
      labelKey: "desktop.settings.timeLanguage",
    },
    {
      page: "system",
      icon: "\uE770",
      labelKey: "desktop.settings.system",
    },
  ]

  return (
    <div className="flex h-full min-h-0 bg-[#f3f3f3] text-neutral-900 dark:bg-[#202020] dark:text-neutral-100">
      <aside className="hidden w-60 shrink-0 flex-col p-3 md:flex">
        <div className="mb-2 flex items-center gap-3 px-2 py-2">
          <img
            src="/assets/desktop/settings.png"
            alt=""
            aria-hidden="true"
            className="size-7 select-none object-contain"
          />
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold">
              {serverName}
            </span>
            <span className="block truncate text-[10px] text-neutral-500 dark:text-neutral-400">
              {statusText}
            </span>
          </span>
        </div>

        <nav className="space-y-0.5">
          {sidebarItems.map((item) => {
            const active =
              item.page === "personalization"
                ? page === "personalization" ||
                  page === "background" ||
                  page === "colors" ||
                  page === "taskbar"
                : page === item.page
            return (
              <button
                key={item.page}
                type="button"
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-10 w-full items-center gap-3 rounded-[4px] px-3 text-left text-sm transition-colors duration-100",
                  active
                    ? "bg-black/[0.05] font-medium dark:bg-white/[0.07]"
                    : "text-neutral-700 hover:bg-black/[0.035] dark:text-neutral-300 dark:hover:bg-white/[0.05]"
                )}
                onClick={() => setPage(item.page)}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-[#0067c0] dark:bg-[#4cc2ff]" />
                )}
                <span className="desktop-segoe-icon shrink-0 text-[15px] leading-none opacity-85">
                  {item.icon}
                </span>
                <span className="truncate">{t(item.labelKey)}</span>
              </button>
            )
          })}
        </nav>
      </aside>

      <main className="desktop-fluent-scrollbar min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8">
          <h1 className="mb-5 flex h-9 min-w-0 items-center gap-2 text-[28px] font-semibold leading-9 tracking-tight">
            {subPageTitle ? (
              <>
                <button
                  type="button"
                  className="-ml-1 shrink-0 rounded px-1 leading-8 text-neutral-600 transition-colors duration-75 hover:bg-black/[0.05] hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-white/[0.07] dark:hover:text-white"
                  onClick={() => setPage("personalization")}
                >
                  {categoryTitle}
                </button>
                <span className="desktop-segoe-icon shrink-0 text-[10px] leading-none text-neutral-400">
                  {"\uE76C"}
                </span>
                <span className="min-w-0 truncate font-normal">
                  {subPageTitle}
                </span>
              </>
            ) : (
              <span className="truncate font-semibold">{categoryTitle}</span>
            )}
          </h1>

          {page === "personalization" && (
            <div className="space-y-1.5">
              {personalizationEntries.map((entry) => (
                <button
                  key={entry.page}
                  type="button"
                  className="flex min-h-16 w-full items-center gap-4 rounded-lg border border-black/[0.08] bg-white/55 px-4 py-3 text-left shadow-sm transition-colors hover:bg-black/[0.035] dark:border-white/[0.06] dark:bg-white/[0.05] dark:hover:bg-white/[0.065]"
                  onClick={() => setPage(entry.page)}
                >
                  <span className="desktop-segoe-icon shrink-0 text-[20px] leading-none text-neutral-700 dark:text-neutral-200">
                    {entry.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm">{t(entry.labelKey)}</span>
                    <span className="mt-0.5 block text-xs text-neutral-500 dark:text-neutral-400">
                      {t(entry.descriptionKey)}
                    </span>
                  </span>
                  <span className="desktop-segoe-icon shrink-0 text-[10px] leading-none text-neutral-400">
                    {"\uE76C"}
                  </span>
                </button>
              ))}
            </div>
          )}

          {page === "background" && (
            <>
              <div className="mb-4 w-full max-w-[29rem] overflow-hidden rounded-lg border-[5px] border-[#111] bg-[#111] shadow-lg shadow-black/20">
                <div
                  className="relative aspect-video overflow-hidden bg-neutral-800"
                  style={previewStyle}
                >
                  <div className="absolute left-[7%] top-[14%] h-[58%] w-[42%] overflow-hidden rounded border border-white/15 bg-[#202838]/90 shadow-xl backdrop-blur-sm">
                    <div className="flex h-5 items-center gap-1 border-b border-white/10 px-2">
                      <span className="size-1.5 rounded-full bg-white/35" />
                      <span className="h-1 w-10 rounded-full bg-white/15" />
                    </div>
                    <div className="space-y-1.5 p-2">
                      <span className="block h-1 w-4/5 rounded-full bg-white/25" />
                      <span className="block h-1 w-3/5 rounded-full bg-white/15" />
                      <span className="block h-1 w-2/3 rounded-full bg-white/15" />
                    </div>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 flex h-[10%] items-center justify-center bg-black/35 backdrop-blur-sm">
                    <span className="size-2.5 rounded-sm bg-white/80" />
                    <span className="ml-1 size-2.5 rounded-sm bg-white/45" />
                  </div>
                </div>
              </div>

              <section className="mb-4 overflow-hidden rounded-[4px] border border-black/[0.06] bg-white/65 shadow-sm dark:border-white/[0.06] dark:bg-white/[0.05]">
                <SettingsRow
                  icon={"\uE91B"}
                  label={t("desktop.settings.personalizeBackground")}
                  description={t("desktop.settings.personalizeBackgroundDesc")}
                >
                  <WinSelect<DesktopWallpaperPreference>
                    value={settings.wallpaper}
                    options={wallpaperPreferenceOptions}
                    onChange={(wallpaper) => update({ wallpaper })}
                    className="w-48"
                  />
                </SettingsRow>

                <div className="border-b border-black/[0.06] px-4 py-4 dark:border-white/[0.06]">
                  <h2 className="text-xs font-medium">
                    {t("desktop.settings.systemWallpapers")}
                  </h2>
                  <div className="mt-3 grid max-w-lg grid-cols-2 gap-3">
                    {(
                      [
                        ["light", "desktop.settings.wallpaperLight"],
                        ["dark", "desktop.settings.wallpaperDark"],
                      ] as ["light" | "dark", MessageKey][]
                    ).map(([id, labelKey]) => (
                      <button
                        key={id}
                        type="button"
                        className="group min-w-0 text-left"
                        aria-pressed={wallpaper === id}
                        onClick={() => update({ wallpaper: id })}
                      >
                        <span
                          className={cn(
                            "relative block aspect-video overflow-hidden rounded-md border-2 bg-neutral-800 transition-[border-color,box-shadow,transform] group-hover:scale-[1.015]",
                            wallpaper === id
                              ? "border-[#0067c0] shadow-[0_0_0_2px_rgba(0,103,192,0.22)] dark:border-[#4cc2ff]"
                              : "border-transparent shadow-sm"
                          )}
                        >
                          <img
                            src={DESKTOP_SYSTEM_WALLPAPER_URLS[id]}
                            alt=""
                            className="size-full object-cover"
                          />
                          {wallpaper === id && (
                            <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-[#0067c0] text-white shadow dark:bg-[#4cc2ff] dark:text-[#202020]">
                              <span className="desktop-segoe-icon text-[10px] leading-none">
                                {"\uE73E"}
                              </span>
                            </span>
                          )}
                        </span>
                        <span className="mt-1.5 block truncate text-xs text-neutral-600 dark:text-neutral-300">
                          {t(labelKey)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <SettingsRow
                  icon={"\uE9A6"}
                  label={t("desktop.settings.wallpaperFit")}
                  divider={false}
                >
                  <WinSelect<DesktopWallpaperFit>
                    value={settings.wallpaperFit}
                    options={wallpaperFitOptions}
                    onChange={(wallpaperFit) => update({ wallpaperFit })}
                    className="w-32"
                  />
                </SettingsRow>
              </section>
            </>
          )}

          {page === "colors" && (
            <section className="overflow-hidden rounded-[4px] border border-black/[0.06] bg-white/65 shadow-sm dark:border-white/[0.06] dark:bg-white/[0.05]">
              <SettingsRow
                icon={"\uE793"}
                label={t("desktop.settings.chooseMode")}
                description={t("desktop.settings.chooseModeDesc")}
                divider={false}
              >
                <WinSelect<"light" | "dark" | "system">
                  value={
                    theme === "light" || theme === "dark" ? theme : "system"
                  }
                  options={themeOptions}
                  onChange={setTheme}
                  className="w-40"
                />
              </SettingsRow>
            </section>
          )}

          {page === "taskbar" && (
            <>
              <section className="mb-4 overflow-hidden rounded-[4px] border border-black/[0.06] bg-white/65 shadow-sm dark:border-white/[0.06] dark:bg-white/[0.05]">
                <div className="border-b border-black/[0.08] px-4 py-3 dark:border-white/[0.08]">
                  <h2 className="text-sm font-medium">
                    {t("desktop.settings.taskbarItems")}
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                    {t("desktop.settings.taskbarItemsDesc")}
                  </p>
                </div>

                <SettingsRow
                  icon={"\uE823"}
                  label={t("desktop.settings.clock")}
                  description={t("desktop.settings.clockDesc")}
                >
                  <WinSwitch
                    checked={settings.showClock}
                    label={t("desktop.settings.clock")}
                    onChange={() => update({ showClock: !settings.showClock })}
                  />
                </SettingsRow>

                <SettingsRow
                  icon={"\uE916"}
                  label={t("desktop.settings.showSeconds")}
                  description={t("desktop.settings.showSecondsDesc")}
                  divider={false}
                >
                  <WinSwitch
                    checked={settings.showClockSeconds}
                    label={t("desktop.settings.showSeconds")}
                    onChange={() =>
                      update({ showClockSeconds: !settings.showClockSeconds })
                    }
                  />
                </SettingsRow>
              </section>

              <section className="overflow-hidden rounded-[4px] border border-black/[0.06] bg-white/65 shadow-sm dark:border-white/[0.06] dark:bg-white/[0.05]">
                <div className="border-b border-black/[0.08] px-4 py-3 dark:border-white/[0.08]">
                  <h2 className="text-sm font-medium">
                    {t("desktop.settings.behaviors")}
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                    {t("desktop.settings.behaviorsDesc")}
                  </p>
                </div>

                <SettingsRow
                  icon={"\uE8A9"}
                  label={t("desktop.settings.alignment")}
                  description={t("desktop.settings.alignmentDesc")}
                >
                  <WinSelect<DesktopTaskbarAlignment>
                    value={settings.taskbarAlignment}
                    options={alignmentOptions}
                    onChange={(taskbarAlignment) => update({ taskbarAlignment })}
                    className="w-32"
                  />
                </SettingsRow>

                <SettingsRow
                  icon={"\uE7C4"}
                  label={t("desktop.settings.combine")}
                  description={t("desktop.settings.combineDesc")}
                >
                  <WinSelect<DesktopTaskbarCombination>
                    value={settings.combineTaskbar}
                    options={combinationOptions}
                    onChange={(combineTaskbar) => update({ combineTaskbar })}
                    className="w-32"
                  />
                </SettingsRow>

                <SettingsRow
                  icon={"\uE7F4"}
                  label={t("desktop.settings.showDesktopButton")}
                  description={t("desktop.settings.showDesktopButtonDesc")}
                  divider={false}
                >
                  <WinSwitch
                    checked={settings.showDesktopButton}
                    label={t("desktop.settings.showDesktopButton")}
                    onChange={() =>
                      update({
                        showDesktopButton: !settings.showDesktopButton,
                      })
                    }
                  />
                </SettingsRow>
              </section>
            </>
          )}

          {page === "time" && (
            <section className="overflow-hidden rounded-[4px] border border-black/[0.06] bg-white/65 shadow-sm dark:border-white/[0.06] dark:bg-white/[0.05]">
              <SettingsRow
                icon={"\uE823"}
                label={t("desktop.settings.automaticTimeZone")}
                description={t("desktop.settings.automaticTimeZoneDesc")}
              >
                <WinSwitch
                  checked={settings.automaticTimeZone}
                  label={t("desktop.settings.automaticTimeZone")}
                  onChange={() =>
                    update({ automaticTimeZone: !settings.automaticTimeZone })
                  }
                />
              </SettingsRow>

              <SettingsRow
                icon={"\uE774"}
                label={t("desktop.settings.timeZone")}
                description={t("desktop.settings.timeZoneDesc")}
                divider={false}
              >
                <WinSelect<string>
                  value={settings.timeZone}
                  options={timeZoneOptions}
                  onChange={(timeZone) =>
                    update({ timeZone, automaticTimeZone: false })
                  }
                  className="w-52"
                />
              </SettingsRow>
            </section>
          )}

          {page === "system" && (
            <section className="overflow-hidden rounded-[4px] border border-black/[0.06] bg-white/65 shadow-sm dark:border-white/[0.06] dark:bg-white/[0.05]">
              <SettingsRow
                icon={"\uE770"}
                label={t("desktop.settings.deviceName")}
                description={t("desktop.settings.deviceNameDesc")}
                divider={false}
              >
                <span className="max-w-52 truncate text-xs text-neutral-500 dark:text-neutral-400">
                  {serverName}
                </span>
              </SettingsRow>
              <SettingsRow
                icon={"\uE9D9"}
                label={t("desktop.settings.status")}
                divider
              >
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  {statusText}
                </span>
              </SettingsRow>
              <SettingsRow icon={"\uE8C8"} label={t("desktop.settings.address")}>
                <button
                  type="button"
                  className="max-w-56 truncate rounded border border-black/10 bg-black/[0.035] px-2 py-1 font-mono text-[11px] transition-colors hover:bg-black/[0.06] dark:border-white/10 dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
                  onClick={onCopyAddress}
                >
                  {address || t("desktop.copyAddress")}
                </button>
              </SettingsRow>
              <SettingsRow
                icon={"\uE7F8"}
                label={t("desktop.settings.desktopShortcuts")}
                description={t("desktop.settings.desktopShortcutsDesc")}
                divider={false}
              >
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  Alt + Tab
                </span>
              </SettingsRow>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}
