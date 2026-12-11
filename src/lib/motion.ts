// 共享的弹簧过渡配置，保持全站动画手感一致。
// bounce 控制在 0.1 以下，避免界面元素弹跳过度显得不稳。

export const springSnappy = {
  type: "spring" as const,
  stiffness: 400,
  damping: 30,
  mass: 0.8,
}

export const springGentle = {
  type: "spring" as const,
  stiffness: 260,
  damping: 26,
}

export const fadeSlideUp = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
}
