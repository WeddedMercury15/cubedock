import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const target = "https://cubedock.cn"
const backend = { target, changeOrigin: true }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "^/(api|uploads|games)(/|$)": backend,
      "^/server(/|$)": { ...backend, ws: true, rewriteWsOrigin: true },
    },
  },
})
