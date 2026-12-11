// 克制型动效工具集。
// 参数取自业界共识（Motion Ratios / View Transitions 指南 / Linear 系实践）：
// - 纯 opacity 淡入 ≤200ms，过长会"读起来像坏了"
// - 页面切换总时长 200–350ms，尽量 <300ms，避免导航延迟感
// - 进场缩放 0.98→1，subtle 才有质感；明显缩放显得廉价
// - 进场缓动 cubic-bezier(0.16, 1, 0.3, 1) expo-out：起步快、末端缓停
//
// 刻意避开「opacity + translateY 往上浮」——它是 AI 生成界面的 motion slop。
//
// reduced-motion：只去掉缩放，保留 opacity 淡入（WCAG 允许，也不该变成瞬切）。

/** expo-out：起步快、末端缓停，进场首选曲线。 */
export const easeOutExpo = [0.16, 1, 0.3, 1] as const

/** 页面 / 面板进场：0.2s + 0.98 缩放。 */
export const fadeTransition = {
  duration: 0.2,
  ease: easeOutExpo,
} as const

/** 侧边栏 active 块在菜单项间落位的缓动。移动类动画，reduce 时应禁用。 */
export const indicatorTransition = {
  type: "tween" as const,
  ease: easeOutExpo,
  duration: 0.22,
}

/**
 * 页面 / 面板进场的 motion 属性。
 * reduce=true 时退化为纯淡入（去掉缩放），但**不**变成 0 时长瞬切。
 */
export function enterMotion(reduce: boolean, scale = 0.98) {
  return {
    initial: reduce ? { opacity: 0 } : { opacity: 0, scale },
    animate: { opacity: 1, scale: 1 },
    transition: fadeTransition,
  }
}
