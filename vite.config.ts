import { appendFileSync } from "node:fs"
import { resolve } from "node:path"
import type { IncomingMessage } from "node:http"
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type ProxyOptions } from "vite"

function bypassHtml(req: IncomingMessage) {
  const accept = req.headers.accept
  if (typeof accept === "string" && accept.includes("text/html")) {
    return "/index.html"
  }
}

function debugLog(entry: Record<string, unknown>) {
  try {
    appendFileSync(
      "D:/tmp/cubedock-agent-debug.jsonl",
      JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n"
    )
  } catch {
    // ignore diagnostics failures
  }
}

type LooseProxy = {
  on: (event: string, listener: (...args: any[]) => void) => void
}

function decodeBody(chunks: Buffer[], encoding?: string) {
  const buffer = Buffer.concat(chunks)
  try {
    if (encoding?.includes("gzip")) {
      return gunzipSync(buffer).toString("utf8")
    }
    if (encoding?.includes("br")) {
      return brotliDecompressSync(buffer).toString("utf8")
    }
    if (encoding?.includes("deflate")) {
      return inflateSync(buffer).toString("utf8")
    }
  } catch {
    // fall through to raw body
  }
  return buffer.toString("utf8")
}

function logResponse(
  proxy: LooseProxy,
  matcher: (url: string) => boolean,
  handler: (body: string, response: any, url: string) => void
) {
  proxy.on("proxyRes", (response, request) => {
    const url = String(request.url ?? "")
    if (!matcher(url)) {
      return
    }
    const chunks: Buffer[] = []
    response.on("data", (chunk: Buffer) => {
      chunks.push(chunk)
    })
    response.on("end", () => {
      try {
        handler(
          decodeBody(chunks, response.headers["content-encoding"]),
          response,
          url
        )
      } catch {
        // ignore diagnostics failures
      }
    })
  })
}

const consoleProxy: ProxyOptions = {
  target: "https://cubedock.cn",
  changeOrigin: true,
  ws: true,
  configure: (proxy) => {
    const loose = proxy as unknown as LooseProxy
    proxy.on("proxyReqWs", (proxyReq) => {
      proxyReq.setHeader("origin", "https://cubedock.cn")
    })
    loose.on("proxyReq", (_proxyReq, req) => {
      if (String(req.url ?? "").includes("/files/list")) {
        debugLog({
          kind: "files-request",
          url: req.url,
          hasAuth: Boolean(req.headers.authorization),
          origin: req.headers.origin,
          referer: req.headers.referer,
        })
      }
    })
    logResponse(
      loose,
      (url) => url.includes("/files/list"),
      (body, response, url) => {
        let keys: string[] = []
        let count: unknown = undefined
        try {
          const parsed = JSON.parse(body)
          if (Array.isArray(parsed)) {
            keys = ["<array>"]
            count = parsed.length
          } else if (parsed && typeof parsed === "object") {
            keys = Object.keys(parsed)
            const candidate =
              (parsed as Record<string, unknown>).files ??
              (parsed as Record<string, unknown>).results ??
              (parsed as Record<string, unknown>).entries
            count = Array.isArray(candidate) ? candidate.length : undefined
          }
        } catch {
          keys = ["<not-json>"]
        }
        debugLog({
          kind: "files-response",
          url,
          status: response.statusCode,
          type: response.headers["content-type"],
          keys,
          count,
          sample: body.slice(0, 120),
        })
      }
    )
  },
  bypass: bypassHtml,
}

const proxy: Record<string, ProxyOptions> = {
  "/api": {
    target: "https://cubedock.cn",
    changeOrigin: true,
    configure: (proxy) => {
      logResponse(
        proxy as unknown as LooseProxy,
        (url) => url.includes("/console-token/"),
        (body, response, url) => {
          let keys: string[] = []
          let meta: Record<string, unknown> = {}
          try {
            const parsed = JSON.parse(body) as Record<string, unknown>
            keys = Object.keys(parsed)
            for (const key of [
              "url",
              "agentBaseUrl",
              "wsUrl",
              "consoleWsUrl",
              "statsWsUrl",
              "vncWsUrl",
              "expiresAt",
              "permissions",
            ]) {
              if (key in parsed) {
                meta[key] =
                  key === "permissions"
                    ? Array.isArray(parsed[key])
                      ? (parsed[key] as unknown[]).length
                      : typeof parsed[key]
                    : parsed[key]
              }
            }
            meta.tokenLength =
              typeof parsed.token === "string" ? parsed.token.length : 0
          } catch {
            keys = ["<not-json>"]
          }
          debugLog({
            kind: "console-token",
            url,
            status: response.statusCode,
            type: response.headers["content-type"],
            keys,
            meta,
          })
        }
      )
    },
  },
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
