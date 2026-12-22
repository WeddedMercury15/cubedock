import { useEffect, useRef, useState } from "react"

import { API_BASE } from "@/lib/api/client"

type AiStreamEvent = {
  event?: string
  data?: unknown
}

function aiSocketUrl(uuid: string, token: string, sessionId: string) {
  if (API_BASE || window.location.origin === "https://cubedock.cn") {
    const url = new URL(
      `wss://console.cubedock.cn/server/${encodeURIComponent(uuid)}/api/ai/ws`
    )
    url.searchParams.set("session", sessionId)
    url.searchParams.set("token", token)
    return url.toString()
  }

  const url = new URL(
    `/server/${encodeURIComponent(uuid)}/api/ai/ws`,
    window.location.origin
  )
  url.protocol = window.location.protocol === "https:" ? "wss:" : "ws:"
  url.searchParams.set("session", sessionId)
  url.searchParams.set("token", token)
  return url.toString()
}

// Old AIView unwraps `properties` / `data` envelopes before reading a part.
function unwrapPart(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object") {
    return {}
  }
  const record = value as Record<string, unknown>
  if (record.properties && typeof record.properties === "object") {
    return record.properties as Record<string, unknown>
  }
  if (record.data && typeof record.data === "object") {
    return record.data as Record<string, unknown>
  }
  return record
}

// Mirrors old AIView rs(): pull text out of the many delta shapes the agent emits.
function deltaText(part: Record<string, unknown>): string {
  const direct = part.text ?? part.delta ?? part.content ?? part.message ?? part.output
  if (typeof direct === "string") {
    return direct
  }
  if (Array.isArray(direct)) {
    return direct
      .map((item) => {
        if (typeof item === "string") {
          return item
        }
        const record = item as { text?: string; content?: string } | null
        return record?.text ?? record?.content ?? ""
      })
      .filter(Boolean)
      .join("")
  }
  const choices = part.choices
  if (Array.isArray(choices)) {
    return choices
      .map((choice) => {
        const record = choice as
          | { message?: { content?: string }; text?: string }
          | null
        return record?.message?.content ?? record?.text ?? ""
      })
      .filter(Boolean)
      .join("\n")
  }
  return ""
}

type AiStreamOptions = {
  uuid: string
  sessionId: string
  token?: string
}

/**
 * Client-side typewriter for the agent reply. The REST API only accepts the
 * prompt and returns immediately; the actual text arrives as `text.delta`
 * events over the AI WebSocket. Old cubedock appended those deltas into a
 * local streaming message with a blinking caret until the session went idle.
 */
export function useAiStream({ uuid, sessionId, token }: AiStreamOptions) {
  const [text, setText] = useState("")
  const [isStreaming, setIsStreaming] = useState(false)
  const bufferRef = useRef("")
  const frameRef = useRef<number | null>(null)

  function reset() {
    bufferRef.current = ""
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
    setText("")
    setIsStreaming(false)
  }

  useEffect(() => {
    reset()
    if (!uuid || !sessionId || !token) {
      return
    }

    let socket: WebSocket | null = null
    let closed = false
    try {
      socket = new WebSocket(aiSocketUrl(uuid, token, sessionId))
    } catch {
      return
    }

    socket.onmessage = (event) => {
      let payload: AiStreamEvent
      try {
        payload = JSON.parse(event.data as string) as AiStreamEvent
      } catch {
        return
      }
      const name = payload.event || ""
      const part = unwrapPart(payload.data)

      if (name === "text.delta") {
        const eventSession = part.sessionId
        if (eventSession && eventSession !== sessionId) {
          return
        }
        const delta = deltaText(part)
        if (!delta) {
          return
        }
        bufferRef.current += delta
        setIsStreaming(true)
        if (frameRef.current === null) {
          frameRef.current = window.requestAnimationFrame(() => {
            frameRef.current = null
            setText(bufferRef.current)
          })
        }
        return
      }

      if (name === "ai:session_status") {
        const status = part.status ?? part.state
        if (status === "idle") {
          setIsStreaming(false)
        }
        return
      }

      if (name === "ai:error" || name === "auth:error") {
        setIsStreaming(false)
      }
    }

    socket.onclose = () => {
      if (!closed) {
        setIsStreaming(false)
      }
    }
    socket.onerror = () => setIsStreaming(false)

    return () => {
      closed = true
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
      if (
        socket &&
        (socket.readyState === WebSocket.OPEN ||
          socket.readyState === WebSocket.CONNECTING)
      ) {
        socket.close()
      }
    }
  }, [uuid, sessionId, token])

  return { text, isStreaming, reset }
}
