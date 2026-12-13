import { useEffect, useRef, useState } from "react"

import { useI18n } from "@/i18n"

import type { DesktopApp } from "./desktop-apps"

type DesktopRunProps = {
  apps: DesktopApp[]
  onLaunch: (appId: string) => void
  onClose: () => void
}

export function DesktopRun({ apps, onLaunch, onClose }: DesktopRunProps) {
  const { t } = useI18n()
  const [value, setValue] = useState("")
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true })
  }, [])

  const submit = () => {
    const command = value.trim()
    if (!command) {
      return
    }
    const normalized = command.toLocaleLowerCase()
    const match = apps.find(
      (app) =>
        app.id === normalized ||
        app.path === normalized ||
        t(app.labelKey).toLocaleLowerCase() === normalized
    )
    if (match) {
      onLaunch(match.id)
      onClose()
      return
    }
    setError(t("desktop.run.notFound", { name: command }))
  }

  return (
    <div className="flex h-full flex-col bg-[#f0f0f0] px-4 pb-4 pt-3 text-[12px] text-neutral-900">
      <div className="flex items-start gap-3">
        <img
          src="/assets/desktop/run.png"
          alt=""
          aria-hidden="true"
          className="mt-0.5 size-9 shrink-0 select-none object-contain"
        />
        <p className="min-w-0 flex-1 leading-5 text-neutral-700">
          {t("desktop.run.description")}
        </p>
      </div>

      <div className="mt-3 flex flex-col gap-1">
        <label htmlFor="desktop-run-input" className="text-neutral-800">
          {t("desktop.run.open")}
        </label>
        <input
          id="desktop-run-input"
          ref={inputRef}
          value={value}
          spellCheck={false}
          autoComplete="off"
          className="h-6 w-full border border-neutral-500/70 bg-white px-2 text-[12px] text-neutral-900 outline-none focus:border-[#0067c0]"
          onChange={(event) => {
            setValue(event.target.value)
            setError(null)
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              submit()
            } else if (event.key === "Escape") {
              onClose()
            }
          }}
        />
        {error && <p className="text-[11px] leading-4 text-[#c42b1c]">{error}</p>}
      </div>

      <div className="mt-auto flex justify-end gap-2 pt-3">
        <button
          type="button"
          className="h-7 min-w-[75px] border border-neutral-500/60 bg-[#fbfbfb] px-3 text-[12px] shadow-sm transition-colors hover:bg-[#f0f0f0] active:bg-[#e5e5e5]"
          onClick={submit}
        >
          {t("common.confirm")}
        </button>
        <button
          type="button"
          className="h-7 min-w-[75px] border border-neutral-500/60 bg-[#fbfbfb] px-3 text-[12px] shadow-sm transition-colors hover:bg-[#f0f0f0] active:bg-[#e5e5e5]"
          onClick={onClose}
        >
          {t("common.cancel")}
        </button>
      </div>
    </div>
  )
}
