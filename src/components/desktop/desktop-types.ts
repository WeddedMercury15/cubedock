export type DesktopBounds = {
  x: number
  y: number
  width: number
  height: number
}

export type DesktopWindowMode = "normal" | "maximized" | "minimized"

export type DesktopSnapZone =
  | "left"
  | "right"
  | "left-wide"
  | "right-wide"
  | "tl"
  | "tr"
  | "bl"
  | "br"

export type DesktopWindowState = {
  id: string
  appId: string
  bounds: DesktopBounds
  mode: DesktopWindowMode
  restoreMode: "normal" | "maximized"
  snap: DesktopSnapZone | null
  z: number
}

export type DesktopIconSize = "small" | "medium" | "large"

export type DesktopWallpaperFit = "fill" | "fit" | "stretch" | "tile" | "center"

export type DesktopWallpaperPreference = "system" | "light" | "dark"

export type DesktopTaskbarAlignment = "center" | "left"

export type DesktopTaskbarCombination = "always" | "when-full" | "never"

export type DesktopPoint = { x: number; y: number }

export type DesktopIconPosition = { column: number; row: number }
