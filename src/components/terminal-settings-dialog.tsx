import { useState } from "react"
import { CheckIcon, PipetteIcon } from "lucide-react"

import { cn } from "cn"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { useI18n } from "@/i18n"
import {
  DEFAULT_TERMINAL_SETTINGS,
  MAX_FONT_SIZE,
  MAX_TERMINAL_HEIGHT,
  MIN_FONT_SIZE,
  MIN_TERMINAL_HEIGHT,
  PRESET_COLORS,
  THEME_PRESETS,
  resolveTerminalTheme,
  type TerminalSettings,
  type TerminalThemeMode,
  type ThemePreset,
} from "@/lib/terminal/settings"

type VariantFilter = "system" | "dark" | "light"

type TerminalSettingsDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  settings: TerminalSettings
  systemDark: boolean
  onSave: (next: TerminalSettings) => void
}

function sliderValue(value: number | readonly number[]) {
  return typeof value === "number" ? value : Number(value[0])
}

function isLightPreset(background: string, textColor: string) {
  return THEME_PRESETS.some(
    (preset) =>
      preset.variant === "light" &&
      preset.background === background &&
      preset.textColor === textColor
  )
}

export function TerminalSettingsDialog({
  open,
  onOpenChange,
  settings,
  systemDark,
  onSave,
}: TerminalSettingsDialogProps) {
  const { t } = useI18n()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{t("server.console.settings")}</DialogTitle>
          <DialogDescription>
            {t("server.console.settingsDescription")}
          </DialogDescription>
        </DialogHeader>
        <SettingsForm
          settings={settings}
          systemDark={systemDark}
          onSave={onSave}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

function SettingsForm({
  settings,
  systemDark,
  onSave,
  onCancel,
}: {
  settings: TerminalSettings
  systemDark: boolean
  onSave: (next: TerminalSettings) => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  const [local, setLocal] = useState<TerminalSettings>(() => ({ ...settings }))
  const [variantFilter, setVariantFilter] = useState<VariantFilter>(() => {
    if (settings.themeMode === "system") {
      return "system"
    }
    return isLightPreset(settings.background, settings.textColor)
      ? "light"
      : "dark"
  })

  const previewStyles = resolveTerminalTheme(
    local.themeMode,
    local.background,
    local.textColor,
    systemDark
  )
  const isSystemMode = local.themeMode === "system"

  function update(patch: Partial<TerminalSettings>) {
    setLocal((current) => ({ ...current, ...patch }))
  }

  function applyPreset(preset: ThemePreset) {
    setLocal((current) => ({
      ...current,
      themeMode: "manual",
      background: preset.background,
      textColor: preset.textColor,
    }))
  }

  function handleVariantChange(value: VariantFilter) {
    setVariantFilter(value)
    if (value === "system") {
      update({ themeMode: "system" satisfies TerminalThemeMode })
      return
    }
    setLocal((current) => {
      const presets = THEME_PRESETS.filter((preset) => preset.variant === value)
      const matches = presets.some(
        (preset) =>
          preset.background === current.background &&
          preset.textColor === current.textColor
      )
      if (matches) {
        return { ...current, themeMode: "manual" }
      }
      const first = presets[0]
      return {
        ...current,
        themeMode: "manual",
        background: first?.background ?? current.background,
        textColor: first?.textColor ?? current.textColor,
      }
    })
  }

  const variantItems = {
    system: t("server.console.themeSystem"),
    dark: t("server.console.themeDarkThemes"),
    light: t("server.console.themeLightThemes"),
  }
  const visiblePresets = THEME_PRESETS.filter(
    (preset) => preset.variant === (variantFilter === "light" ? "light" : "dark")
  )
  const systemOverlay = (
    <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-background/60 p-6 text-center backdrop-blur-[2px]">
      <div className="flex flex-col items-center gap-2">
        <span className="text-muted-foreground">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            className="size-7"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="12" rx="2" />
            <path d="M8 20h8M12 16v4" />
          </svg>
        </span>
        <p className="text-sm font-medium text-muted-foreground">
          {t("server.console.systemThemeHint")}
        </p>
      </div>
    </div>
  )

  return (
    <>
      <div className="flex flex-col gap-6 md:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">
                {t("server.console.fontSize")}
              </label>
              <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                {local.fontSize}px
              </span>
            </div>
            <Slider
              min={MIN_FONT_SIZE}
              max={MAX_FONT_SIZE}
              step={1}
              value={[local.fontSize]}
              onValueChange={(value) => update({ fontSize: sliderValue(value) })}
            />
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">
                {t("server.console.terminalHeight")}
              </label>
              <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                {local.height}px
              </span>
            </div>
            <Slider
              min={MIN_TERMINAL_HEIGHT}
              max={MAX_TERMINAL_HEIGHT}
              step={10}
              value={[local.height]}
              onValueChange={(value) => update({ height: sliderValue(value) })}
            />
          </div>

          <div className="flex flex-col gap-4 rounded-xl border bg-muted/30 p-4">
            <h3 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
              {t("server.console.displaySettings")}
            </h3>
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium">
                {t("server.console.wordWrap")}
              </span>
              <Switch
                checked={local.wordWrap}
                onCheckedChange={(checked) => update({ wordWrap: checked })}
                aria-label={t("server.console.wordWrap")}
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium">
                {t("server.console.autoScroll")}
              </span>
              <Switch
                checked={local.autoScroll}
                onCheckedChange={(checked) => update({ autoScroll: checked })}
                aria-label={t("server.console.autoScroll")}
              />
            </div>
          </div>

          <Tabs defaultValue="preset" className="gap-3">
            <TabsList className="w-full">
              <TabsTrigger value="preset" className="flex-1">
                {t("server.console.themePreset")}
              </TabsTrigger>
              <TabsTrigger value="custom" className="flex-1">
                {t("server.console.themeCustom")}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="preset">
              <div className="flex flex-col gap-4">
                <Select
                items={variantItems}
                value={variantFilter}
                onValueChange={(value) =>
                  handleVariantChange((value ?? "system") as VariantFilter)
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="system">
                      {variantItems.system}
                    </SelectItem>
                    <SelectItem value="dark">{variantItems.dark}</SelectItem>
                    <SelectItem value="light">
                      {variantItems.light}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
                <div className="relative min-h-48">
                <div
                  className={cn(
                    "grid grid-cols-2 gap-2 lg:grid-cols-3",
                    isSystemMode &&
                      "pointer-events-none cursor-not-allowed opacity-40 grayscale"
                  )}
                >
                  {visiblePresets.map((preset) => {
                    const selected =
                      !isSystemMode &&
                      local.background === preset.background &&
                      local.textColor === preset.textColor
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={cn(
                          "group flex cursor-pointer flex-col items-start rounded-xl border-2 bg-muted/30 p-2 text-left transition-all hover:border-primary/50",
                          selected
                            ? "border-primary bg-primary/5"
                            : "border-transparent"
                        )}
                      >
                        <span className="mb-2 max-w-full truncate text-xs font-semibold">
                          {preset.name}
                        </span>
                        <span
                          className="relative block h-12 w-full overflow-hidden rounded-lg border border-black/5 shadow-sm"
                          style={{ backgroundColor: preset.background }}
                        >
                          <span className="flex h-2.5 items-center gap-1 bg-black/15 px-1.5">
                            <span className="size-1 rounded-full bg-red-400/70" />
                            <span className="size-1 rounded-full bg-yellow-400/70" />
                            <span className="size-1 rounded-full bg-green-400/70" />
                          </span>
                          <span className="flex flex-col gap-1 p-1.5">
                            <span
                              className="h-1 w-3/4 rounded-full"
                              style={{
                                backgroundColor: preset.textColor,
                                opacity: 0.55,
                              }}
                            />
                            <span
                              className="h-1 w-1/2 rounded-full"
                              style={{
                                backgroundColor: preset.textColor,
                                opacity: 0.3,
                              }}
                            />
                          </span>
                          {selected && (
                            <span className="absolute right-1 bottom-1 flex size-4 items-center justify-center rounded-full bg-primary shadow-sm">
                              <CheckIcon className="size-2.5 text-primary-foreground" />
                            </span>
                          )}
                        </span>
                      </button>
                    )
                  })}
                </div>
                  {isSystemMode && systemOverlay}
                </div>
              </div>
            </TabsContent>
            <TabsContent value="custom" className="relative">
              <div
                className={cn(
                  "flex flex-col gap-5",
                  isSystemMode &&
                    "pointer-events-none cursor-not-allowed opacity-40 grayscale"
                )}
              >
                <ColorField
                  label={t("server.console.background")}
                  value={local.background}
                  onChange={(background) => update({ background, themeMode: "manual" })}
                />
                <ColorField
                  label={t("server.console.textColor")}
                  value={local.textColor}
                  onChange={(textColor) => update({ textColor, themeMode: "manual" })}
                />
              </div>
              {isSystemMode && systemOverlay}
            </TabsContent>
          </Tabs>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-3 md:w-[28rem]">
          <label className="text-sm font-medium">
            {t("server.console.preview")}
          </label>
          <div
            className="h-72 overflow-hidden rounded-xl border p-4 font-mono shadow-inner transition-colors"
            style={{
              backgroundColor: previewStyles.background,
              color: previewStyles.textColor,
              borderColor: previewStyles.borderColor,
              fontSize: local.fontSize,
              lineHeight: 1.4,
            }}
          >
            <div className="mb-2 flex items-center gap-1.5 opacity-50">
              <span className="size-2.5 rounded-full bg-red-400" />
              <span className="size-2.5 rounded-full bg-yellow-400" />
              <span className="size-2.5 rounded-full bg-green-400" />
            </div>
            <p>
              <span
                style={{
                  color: previewStyles.isDark ? "#4ade80" : "#16a34a",
                }}
              >
                cubedock
              </span>
              :
              <span
                style={{
                  color: previewStyles.isDark ? "#60a5fa" : "#2563eb",
                }}
              >
                ~
              </span>
              $ ls -l
            </p>
            <p>total 0</p>
            <p>
              drwxr-xr-x 2 user user 0 Feb 21 19:24{" "}
              <span
                style={{
                  color: previewStyles.isDark ? "#60a5fa" : "#2563eb",
                }}
              >
                Desktop
              </span>
            </p>
            <p>
              drwxr-xr-x 2 user user 0 Feb 21 19:24{" "}
              <span
                style={{
                  color: previewStyles.isDark ? "#60a5fa" : "#2563eb",
                }}
              >
                Downloads
              </span>
            </p>
            <p>
              <span
                style={{
                  color: previewStyles.isDark ? "#4ade80" : "#16a34a",
                }}
              >
                cubedock
              </span>
              :
              <span
                style={{
                  color: previewStyles.isDark ? "#60a5fa" : "#2563eb",
                }}
              >
                ~
              </span>
              $ <span className="animate-pulse">_</span>
            </p>
          </div>
        </div>
      </div>

      <DialogFooter className="flex-row items-center justify-between gap-2 sm:justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setLocal({ ...DEFAULT_TERMINAL_SETTINGS })
            setVariantFilter("system")
          }}
        >
          {t("server.console.reset")}
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onCancel}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" onClick={() => onSave(local)}>
            {t("common.save")}
          </Button>
        </div>
      </DialogFooter>
    </>
  )
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const isPreset = PRESET_COLORS.includes(value.toLowerCase())

  return (
    <div className="flex flex-col gap-2.5">
      <label className="text-sm font-medium">{label}</label>
      <div className="flex flex-wrap gap-2">
        <label className="relative flex size-8 cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 border-border transition-colors hover:border-primary">
          <input
            type="color"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="absolute inset-0 scale-150 cursor-pointer opacity-0"
            aria-label={label}
          />
          <PipetteIcon className="size-4 text-muted-foreground" />
        </label>
        {PRESET_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => onChange(color)}
            aria-label={color}
            className={cn(
              "size-8 cursor-pointer rounded-lg border-2 transition-all",
              isPreset && value.toLowerCase() === color
                ? "scale-110 border-primary"
                : "border-border"
            )}
            style={{ backgroundColor: color }}
          />
        ))}
      </div>
    </div>
  )
}
