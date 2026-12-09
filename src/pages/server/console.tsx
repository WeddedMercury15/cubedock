import { useEffect, useRef, useState } from "react"
import { useParams } from "@tanstack/react-router"
import { FitAddon } from "@xterm/addon-fit"
import { Terminal } from "@xterm/xterm"
import { RotateCwIcon } from "lucide-react"

import { useTheme } from "@/components/theme-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import { cn } from "@/lib/utils"

import "@xterm/xterm/css/xterm.css"

type ConnectionState = "connecting" | "connected" | "disconnected" | "error"

function socketUrl(uuid: string, token: string, consoleWsUrl?: string) {
  if (window.location.origin === "https://cubedock.cn") {
    return `wss://console.cubedock.cn/server/${uuid}/api/console/ws`
  }

  const url = new URL(
    consoleWsUrl || `/server/${uuid}/api/console/ws`,
    window.location.origin
  )
  url.protocol = window.location.protocol === "https:" ? "wss:" : "ws:"
  url.searchParams.set("token", token)
  return url.toString()
}

function openSocket(uuid: string, token: string, consoleWsUrl?: string) {
  return new WebSocket(socketUrl(uuid, token, consoleWsUrl), [
    "np.console",
    `np.jwt.${token}`,
  ])
}

function lineText(value: unknown) {
  if (typeof value === "string") {
    return value
  }
  if (value && typeof value === "object" && "line" in value) {
    return String((value as { line: unknown }).line)
  }
  return JSON.stringify(value)
}

const ESCAPE_SEQUENCE =
  /^\x1b(?:\[[0-9;?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-_])/

function createConsoleInput() {
  let buffer = ""

  return (data: string) => {
    let writes = ""
    let submit: string | null = null

    for (let index = 0; index < data.length; ) {
      if (data[index] === "\x1b") {
        const match = ESCAPE_SEQUENCE.exec(data.slice(index))
        index += match ? match[0].length : 1
        continue
      }

      const char = data[index]
      index += 1

      if (char === "\r" || char === "\n") {
        submit = buffer
        buffer = ""
        writes += "\r\n"
        continue
      }

      if (char === "\x7f" || char === "\b") {
        if (buffer.length > 0) {
          buffer = buffer.slice(0, -1)
          writes += "\b \b"
        }
        continue
      }

      if (char === "\x03") {
        if (buffer.length > 0) {
          writes += "\b \b".repeat(buffer.length)
          buffer = ""
        }
        continue
      }

      if (char === "\t" || char >= " ") {
        buffer += char
        writes += char
      }
    }

    return { writes, submit }
  }
}

export function ServerConsolePage() {
  const { t } = useI18n()
  const { theme } = useTheme()
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const containerRef = useRef<HTMLDivElement>(null)
  const [connection, setConnection] = useState<ConnectionState>("connecting")
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!uuid || !containerRef.current) {
      return
    }

    const term = new Terminal({
      convertEol: true,
      cursorBlink: true,
      fontSize: 13,
      fontFamily:
        "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
      theme: isDark
        ? { background: "#0a0a0a", foreground: "#e4e4e7" }
        : { background: "#ffffff", foreground: "#18181b" },
    })
    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(containerRef.current)
    fitAddon.fit()

    let socket: WebSocket | null = null
    let disposed = false
    let resizeTimer = 0

    setConnection("connecting")
    term.writeln(`\x1b[2m${t("server.console.connecting")}\x1b[0m`)

    void serversApi
      .consoleToken(uuid)
      .then((data) => {
        if (disposed) {
          return
        }

        socket = openSocket(uuid, data.token, data.consoleWsUrl)

        socket.onopen = () => {
          setConnection("connected")
          fitAddon.fit()
          socket?.send(
            JSON.stringify({
              event: "console:resize",
              data: { cols: term.cols, rows: term.rows },
            })
          )
        }

        socket.onmessage = (event) => {
          try {
            const message = JSON.parse(String(event.data)) as {
              event?: string
              data?: unknown
            }

            if (message.event === "console:output") {
              const lines = Array.isArray(message.data)
                ? message.data
                : [message.data]
              for (const line of lines) {
                term.writeln(lineText(line))
              }
            } else if (message.event === "console:history") {
              const lines = Array.isArray(message.data)
                ? message.data
                : [message.data]
              for (const line of lines) {
                term.writeln(lineText(line))
              }
            } else if (message.event === "console:error") {
              term.writeln(`\x1b[31m${lineText(message.data)}\x1b[0m`)
            }
          } catch {
            term.writeln(String(event.data))
          }
        }

        socket.onerror = () => {
          setConnection("error")
          term.writeln("\x1b[31mWebSocket error\x1b[0m")
        }

        socket.onclose = (event) => {
          if (!disposed) {
            setConnection("disconnected")
            term.writeln(
              `\x1b[2m${t("server.console.disconnected")} (${event.code}${event.reason ? `: ${event.reason}` : ""})\x1b[0m`
            )
          }
        }
      })
      .catch((cause: unknown) => {
        setConnection("error")
        term.writeln(
          `\x1b[31m${cause instanceof Error ? cause.message : t("error.generic")}\x1b[0m`
        )
      })

    const handleInput = createConsoleInput()
    const inputDisposable = term.onData((data) => {
      const { writes, submit } = handleInput(data)
      if (writes) {
        term.write(writes)
      }

      if (submit && socket?.readyState === WebSocket.OPEN) {
        socket.send(
          JSON.stringify({ event: "console:input", data: { input: submit } })
        )
      }
    })

    const onResize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        fitAddon.fit()
        if (socket?.readyState === WebSocket.OPEN) {
          socket.send(
            JSON.stringify({
              event: "console:resize",
              data: { cols: term.cols, rows: term.rows },
            })
          )
        }
      }, 150)
    }

    window.addEventListener("resize", onResize)

    return () => {
      disposed = true
      window.removeEventListener("resize", onResize)
      window.clearTimeout(resizeTimer)
      inputDisposable.dispose()
      socket?.close()
      term.dispose()
    }
  }, [uuid, attempt, t, isDark])

  const label =
    connection === "connected"
      ? t("server.console.connected")
      : connection === "connecting"
        ? t("server.console.connecting")
        : t("server.console.disconnected")

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-heading text-xl font-semibold tracking-tight">
          {t("server.console.title")}
        </h1>
        <Badge variant={connection === "connected" ? "default" : "secondary"}>
          {connection === "connecting" && <Spinner />}
          {label}
        </Badge>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto"
          onClick={() => setAttempt((value) => value + 1)}
        >
          <RotateCwIcon data-icon="inline-start" />
          {t("server.console.reconnect")}
        </Button>
      </div>
      <div
        ref={containerRef}
        className={cn(
          "h-[60svh] min-h-80 overflow-hidden rounded-lg border p-2",
          isDark ? "bg-[#0a0a0a]" : "bg-white"
        )}
      />
    </div>
  )
}
