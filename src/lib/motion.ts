/** Expo-out: fast start, soft landing. */
export const easeOutExpo = [0.16, 1, 0.3, 1] as const

/** Page/panel enter: 200ms fade + 0.98 scale. */
export const fadeTransition = {
  duration: 0.2,
  ease: easeOutExpo,
} as const

/** Sidebar active indicator; disable under reduced motion. */
export const indicatorTransition = {
  type: "tween" as const,
  ease: easeOutExpo,
  duration: 0.22,
}

/**
 * Enter animation for pages and panels.
 * Falls back to fade-only when reduce is true.
 */
export function enterMotion(reduce: boolean, scale = 0.98) {
  return {
    initial: reduce ? { opacity: 0 } : { opacity: 0, scale },
    animate: { opacity: 1, scale: 1 },
    transition: fadeTransition,
  }
}
