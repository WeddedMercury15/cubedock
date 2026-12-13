import type { CSSProperties } from "react"

import type {
  DesktopWallpaperFit,
  DesktopWallpaperPreference,
} from "./desktop-types"

export type DesktopSystemWallpaper = Exclude<
  DesktopWallpaperPreference,
  "system"
>

export const DESKTOP_SYSTEM_WALLPAPER_URLS: Record<
  DesktopSystemWallpaper,
  string
> = {
  light: "/assets/desktop/wallpapers/system-light.png",
  dark: "/assets/desktop/wallpapers/system-dark.png",
}

export function resolveDesktopSystemWallpaper(
  preference: DesktopWallpaperPreference,
  isDark: boolean
): DesktopSystemWallpaper {
  if (preference === "light" || preference === "dark") {
    return preference
  }
  return isDark ? "dark" : "light"
}

export function createDesktopWallpaperStyle(
  url: string,
  fit: DesktopWallpaperFit
): CSSProperties {
  const style: CSSProperties = {
    backgroundImage: `url(${JSON.stringify(url)})`,
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    backgroundSize: "cover",
  }

  if (fit === "fit") {
    style.backgroundSize = "contain"
  } else if (fit === "stretch") {
    style.backgroundSize = "100% 100%"
  } else if (fit === "tile") {
    style.backgroundPosition = "left top"
    style.backgroundRepeat = "repeat"
    style.backgroundSize = "auto"
  } else if (fit === "center") {
    style.backgroundSize = "auto"
  }

  return style
}
