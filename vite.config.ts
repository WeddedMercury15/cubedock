import { resolve } from "node:path"
import type { IncomingMessage } from "node:http"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type ProxyOptions } from "vite"

function bypassHtml(req: IncomingMessage) {
  const accept = req.headers.accept
  if (typeof accept === "string" && accept.includes("text/html")) {
    return "/index.html"
  }
}

const consoleProxy: ProxyOptions = {
  target: "https://cubedock.cn",
  changeOrigin: true,
  ws: true,
  configure: (proxy) => {
    proxy.on("proxyReqWs", (proxyReq) => {
      proxyReq.setHeader("origin", "https://cubedock.cn")
    })
  },
  bypass: bypassHtml,
}

const proxy: Record<string, ProxyOptions> = {
  "/api": { target: "https://cubedock.cn", changeOrigin: true },
  "/games": {
    target: "https://cubedock.cn",
    changeOrigin: true,
    bypass: bypassHtml,
  },
  "/uploads": { target: "https://cubedock.cn", changeOrigin: true },
  "/server": consoleProxy,
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
  server: { proxy },
  preview: { proxy },
})
