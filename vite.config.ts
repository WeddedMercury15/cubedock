import { resolve } from "node:path"
import type { IncomingMessage } from "node:http"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const proxy = {
  "/api": { target: "https://cubedock.cn", changeOrigin: true },
  "/games": {
    target: "https://cubedock.cn",
    changeOrigin: true,
    bypass: (req: IncomingMessage) => {
      const accept = req.headers.accept
      if (typeof accept === "string" && accept.includes("text/html")) {
        return "/index.html"
      }
    },
  },
  "/uploads": { target: "https://cubedock.cn", changeOrigin: true },
  "/ws-proxy": {
    target: "https://console.cubedock.cn",
    changeOrigin: true,
    ws: true,
    headers: { Origin: "https://cubedock.cn" },
    rewrite: (path: string) => path.replace(/^\/ws-proxy/, ""),
  },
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
