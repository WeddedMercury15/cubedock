// 克制型动效工具集。
// 刻意避开「opacity + translateY 往上浮」这套组合——它是 AI 生成界面最典型的
// "motion slop"：零失败模式、全站雷同，看久了就有模板味。
// 改用 crossfade + 轻微缩放的「生长到位」表达内容出现，靠 expo-out 曲线建立质感。
//
// 纯 opacity 淡入的视觉信号偏弱（背景相近时几乎看不出），因此配合 0.97→1
// 的轻微缩放，让「内容落定」这件事被感知到。
//
// reduced-motion 约定：只去掉「位移/缩放」这类会让人不适的运动，
// **保留 opacity 淡入**（WCAG 允许，感知上也不该变成瞬切）。

/** expo-out：起步快、末端缓停，比默认 ease 更有意图感（Linear 系偏好）。 */
export const easeOutExpo = [0.16, 1, 0.3, 1] as const

/** 页面切换 / 面板内容出现：淡入 + 轻微缩放（0.97→1）。320ms 确保可感知。 */
export const fadeTransition = {
  duration: 0.32,
  ease: easeOutExpo,
} as const

/** 弹层出现：缩放略明显（0.96→1）+ 淡入，缩放有物理合理性（从中心展开）。 */
export const popTransition = {
  duration: 0.26,
  ease: easeOutExpo,
} as const

/** 侧边栏 active 块在菜单项间落位的缓动。移动类动画，reduce 时应禁用。 */
export const indicatorTransition = {
  type: "tween" as const,
  ease: easeOutExpo,
  duration: 0.24,
}

/**
 * 页面/面板进场的 motion 属性。
 * reduce=true 时退化为纯淡入（去掉缩放），但**不会**变成 0 时长瞬切。
 */
export function enterMotion(reduce: boolean, scale = 0.97) {
  return {
    initial: reduce ? { opacity: 0 } : { opacity: 0, scale },
    animate: { opacity: 1, scale: 1 },
    transition: fadeTransition,
  }
}
