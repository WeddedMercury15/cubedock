import { StrictMode, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { motion } from "motion/react"
import {
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
  useRouterState,
} from "@tanstack/react-router"

import { enterMotion } from "@/lib/motion"
import "./index.css"

function RootLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  return (
    <div id="wrap">
      <motion.div key={pathname} {...enterMotion(false)}>
        <Outlet />
      </motion.div>
      <Probe />
    </div>
  )
}

function Page({ label }: { label: string }) {
  return <div className="h-16 rounded bg-primary p-2">{label}</div>
}

const rootRoute = createRootRoute({ component: RootLayout })
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: () => <Page label="home" />,
})
const aboutRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/about",
  component: () => <Page label="about" />,
})
const router = createRouter({
  routeTree: rootRoute.addChildren([indexRoute, aboutRoute]),
  defaultPreload: "intent",
})

function Probe() {
  useEffect(() => {
    let frames = 0
    let minOpacity = 1
    let sawPartial = false
    let raf = 0
    const loop = () => {
      frames++
      const wrap = document.getElementById("wrap")
      const md = wrap?.firstElementChild as HTMLElement | null
      if (md) {
        const o = parseFloat(md.style.opacity || "1")
        if (o < minOpacity) minOpacity = o
        if (o > 0 && o < 1) sawPartial = true
      }
      let out = document.getElementById("probe-result")
      if (!out) {
        out = document.createElement("div")
        out.id = "probe-result"
        document.body.appendChild(out)
      }
      out.textContent = JSON.stringify({ frames, sawPartial, minOpacity })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
  return null
}

function Driver() {
  useEffect(() => {
    let i = 0
    const id = window.setInterval(() => {
      i = (i + 1) % 2
      void router.navigate({ to: i === 0 ? "/" : "/about" })
    }, 900)
    return () => window.clearInterval(id)
  }, [])
  return <RouterProvider router={router} />
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Driver />
  </StrictMode>
)
