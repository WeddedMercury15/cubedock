import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { FitAddon } from "@xterm/addon-fit"
import { Terminal } from "@xterm/xterm"
import {
  ArrowDownToLineIcon,
  CopyIcon,
  MaximizeIcon,
  MinimizeIcon,
  RotateCwIcon,
  SendIcon,
  Share2Icon,
  SlidersHorizontalIcon,
  TerminalIcon,
  Trash2Icon,
} from "lucide-react"

import { cn } from "cn"

import { ConsoleDashboard } from "@/components/console-dashboard"
import { ConsoleQuickCommands } from "@/components/console-quick-commands"
import { TerminalSettingsDialog } from "@/components/terminal-settings-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import { useI18n } from "@/i18n"
import { useServer } from "@/hooks/use-server"
import { API_BASE } from "@/lib/api/client"
import { serversApi } from "@/lib/api/servers"
import {
  diffConsoleHistory,
  isConsoleEchoExactMatch,
  isConsoleEchoMatch,
  splitConsoleOutputLines,
} from "@/lib/terminal/console-output"
import {
  TERMINAL_FONT_FAMILY,
  buildXtermTheme,
  loadTerminalSettings,
  resolveTerminalTheme,
  saveTerminalSettings,
  type TerminalSettings,
} from "@/lib/terminal/settings"
import { convertTerminalOutputToPlainText } from "@/lib/terminal/text"
import {
  attachTerminalTouchControls,
  type TerminalTouchController,
  type TerminalTouchMenuState,
} from "@/lib/terminal/touch-controls"

import "@xterm/xterm/css/xterm.css"

type ConnectionState = "connecting" | "connected" | "disconnected" | "error"

const HISTORY_LIMIT = 50
const ECHO_HISTORY_LIMIT = 40
const MAX_LOG_LINES = 1_000
const MIN_FONT_SIZE = 8
const MAX_FONT_SIZE = 32
const RESIZE_RETRY_DELAYS = [250, 900]

type LiveStats = {
  cpuPercent?: number
  memoryRss?: number
  memoryLimit?: number
  networkRxBytes?: number
  networkTxBytes?: number
}

function parseLiveStats(data: unknown): LiveStats | null {
  if (!data || typeof data !== "object") {
    return null
  }
  const raw = data as Record<string, unknown>
  const num = (...keys: string[]) => {
    for (const key of keys) {
      const value = raw[key]
      if (typeof value === "number" && Number.isFinite(value)) {
        return value
      }
    }
    return undefined
  }
  return {
    cpuPercent: num("cpuPercent", "cpu_absolute", "cpu"),
    memoryRss: num("memoryRss", "memory_bytes"),
    memoryLimit: num("memoryLimit", "memoryLimitBytes", "memory_bytes_max"),
    networkRxBytes: num("networkRxBytes", "network_rx_bytes", "rxBytes"),
    networkTxBytes: num("networkTxBytes", "network_tx_bytes", "txBytes"),
  }
}

function usesStableConsole() {
  const apiOrigin = API_BASE
    ? new URL(API_BASE, window.location.origin).origin
    : window.location.origin
  return apiOrigin === "https://cubedock.cn"
}

function socketUrl(uuid: string, token: string, consoleWsUrl?: string) {
  if (usesStableConsole()) {
    return `wss://console.cubedock.cn/server/${uuid}/api/console/ws`
  }
  if (consoleWsUrl) {
    const url = new URL(consoleWsUrl, window.location.origin)
    url.protocol = window.location.protocol === "https:" ? "wss:" : "ws:"
    if (!url.searchParams.has("token")) {
      url.searchParams.set("token", token)
    }
    return url.toString()
  }
  const url = new URL(
    `/server/${uuid}/api/console/ws`,
    window.location.origin
  )
  url.protocol = window.location.protocol === "https:" ? "wss:" : "ws:"
  url.searchParams.set("token", token)
  return url.toString()
}

function openSocket(uuid: string, token: string, consoleWsUrl?: string) {
  const url = socketUrl(uuid, token, consoleWsUrl)
  return usesStableConsole()
    ? new WebSocket(url, ["np.console", `np.jwt.${token}`])
    : new WebSocket(url)
}

function historyStorageKey(uuid: string) {
  return `cubedock-terminal-history-${uuid}`
}

function readHistory(uuid: string): string[] {
  try {
    const raw = localStorage.getItem(historyStorageKey(uuid))
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed)
      ? parsed
          .filter((item): item is string => typeof item === "string")
          .slice(-HISTORY_LIMIT)
      : []
  } catch {
    return []
  }
}

function writeHistory(uuid: string, history: string[]) {
  try {
    localStorage.setItem(historyStorageKey(uuid), JSON.stringify(history))
  } catch {
    // Ignore storage failures (private mode, quota, etc.)
  }
}

async function copyText(text: string) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to the textarea fallback.
    }
  }
  try {
    const textarea = document.createElement("textarea")
    textarea.value = text
    textarea.style.position = "fixed"
    textarea.style.left = "-9999px"
    textarea.style.top = "0"
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    const ok = document.execCommand("copy")
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}

function useDocumentDark() {
  const [dark, setDark] = useState(() =>
    document.documentElement.classList.contains("dark")
  )

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setDark(document.documentElement.classList.contains("dark"))
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })
    return () => observer.disconnect()
  }, [])

  return dark
}

function TerminalActionButton({
  label,
  disabled,
  color,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  color: string
  onClick?: () => void
  children: ReactNode
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      disabled={disabled}
      aria-label={label}
      title={label}
      onClick={onClick}
      className="opacity-70 transition-opacity hover:text-current hover:opacity-100 disabled:opacity-30"
      style={{ color }}
    >
      {children}
    </Button>
  )
}

export function ServerTerminal({
  uuid,
  status,
  gameSlug,
}: {
  uuid: string
  status?: string
  gameSlug?: string
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const server = useServer(uuid)
  const serverCpuPercent = server.data?.cpuPercent
  const serverMemoryMb = server.data?.memoryMb
  const dark = useDocumentDark()
  const [settings, setSettings] = useState<TerminalSettings>(() =>
    loadTerminalSettings()
  )
  const [connection, setConnection] = useState<ConnectionState>("connecting")
  const [attempt, setAttempt] = useState(0)
  const [command, setCommand] = useState("")
  const [history, setHistory] = useState<string[]>(() =>
    uuid ? readHistory(uuid) : []
  )
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [hasLogs, setHasLogs] = useState(false)
  const [stats, setStats] = useState<LiveStats | null>(null)
  const [dashboardCollapsed, setDashboardCollapsed] = useState(false)
  const [touchMenu, setTouchMenu] = useState<TerminalTouchMenuState | null>(
    null
  )

  const rootRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const termRef = useRef<Terminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const touchRef = useRef<TerminalTouchController | null>(null)
  const socketRef = useRef<WebSocket | null>(null)
  const linesRef = useRef<string[]>([])
  const echoedInputsRef = useRef<string[]>([])
  const settingsRef = useRef(settings)
  const autoScrollRef = useRef(settings.autoScroll)
  const tRef = useRef(t)
  const draftRef = useRef("")
  const frameRef = useRef(0)

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useEffect(() => {
    tRef.current = t
  }, [t])

  useEffect(() => {
    autoScrollRef.current = settings.autoScroll
    if (settings.autoScroll) {
      termRef.current?.scrollToBottom()
    }
  }, [settings.autoScroll])

  const themeStyles = useMemo(
    () =>
      resolveTerminalTheme(
        settings.themeMode,
        settings.background,
        settings.textColor,
        dark
      ),
    [settings.themeMode, settings.background, settings.textColor, dark]
  )

  const sendResize = useCallback(() => {
    const term = termRef.current
    const socket = socketRef.current
    if (
      !term ||
      socket?.readyState !== WebSocket.OPEN ||
      term.cols <= 0 ||
      term.rows <= 0
    ) {
      return
    }
    const dims = settingsRef.current.wordWrap
      ? { cols: term.cols, rows: term.rows }
      : { cols: Math.max(term.cols, 500), rows: Math.max(term.rows, 40) }
    try {
      socket.send(
        JSON.stringify({
          event: "console:resize",
          data: dims,
        })
      )
    } catch {
      // Ignore send failures; the connection state will update on close.
    }
  }, [])

  const fitTerminal = useCallback(() => {
    const term = termRef.current
    const fit = fitAddonRef.current
    const host = hostRef.current
    if (!term || !fit || !host) {
      return
    }
    if (host.clientWidth < 16 || host.clientHeight < 16) {
      return
    }
    try {
      fit.fit()
    } catch {
      // xterm may throw while being disposed; ignore transient layout errors.
    }
  }, [])

  const appendOutput = useCallback(
    (incoming: string[]) => {
      if (incoming.length === 0) {
        return
      }
      const echoed = echoedInputsRef.current
      const lines: string[] = []
      for (const line of incoming) {
        if (isConsoleEchoMatch(line, [...echoed, ...lines])) {
          const index = echoed.findIndex((input) =>
            isConsoleEchoExactMatch(input, line)
          )
          if (index >= 0) {
            echoed.splice(index, 1)
          }
          continue
        }
        lines.push(line)
      }
      if (lines.length === 0) {
        return
      }
      linesRef.current.push(...lines)
      if (linesRef.current.length > MAX_LOG_LINES) {
        linesRef.current.splice(0, linesRef.current.length - MAX_LOG_LINES)
      }
      setHasLogs(true)
      const term = termRef.current
      if (!term) {
        return
      }
      for (const line of lines) {
        term.writeln(line)
      }
      if (autoScrollRef.current) {
        term.scrollToBottom()
      }
    },
    []
  )

  const appendInputLine = useCallback((line: string) => {
    const echoed = echoedInputsRef.current
    echoed.push(line)
    if (echoed.length > ECHO_HISTORY_LIMIT) {
      echoed.splice(0, echoed.length - ECHO_HISTORY_LIMIT)
    }
    linesRef.current.push(`\x1b[2m> ${line}\x1b[0m`)
    if (linesRef.current.length > MAX_LOG_LINES) {
      linesRef.current.splice(0, linesRef.current.length - MAX_LOG_LINES)
    }
    setHasLogs(true)
    const term = termRef.current
    if (!term) {
      return
    }
    term.writeln(`\x1b[2m> ${line}\x1b[0m`)
    if (autoScrollRef.current) {
      term.scrollToBottom()
    }
  }, [])

  const replayLogs = useCallback(() => {
    const term = termRef.current
    if (!term) {
      return
    }
    term.clear()
    term.write("\x1b[?25l")
    for (const line of linesRef.current) {
      term.writeln(line)
    }
    if (autoScrollRef.current) {
      term.scrollToBottom()
    }
  }, [])

  const scheduleResizeRetries = useCallback(() => {
    sendResize()
    const timers = RESIZE_RETRY_DELAYS.map((delay) =>
      window.setTimeout(sendResize, delay)
    )
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer)
      }
    }
  }, [sendResize])

  // Create the xterm instance once per server; settings/theme changes update it in place.
  useEffect(() => {
    const host = hostRef.current
    if (!uuid || !host) {
      return
    }

    const initial = settingsRef.current
    const initialTheme = resolveTerminalTheme(
      initial.themeMode,
      initial.background,
      initial.textColor,
      document.documentElement.classList.contains("dark")
    )

    const term = new Terminal({
      cursorBlink: true,
      convertEol: true,
      disableStdin: true,
      fontSize: initial.fontSize,
      fontFamily: TERMINAL_FONT_FAMILY,
      lineHeight: 1.4,
      rightClickSelectsWord: true,
      scrollback: 10_000,
      rows: 24,
      scrollOnUserInput: false,
      allowProposedApi: true,
      theme: buildXtermTheme(initialTheme),
    })
    const fit = new FitAddon()
    term.loadAddon(fit)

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

    term.open(host)
    term.write("\x1b[?25l")
    termRef.current = term
    fitAddonRef.current = fit

    const isTouchCapable =
      window.matchMedia("(pointer: coarse)").matches ||
      navigator.maxTouchPoints > 0
    if (isTouchCapable) {
      touchRef.current = attachTerminalTouchControls({
        element: host,
        terminal: term,
        onMenuChange: setTouchMenu,
      })
    }

    frameRef.current = requestAnimationFrame(() => fitTerminal())

    // Force xterm to re-measure character width after fonts/layout settle.
    const remeasureTimer = window.setTimeout(() => {
      const current = termRef.current
      if (!current) {
        return
      }
      const size = current.options.fontSize ?? initial.fontSize
      current.options.fontSize = size + 1
      current.options.fontSize = size
      fitTerminal()
    }, 600)

    const resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = requestAnimationFrame(() => fitTerminal())
    })
    resizeObserver.observe(host)
    if (rootRef.current) {
      resizeObserver.observe(rootRef.current)
    }

    const onWindowResize = () => {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = requestAnimationFrame(() => fitTerminal())
    }
    window.addEventListener("resize", onWindowResize)

    // Pinch zoom adjusts the persisted font size on touch devices.
    let pinchActive = false
    let pinchStartDistance = 0
    let pinchStartFontSize = initial.fontSize

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 2) {
        pinchActive = true
        const [a, b] = [event.touches[0], event.touches[1]]
        if (!a || !b) {
          return
        }
        pinchStartDistance = Math.hypot(
          a.clientX - b.clientX,
          a.clientY - b.clientY
        )
        pinchStartFontSize = settingsRef.current.fontSize
        event.stopPropagation()
      }
    }
    const onTouchMove = (event: TouchEvent) => {
      if (!pinchActive || event.touches.length !== 2) {
        return
      }
      event.stopPropagation()
      event.preventDefault()
      const [a, b] = [event.touches[0], event.touches[1]]
      if (!a || !b) {
        return
      }
      const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
      const delta = distance - pinchStartDistance
      if (Math.abs(delta) > 30) {
        const step = delta > 0 ? 1 : -1
        const next = Math.max(
          MIN_FONT_SIZE,
          Math.min(MAX_FONT_SIZE, pinchStartFontSize + step)
        )
        if (next !== settingsRef.current.fontSize) {
          const updated = { ...settingsRef.current, fontSize: next }
          settingsRef.current = updated
          saveTerminalSettings(updated)
          setSettings(updated)
          pinchStartDistance = distance
          pinchStartFontSize = next
        }
      }
    }
    const onTouchEnd = () => {
      if (pinchActive) {
        pinchActive = false
        pinchStartDistance = 0
      }
    }
    host.addEventListener("touchstart", onTouchStart, {
      capture: true,
      passive: false,
    })
    host.addEventListener("touchmove", onTouchMove, {
      capture: true,
      passive: false,
    })
    host.addEventListener("touchend", onTouchEnd, { capture: true })
    host.addEventListener("touchcancel", onTouchEnd, { capture: true })

    return () => {
      cancelAnimationFrame(frameRef.current)
      window.clearTimeout(remeasureTimer)
      window.removeEventListener("resize", onWindowResize)
      resizeObserver.disconnect()
      host.removeEventListener("touchstart", onTouchStart, true)
      host.removeEventListener("touchmove", onTouchMove, true)
      host.removeEventListener("touchend", onTouchEnd, true)
      host.removeEventListener("touchcancel", onTouchEnd, true)
      touchRef.current?.detach()
      touchRef.current = null
      setTouchMenu(null)
      term.dispose()
      termRef.current = null
      fitAddonRef.current = null
    }
  }, [uuid, fitTerminal])

  // Keep xterm typography and colours in sync with settings.
  useEffect(() => {
    const term = termRef.current
    if (!term) {
      return
    }
    term.options.fontSize = settings.fontSize
    term.options.theme = buildXtermTheme(themeStyles)
    const frame = requestAnimationFrame(() => fitTerminal())
    return () => cancelAnimationFrame(frame)
  }, [settings.fontSize, themeStyles, fitTerminal])

  const wordWrapRef = useRef(settings.wordWrap)
  useEffect(() => {
    if (wordWrapRef.current === settings.wordWrap) {
      return
    }
    wordWrapRef.current = settings.wordWrap
    const frame = requestAnimationFrame(() => {
      fitTerminal()
      replayLogs()
    })
    return () => cancelAnimationFrame(frame)
  }, [settings.wordWrap, fitTerminal, replayLogs])

  useEffect(() => {
    if (!fullscreen) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFullscreen(false)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    const frame = requestAnimationFrame(() => fitTerminal())
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      cancelAnimationFrame(frame)
    }
  }, [fullscreen, fitTerminal])

  // WebSocket connection; reconnects when `attempt` changes.
  useEffect(() => {
    if (!uuid) {
      return
    }
    let disposed = false
    let socket: WebSocket | null = null
    let cancelResizeRetries: (() => void) | undefined
    let refreshingToken = false

    const term = termRef.current
    linesRef.current = []
    if (term) {
      term.clear()
      term.write("\x1b[?25l")
    }

    const writeStatusLine = (text: string, color: number) => {
      const current = termRef.current
      if (!current || disposed) {
        return
      }
      current.writeln(`\r\n\x1b[${color}m${text}\x1b[0m`)
      if (autoScrollRef.current) {
        current.scrollToBottom()
      }
    }

    void serversApi
      .consoleToken(uuid)
      .then((data) => {
        if (disposed) {
          return
        }
        socket = openSocket(uuid, data.token, data.consoleWsUrl)
        socketRef.current = socket
        const isCurrent = () => !disposed && socketRef.current === socket

        socket.onopen = () => {
          if (!isCurrent()) {
            return
          }
          setConnection("connected")
          fitTerminal()
          cancelResizeRetries?.()
          cancelResizeRetries = scheduleResizeRetries()
          try {
            socket?.send(JSON.stringify({ event: "request:logs" }))
            socket?.send(JSON.stringify({ event: "request:stats" }))
          } catch {
            // The connection state will update on close.
          }
        }

        const refreshToken = async () => {
          if (refreshingToken || socket?.readyState !== WebSocket.OPEN) {
            return
          }
          refreshingToken = true
          try {
            const refreshed = await serversApi.consoleToken(uuid)
            if (!isCurrent() || socket?.readyState !== WebSocket.OPEN) {
              return
            }
            socket.send(
              JSON.stringify({ event: "auth", data: { token: refreshed.token } })
            )
          } catch {
            // Let the socket close/error path surface the auth failure.
          } finally {
            refreshingToken = false
          }
        }

        socket.onmessage = (event) => {
          if (!isCurrent()) {
            return
          }
          try {
            const message = JSON.parse(String(event.data)) as {
              event?: string
              data?: unknown
            }
            if (
              message.event === "console:output" ||
              message.event === "console:history"
            ) {
              const chunks = Array.isArray(message.data)
                ? message.data
                : [message.data]
              const incoming: string[] = []
              for (const chunk of chunks) {
                incoming.push(...splitConsoleOutputLines(chunk))
              }
              if (message.event === "console:history") {
                const diff = diffConsoleHistory(linesRef.current, incoming)
                if (diff.action === "append") {
                  appendOutput(diff.texts)
                } else if (diff.action === "clear") {
                  linesRef.current = []
                  const term = termRef.current
                  term?.clear()
                  term?.write("\x1b[?25l")
                } else if (diff.action === "replace") {
                  const filtered: string[] = []
                  const echoed = echoedInputsRef.current
                  for (const line of incoming) {
                    if (isConsoleEchoMatch(line, [...echoed, ...filtered])) {
                      const index = echoed.findIndex((input) =>
                        isConsoleEchoExactMatch(input, line)
                      )
                      if (index >= 0) {
                        echoed.splice(index, 1)
                      }
                      continue
                    }
                    filtered.push(line)
                  }
                  linesRef.current = filtered.slice(-MAX_LOG_LINES)
                  replayLogs()
                }
              } else {
                appendOutput(incoming)
              }
            } else if (message.event === "token:expiring") {
              void refreshToken()
            } else if (message.event === "auth:refreshed") {
              // The server accepted the refreshed token; keep the socket open.
            } else if (message.event === "auth:error") {
              writeStatusLine(tRef.current("server.console.connectionError"), 31)
              socket?.close()
            } else if (message.event === "console:error") {
              appendOutput(
                splitConsoleOutputLines(message.data).map(
                  (line) => `\x1b[31m${line}\x1b[0m`
                )
              )
            } else if (message.event === "server:stats") {
              const next = parseLiveStats(message.data)
              if (next) {
                setStats(next)
              }
            } else if (message.event === "server:status") {
              const rawStatus =
                message.data && typeof message.data === "object"
                  ? (message.data as { state?: unknown; status?: unknown }).state ??
                    (message.data as { status?: unknown }).status
                  : message.data
              const status =
                typeof rawStatus === "string" ? rawStatus.toLowerCase() : ""
              const mapped =
                ["stopped", "exited", "dead"].includes(status)
                  ? "stopped"
                  : status === "failed"
                    ? "error"
                    : status
              if (mapped) {
                queryClient.setQueryData<{ status?: string }>(
                  ["server", uuid],
                  (current) =>
                    current ? { ...current, status: mapped } : current
                )
              }
            }
          } catch {
            appendOutput(splitConsoleOutputLines(String(event.data)))
          }
        }

        socket.onerror = () => {
          if (!isCurrent()) {
            return
          }
          setConnection("error")
          writeStatusLine(tRef.current("server.console.connectionError"), 31)
        }

        socket.onclose = (event) => {
          if (!isCurrent()) {
            return
          }
          cancelResizeRetries?.()
          cancelResizeRetries = undefined
          setConnection("disconnected")
          const reason = event.code
            ? ` (${event.code}${event.reason ? `: ${event.reason}` : ""})`
            : ""
          writeStatusLine(
            `${tRef.current("server.console.disconnected")}${reason}`,
            2
          )
        }
      })
      .catch((cause: unknown) => {
        if (disposed) {
          return
        }
        setConnection("error")
        writeStatusLine(
          cause instanceof Error ? cause.message : tRef.current("error.generic"),
          31
        )
      })

    return () => {
      disposed = true
      cancelResizeRetries?.()
      if (socket) {
        socket.close()
      }
      if (socketRef.current === socket) {
        socketRef.current = null
      }
    }
  }, [
    uuid,
    attempt,
    appendOutput,
    fitTerminal,
    replayLogs,
    scheduleResizeRetries,
    queryClient,
  ])

  const canSend =
    connection === "connected" &&
    (!status || ["running", "starting"].includes(status))

  function updateSettings(next: TerminalSettings) {
    settingsRef.current = next
    autoScrollRef.current = next.autoScroll
    setSettings(next)
    saveTerminalSettings(next)
    setSettingsOpen(false)
  }

  function reconnect() {
    setConnection("connecting")
    setHasLogs(false)
    setAttempt((value) => value + 1)
  }

  function addHistory(value: string) {
    if (!value.trim()) {
      return
    }
    setHistory((current) => {
      if (current[current.length - 1] === value) {
        return current
      }
      const next = [...current, value]
      if (next.length > HISTORY_LIMIT) {
        next.splice(0, next.length - HISTORY_LIMIT)
      }
      writeHistory(uuid, next)
      return next
    })
  }

  function sendCommandValue(value: string, clearInput = false) {
    if (!value.trim()) {
      return false
    }
    if (connection !== "connected" || !canSend) {
      toast.add({
        title: t("common.error"),
        description: t(
          connection === "connected"
            ? "server.console.notRunning"
            : "server.console.notConnected"
        ),
        type: "error",
      })
      return false
    }
    const socket = socketRef.current
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      toast.add({
        title: t("common.error"),
        description: t("server.console.notConnected"),
        type: "error",
      })
      return false
    }
    const normalized = value.replace(/[\r\n]+$/u, "")
    const input = `${normalized}\n`
    appendInputLine(normalized)
    socket.send(JSON.stringify({ event: "console:input", data: { input } }))
    addHistory(value)
    setHistoryIndex(-1)
    draftRef.current = ""
    if (clearInput) {
      setCommand("")
      inputRef.current?.focus()
    }
    return true
  }

  function sendCommand() {
    sendCommandValue(command, true)
  }

  function fillCommand(value: string) {
    setCommand(value)
    setHistoryIndex(-1)
    draftRef.current = ""
    requestAnimationFrame(() => {
      const input = inputRef.current
      if (!input) {
        return
      }
      input.focus()
      input.setSelectionRange(value.length, value.length)
    })
  }

  function handleHistoryUp() {
    if (history.length === 0) {
      return
    }
    if (historyIndex === -1) {
      draftRef.current = command
      const next = history.length - 1
      setHistoryIndex(next)
      setCommand(history[next] ?? "")
    } else if (historyIndex > 0) {
      const next = historyIndex - 1
      setHistoryIndex(next)
      setCommand(history[next] ?? "")
    }
  }

  function handleHistoryDown() {
    if (historyIndex === -1) {
      return
    }
    if (historyIndex < history.length - 1) {
      const next = historyIndex + 1
      setHistoryIndex(next)
      setCommand(history[next] ?? "")
    } else {
      setHistoryIndex(-1)
      setCommand(draftRef.current)
    }
  }

  function clearLogs() {
    const term = termRef.current
    if (term) {
      term.clear()
      term.write("\x1b[?25l")
    }
    linesRef.current = []
    setHasLogs(false)
  }

  function handleInputKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault()
      sendCommand()
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      handleHistoryUp()
    } else if (event.key === "ArrowDown") {
      event.preventDefault()
      handleHistoryDown()
    } else if (
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === "l"
    ) {
      event.preventDefault()
      clearLogs()
    }
  }

  function plainLogText() {
    return linesRef.current.length > 0
      ? convertTerminalOutputToPlainText(linesRef.current.join("\n"))
      : ""
  }

  async function copyLogs() {
    const term = termRef.current
    const selection = term?.getSelection()
    const text = selection
      ? convertTerminalOutputToPlainText(selection)
      : plainLogText()
    if (!text.trim()) {
      toast.add({ title: t("server.console.noLogs"), type: "info" })
      return
    }
    const ok = await copyText(text)
    if (ok) {
      toast.add({ title: t("server.console.copied"), type: "success" })
    } else {
      toast.add({
        title: t("common.error"),
        description: t("server.console.copyFailed"),
        type: "error",
      })
    }
  }

  function downloadLogs() {
    const text = plainLogText()
    if (!text.trim()) {
      toast.add({ title: t("server.console.noLogs"), type: "info" })
      return
    }
    try {
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `cubedock-console-${uuid}-${new Date()
        .toISOString()
        .replace(/[:.]/g, "-")}.log`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      toast.add({ title: t("server.console.downloaded"), type: "success" })
    } catch {
      toast.add({
        title: t("common.error"),
        description: t("server.console.downloadFailed"),
        type: "error",
      })
    }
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
        toast.add({
          title: t("common.error"),
          description: t("server.console.shareFailed"),
          type: "error",
        })
        return
      }
      const link = `${window.location.origin}/console-share/${token}`
      const ok = await copyText(link)
      if (ok) {
        toast.add({ title: t("server.console.shareCopied"), type: "success" })
      } else {
        toast.add({
          title: t("server.console.share"),
          description: link,
          type: "info",
        })
      }
    },
    onError: (cause) =>
      toast.add({
        title: t("common.error"),
        description:
          cause instanceof Error
            ? cause.message
            : t("server.console.shareFailed"),
        type: "error",
      }),
  })

  return (
    <>
      <div
        className={cn(
          "flex w-full flex-col gap-4",
          fullscreen && "fixed inset-0 z-40 overflow-y-auto p-4"
        )}
      >
        <ConsoleDashboard
        status={status}
        stats={stats}
        cpuAllocation={serverCpuPercent}
        memoryLimitMb={serverMemoryMb}
        collapsed={dashboardCollapsed}
        onToggle={() => setDashboardCollapsed((value) => !value)}
      />

      <div
        ref={rootRef}
        className={cn(
          "flex w-full flex-col overflow-hidden rounded-xl border transition-colors",
          fullscreen && "h-full rounded-xl border-0"
        )}
        style={{
          height: fullscreen ? undefined : settings.height,
          backgroundColor: themeStyles.background,
          borderColor: themeStyles.borderColor,
        }}
      >
        <div
          className="flex flex-none items-center justify-between gap-2 border-b px-3 py-2 select-none"
          style={{
            backgroundColor: themeStyles.headerBg,
            borderColor: themeStyles.borderColor,
          }}
        >
          <span
            className="flex items-center gap-1.5 pl-1 text-[10px] font-bold tracking-[0.2em] uppercase opacity-80"
            style={{ color: themeStyles.textSecondary }}
          >
            <TerminalIcon className="size-3.5" />
            <span className="hidden sm:inline">
              {t("server.console.terminalLabel")}
            </span>
          </span>
          <div className="flex items-center gap-1">
            {connection === "connecting" && (
              <span
                className="inline-flex items-center gap-1 px-1.5 text-xs"
                style={{ color: themeStyles.textSecondary }}
              >
                <Spinner className="size-3.5" />
                <span className="hidden sm:inline">
                  {t("server.console.connecting")}
                </span>
              </span>
            )}
            {connection === "connected" && (
              <span
                className="inline-flex items-center px-2 py-1"
                title={t("server.console.connected")}
              >
                <span className="size-2 animate-pulse rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
              </span>
            )}
            {connection !== "connecting" && connection !== "connected" && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={reconnect}
                title={t("server.console.reconnect")}
                className="gap-1 rounded-md px-2 py-1 text-xs"
                style={{ color: themeStyles.textSecondary }}
              >
                <RotateCwIcon className="size-3.5" />
                {t("server.console.disconnected")}
              </Button>
            )}
            <div
              className="ml-1 flex items-center gap-0.5"
              style={{ color: themeStyles.textSecondary }}
            >
              <TerminalActionButton
                label={t("server.console.downloadLogs")}
                disabled={!hasLogs}
                color={themeStyles.textSecondary}
                onClick={downloadLogs}
              >
                <ArrowDownToLineIcon />
              </TerminalActionButton>
              <TerminalActionButton
                label={t("common.copy")}
                color={themeStyles.textSecondary}
                onClick={() => void copyLogs()}
              >
                <CopyIcon />
              </TerminalActionButton>
              <TerminalActionButton
                label={t("server.console.share")}
                disabled={share.isPending}
                color={themeStyles.textSecondary}
                onClick={() => share.mutate()}
              >
                {share.isPending ? <Spinner /> : <Share2Icon />}
              </TerminalActionButton>
              <TerminalActionButton
                label={t("server.console.clearLogs")}
                color={themeStyles.textSecondary}
                onClick={clearLogs}
              >
                <Trash2Icon />
              </TerminalActionButton>
              <TerminalActionButton
                label={t(
                  fullscreen
                    ? "server.console.exitFullscreen"
                    : "server.console.fullscreen"
                )}
                color={themeStyles.textSecondary}
                onClick={() => setFullscreen((value) => !value)}
              >
                {fullscreen ? <MinimizeIcon /> : <MaximizeIcon />}
              </TerminalActionButton>
              <TerminalActionButton
                label={t("server.console.settings")}
                color={themeStyles.textSecondary}
                onClick={() => setSettingsOpen(true)}
              >
                <SlidersHorizontalIcon />
              </TerminalActionButton>
            </div>
          </div>
        </div>

        <div
          className="relative min-h-0 flex-1 overflow-hidden"
          style={{ backgroundColor: themeStyles.background }}
        >
          <div
            ref={hostRef}
            className="absolute inset-0 m-3 overscroll-contain select-text"
            style={{ touchAction: "none" }}
          />
        </div>

        <div
          className="flex flex-none items-center gap-2 border-t p-3"
          style={{ borderColor: themeStyles.borderColor }}
        >
          <ConsoleQuickCommands
            gameSlug={gameSlug}
            canSend={canSend}
            triggerColor={themeStyles.textSecondary}
            history={history}
            historyLabel={t("server.console.commandHistory")}
            historyEmptyLabel={t("server.console.historyEmpty")}
            useCommandLabel={t("server.console.useCommand")}
            onExecute={sendCommandValue}
            onFill={fillCommand}
          />
          <div
            className="flex min-w-0 flex-1 items-center rounded-lg border px-3 py-2 transition-shadow focus-within:ring-2 focus-within:ring-primary/20"
            style={{
              backgroundColor: themeStyles.inputBg,
              borderColor: themeStyles.borderColor,
            }}
          >
            <Input
              ref={inputRef}
              value={command}
              onChange={(event) => setCommand(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={t("server.console.placeholder")}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className="m-0 h-auto w-full min-w-0 flex-1 appearance-none border-none bg-transparent p-0 font-mono text-sm outline-none placeholder:opacity-40 focus-visible:border-transparent focus-visible:ring-0"
              style={{ color: themeStyles.textColor }}
            />
          </div>
          <Button
            type="button"
            size="icon-sm"
            disabled={!canSend}
            aria-label={t("server.console.send")}
            title={t("server.console.send")}
            onClick={sendCommand}
            className="rounded-lg shadow-sm"
          >
            <SendIcon />
          </Button>
        </div>
      </div>
  </div>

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
                const ok = await copyText(
                  convertTerminalOutputToPlainText(selection)
                )
                if (ok) {
                  toast.add({ title: t("common.copied"), type: "success" })
                }
              }
              touchRef.current?.clearSelection()
            }}
          >
            {t("common.copy")}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            onClick={() => touchRef.current?.clearSelection()}
          >
            {t("common.cancel")}
          </Button>
        </div>
      )}

      <TerminalSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        systemDark={dark}
        onSave={updateSettings}
      />
    </>
  )
}
