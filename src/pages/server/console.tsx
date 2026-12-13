import { useEffect, useRef, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import { FitAddon } from "@xterm/addon-fit"
import { Terminal } from "@xterm/xterm"
import {
  ArrowDownToLineIcon,
  CopyIcon,
  RotateCwIcon,
  Share2Icon,
  Trash2Icon,
} from "lucide-react"

import { useTheme } from "@/components/theme-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n"
import { API_BASE } from "@/lib/api/client"
import { serversApi } from "@/lib/api/servers"
import {
  attachTerminalTouchControls,
  type TerminalTouchController,
  type TerminalTouchMenuState,
} from "@/lib/terminal/touch-controls"
import { convertTerminalOutputToPlainText } from "@/lib/terminal/text"
import { cn } from "@/lib/utils"

import "@xterm/xterm/css/xterm.css"

type ConnectionState = "connecting" | "connected" | "disconnected" | "error"

function getAnsiTheme(isDark: boolean) {
  if (isDark) {
    return {
      black: "#0f172a",
      red: "#ef4444",
      green: "#22c55e",
      yellow: "#eab308",
      blue: "#3b82f6",
      magenta: "#a855f7",
      cyan: "#06b6d4",
      white: "#f8fafc",
      brightBlack: "#475569",
      brightRed: "#f87171",
      brightGreen: "#4ade80",
      brightYellow: "#fde047",
      brightBlue: "#60a5fa",
      brightMagenta: "#c084fc",
      brightCyan: "#22d3ee",
      brightWhite: "#ffffff",
    }
  }

  return {
    black: "#0f172a",
    red: "#dc2626",
    green: "#16a34a",
    yellow: "#854d0e",
    blue: "#2563eb",
    magenta: "#9333ea",
    cyan: "#0891b2",
    white: "#475569",
    brightBlack: "#64748b",
    brightRed: "#b91c1c",
    brightGreen: "#15803d",
    brightYellow: "#a16207",
    brightBlue: "#1d4ed8",
    brightMagenta: "#7e22ce",
    brightCyan: "#0e7490",
    brightWhite: "#0f172a",
  }
}

function socketUrl(uuid: string, token: string, consoleWsUrl?: string) {
  if (API_BASE || window.location.origin === "https://cubedock.cn") {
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
    return value.replace(/[\r\n]+$/, "")
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>
    if (typeof record.line === "string") {
      return record.line.replace(/[\r\n]+$/, "")
    }
    if (typeof record.text === "string") {
      return record.text.replace(/[\r\n]+$/, "")
    }
  }
  return JSON.stringify(value)
}

const TERMINAL_REPORT_PREFIX = /^(?:(?:\^\[)?\[\??\d+(?:;\d+)*\$?[A-Za-z])+/

function normalizeLines(value: unknown) {
  return lineText(value)
    .split(/\r?\n/)
    .map((line) => line.replace(TERMINAL_REPORT_PREFIX, ""))
}

function writeOutput(term: Terminal, value: unknown) {
  for (const line of normalizeLines(value)) {
    term.writeln(line)
  }
}

const ESCAPE_SEQUENCE =
  /^\x1b(?:\[[0-9;?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-_])/

function createConsoleInput() {
  let buffer = ""

  return (data: string) => {
    let writes = ""
    let submit: string | null = null

    for (let index = 0; index < data.length;) {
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
  const termRef = useRef<Terminal | null>(null)
  const touchControllerRef = useRef<TerminalTouchController | null>(null)
  const linesRef = useRef<string[]>([])
  const autoScrollRef = useRef(true)
  const [autoScroll, setAutoScroll] = useState(true)
  const [toolbarNotice, setToolbarNotice] = useState("")
  const [connection, setConnection] = useState<ConnectionState>("connecting")
  const [touchMenu, setTouchMenu] = useState<TerminalTouchMenuState | null>(
    null
  )
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const element = containerRef.current
    if (!uuid || !element) {
      return
    }

    const term = new Terminal({
      convertEol: true,
      cursorBlink: true,
      fontSize: 14,
      lineHeight: 1.4,
      rightClickSelectsWord: true,
      scrollback: 10000,
      rows: 24,
      scrollOnUserInput: false,
      allowProposedApi: true,
      fontFamily:
        '"JetBrains Mono", "Fira Code", "Consolas", "Liberation Mono", "Menlo", "Monaco", "Courier New", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Source Han Sans SC", "SimHei", monospace',
      theme: isDark
        ? {
            background: "#0a0a0a",
            foreground: "#e4e4e7",
            cursor: "#e4e4e7",
            selectionBackground: "#e4e4e74D",
            ...getAnsiTheme(true),
          }
        : {
            background: "#ffffff",
            foreground: "#18181b",
            cursor: "#18181b",
            selectionBackground: "#18181b4D",
            ...getAnsiTheme(false),
          },
    })
    termRef.current = term
    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(element)
    fitAddon.fit()

    term.attachCustomKeyEventHandler((event) => {
      if (
        event.type === "keydown" &&
        (event.ctrlKey || event.metaKey) &&
        event.code === "KeyC" &&
        term.hasSelection()
      ) {
        return false
      }
      return true
    })

    const isTouchCapable =
      window.matchMedia("(pointer: coarse)").matches ||
      navigator.maxTouchPoints > 0

    if (isTouchCapable) {
      touchControllerRef.current = attachTerminalTouchControls({
        element,
        terminal: term,
        onMenuChange: setTouchMenu,
      })
    }

    let socket: WebSocket | null = null
    let disposed = false
    let resizeTimer = 0

    const sendResize = () => {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(
          JSON.stringify({
            event: "console:resize",
            data: { cols: term.cols, rows: term.rows },
          })
        )
      }
    }

    const remeasureTimer = window.setTimeout(() => {
      if (disposed) {
        return
      }
      const size = term.options.fontSize ?? 13
      term.options.fontSize = size + 1
      term.options.fontSize = size
      fitAddon.fit()
      sendResize()
    }, 600)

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
          sendResize()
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
                for (const text of normalizeLines(line)) {
                  linesRef.current.push(text)
                }
                writeOutput(term, line)
              }
              if (autoScrollRef.current) {
                term.scrollToBottom()
              }
            } else if (message.event === "console:history") {
              const lines = Array.isArray(message.data)
                ? message.data
                : [message.data]
              for (const line of lines) {
                for (const text of normalizeLines(line)) {
                  linesRef.current.push(text)
                }
                writeOutput(term, line)
              }
              if (autoScrollRef.current) {
                term.scrollToBottom()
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
        sendResize()
      }, 150)
    }

    window.addEventListener("resize", onResize)

    return () => {
      disposed = true
      window.removeEventListener("resize", onResize)
      window.clearTimeout(resizeTimer)
      window.clearTimeout(remeasureTimer)
      inputDisposable.dispose()
      touchControllerRef.current?.detach()
      touchControllerRef.current = null
      termRef.current = null
      setTouchMenu(null)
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

  async function copyLogs() {
    const text = linesRef.current.join("\n")
    if (!text) {
      setToolbarNotice(t("server.console.noLogs"))
      return
    }
    try {
      await navigator.clipboard.writeText(text)
      setToolbarNotice(t("server.console.copied"))
    } catch {
      setToolbarNotice(t("server.console.copyFailed"))
    }
  }

  function downloadLogs() {
    const text = linesRef.current.join("\n")
    if (!text) {
      setToolbarNotice(t("server.console.noLogs"))
      return
    }
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `console-${uuid}-${new Date()
      .toISOString()
      .replace(/[:.]/g, "-")}.log`
    link.click()
    URL.revokeObjectURL(url)
    setToolbarNotice(t("server.console.downloaded"))
  }

  function clearLogs() {
    termRef.current?.clear()
    linesRef.current = []
    setToolbarNotice("")
  }

  const share = useMutation({
    mutationFn: () => serversApi.shareLink(uuid),
    onSuccess: async (data) => {
      const token =
        data.token ||
        data.shareToken ||
        (data.url
          ? new URL(data.url).pathname.split("/").filter(Boolean).pop()
          : "")
      if (!token) {
        setToolbarNotice(t("server.console.shareFailed"))
        return
      }
      const link = `${window.location.origin}/console-share/${token}`
      try {
        await navigator.clipboard.writeText(link)
        setToolbarNotice(t("server.console.shareCopied"))
      } catch {
        setToolbarNotice(link)
      }
    },
    onError: (cause) =>
      setToolbarNotice(
        cause instanceof Error ? cause.message : t("server.console.shareFailed")
      ),
  })

  function toggleAutoScroll() {
    const next = !autoScroll
    setAutoScroll(next)
    autoScrollRef.current = next
    if (next) {
      termRef.current?.scrollToBottom()
    }
  }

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
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void copyLogs()}>
            <CopyIcon />
            {t("server.console.copyLogs")}
          </Button>
          <Button variant="outline" size="sm" onClick={downloadLogs}>
            <ArrowDownToLineIcon />
            {t("server.console.downloadLogs")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={share.isPending}
            onClick={() => share.mutate()}
          >
            {share.isPending ? <Spinner /> : <Share2Icon />}
            {t("server.console.share")}
          </Button>
          <Button variant="outline" size="sm" onClick={clearLogs}>
            <Trash2Icon />
            {t("server.console.clearLogs")}
          </Button>
          <Button
            variant={autoScroll ? "secondary" : "outline"}
            size="sm"
            onClick={toggleAutoScroll}
          >
            {t("server.console.autoScroll")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAttempt((value) => value + 1)}
          >
            <RotateCwIcon data-icon="inline-start" />
            {t("server.console.reconnect")}
          </Button>
        </div>
      </div>
      {toolbarNotice && (
        <span className="text-xs text-muted-foreground">{toolbarNotice}</span>
      )}
      <div
        ref={containerRef}
        className={cn(
          "relative h-[60svh] min-h-80 overflow-hidden rounded-lg border p-2",
          isDark ? "bg-[#0a0a0a]" : "bg-white"
        )}
      />
      {touchMenu?.open && (
        <div
          className="fixed z-50 flex items-center gap-1 rounded-lg border bg-popover p-1 shadow-md"
          style={{
            left: touchMenu.x,
            top: touchMenu.y,
            transform: "translate(-50%, -100%)",
          }}
        >
          <Button
            size="xs"
            variant="ghost"
            disabled={!touchMenu.canCopy}
            onClick={async () => {
              const selection = termRef.current?.getSelection()
              if (selection) {
                await navigator.clipboard.writeText(
                  convertTerminalOutputToPlainText(selection)
                )
              }
              touchControllerRef.current?.clearSelection()
            }}
          >
            {t("common.copy")}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            onClick={() => touchControllerRef.current?.clearSelection()}
          >
            {t("common.cancel")}
          </Button>
        </div>
      )}
    </div>
  )
}
