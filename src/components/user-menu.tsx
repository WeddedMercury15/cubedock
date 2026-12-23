import * as React from "react"
import { useNavigate } from "@tanstack/react-router"
import {
  LanguagesIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MonitorIcon,
  MoonIcon,
  SunIcon,
  SunMoonIcon,
  UserIcon,
  PaletteIcon,
} from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useTheme } from "@/components/theme-provider"
import { useI18n, type Language } from "@/i18n"
import {
  ACCENT_KEYS,
  applyAccent,
  getStoredAccent,
  setAccent,
  type AccentKey,
} from "@/lib/accent-theme"
import { useAuthStore } from "@/stores/auth"

const languages: { value: Language; label: string }[] = [
  { value: "zh-CN", label: "简体中文" },
  { value: "en-US", label: "English" },
]

export function UserMenu() {
  const { language, setLanguage, t } = useI18n()
  const { theme, setTheme } = useTheme()
  const [accent, setAccentState] = React.useState<AccentKey>(getStoredAccent)
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const name = user?.username || "U"

  const themes = [
    { value: "light", label: t("common.themeLight"), icon: SunIcon },
    { value: "dark", label: t("common.themeDark"), icon: MoonIcon },
    { value: "system", label: t("common.themeSystem"), icon: MonitorIcon },
  ] as const

  const accents = [
    { value: "default", label: t("common.accentDefault"), color: "oklch(0.205 0 0)" },
    { value: "green", label: t("common.accentGreen"), color: "oklch(0.5 0.15 150)" },
    { value: "blue", label: t("common.accentBlue"), color: "oklch(0.55 0.2 255)" },
    { value: "violet", label: t("common.accentViolet"), color: "oklch(0.55 0.2 295)" },
    { value: "orange", label: t("common.accentOrange"), color: "oklch(0.5 0.16 45)" },
    { value: "rose", label: t("common.accentRose"), color: "oklch(0.5 0.18 15)" },
  ] satisfies { value: AccentKey; label: string; color: string }[]

  React.useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea === localStorage && event.key === "accent") {
        setAccentState(getStoredAccent())
        applyAccent(getStoredAccent())
      }
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" className="h-auto gap-2 px-1.5" />}
      >
        <Avatar className="size-7">
          <AvatarImage src={user?.avatarUrl} alt="" />
          <AvatarFallback>{name.slice(0, 1).toUpperCase()}</AvatarFallback>
        </Avatar>
        <span className="hidden max-w-28 truncate text-sm sm:inline">
          {name}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{user?.username}</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => void navigate({ to: "/account" })}>
            <UserIcon />
            {t("common.account")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void navigate({ to: "/servers" })}>
            <LayoutDashboardIcon />
            {t("common.servers")}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <LanguagesIcon />
              {t("common.language")}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup
                value={language}
                onValueChange={(value) => setLanguage(value as Language)}
              >
                {languages.map((option) => (
                  <DropdownMenuRadioItem
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <SunMoonIcon />
              {t("common.theme")}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup
                value={theme}
                onValueChange={(value) =>
                  setTheme(value as (typeof themes)[number]["value"])
                }
              >
                {themes.map((option) => (
                  <DropdownMenuRadioItem
                    key={option.value}
                    value={option.value}
                  >
                    <option.icon />
                    {option.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <PaletteIcon />
              {t("common.accent")}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup
                value={accent}
                onValueChange={(value) => {
                  if (!ACCENT_KEYS.includes(value as AccentKey)) return
                  const next = value as AccentKey
                  setAccentState(next)
                  setAccent(next)
                }}
              >
                {accents.map((option) => (
                  <DropdownMenuRadioItem
                    key={option.value}
                    value={option.value}
                  >
                    <span
                      className="size-3 shrink-0 rounded-full border border-black/10"
                      style={{ backgroundColor: option.color }}
                    />
                    {option.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={async () => {
            await logout()
            await navigate({ to: "/" })
          }}
        >
          <LogOutIcon />
          {t("common.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
