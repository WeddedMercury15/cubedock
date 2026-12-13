import { useEffect, useState } from "react"

import { useTheme } from "@/components/theme-provider"

export function useResolvedTheme() {
  const { theme, setTheme } = useTheme()
  const [systemDark, setSystemDark] = useState(() =>
    typeof window === "undefined"
      ? true
      : window.matchMedia("(prefers-color-scheme: dark)").matches
  )

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const handle = () => setSystemDark(media.matches)
    handle()
    media.addEventListener("change", handle)
    return () => media.removeEventListener("change", handle)
  }, [])

  const isDark = theme === "dark" || (theme === "system" && systemDark)

  return {
    isDark,
    setDark: (dark: boolean) => setTheme(dark ? "dark" : "light"),
    setTheme,
  }
}
