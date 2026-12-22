import { useEffect, useRef, useState } from "react"

import { API_BASE } from "@/lib/api/client"
import type { AIQuestion } from "@/lib/api/ai"

export type AIPermission = {
  requestId: string
  sessionId?: string
  permission: string
  patterns: string[]
  always: string[]
  metadata: Record<string, unknown>
}

export type AIToolCall = {
  id: string
  name: string
  status: "pending" | "running" | "completed" | "error"
  message: string
  input: unknown
  output: string
  error: string
  updatedAt: string
}

type AiStreamEvent = {
  event?: string
  data?: unknown
}

const pick = (record: Record<string, unknown>, ...keys: string[]) => {
  for (const key of keys) {
    const value = record[key]
    if (value !== undefined && value !== null && value !== "") {
      return value
    }
  }
  return undefined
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

function metadataOf(part: Record<string, unknown>): Record<string, unknown> {
  return part.metadata && typeof part.metadata === "object"
    ? (part.metadata as Record<string, unknown>)
    : {}
}

// Mirrors old AIView rs(): pull text out of the many delta shapes the agent emits.
function deltaText(part: Record<string, unknown>): string {
  const direct =
    part.text ?? part.delta ?? part.content ?? part.message ?? part.output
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

// Old AIView Ls(): parse `question.asked` into a pending ask_user card.
function parseQuestion(
  part: Record<string, unknown>,
  sessionId: string
): AIQuestion | null {
  const metadata = metadataOf(part)
  const requestId = pick(part, "requestId", "permissionId", "id")
  const question = pick(part, "question") ?? pick(metadata, "question")
  const rawOptions = Array.isArray(part.options)
    ? part.options
    : Array.isArray(metadata.options)
      ? metadata.options
      : []
  const options = rawOptions
    .map((option) => {
      const value = option as Record<string, unknown> | null
      return {
        label: String(value?.label ?? ""),
        description: value?.description ? String(value.description) : undefined,
      }
    })
    .filter((option) => option.label)
  if (!requestId || !question || options.length === 0) {
    return null
  }
  const partSession = pick(part, "sessionId")
  if (partSession && partSession !== sessionId) {
    return null
  }
  return {
    requestId: String(requestId),
    sessionId: partSession ? String(partSession) : sessionId,
    question: String(question),
    options,
    allowCustom: part.allowCustom !== false && metadata.allowCustom !== false,
  }
}

// Old AIView Us(): parse `permission.asked` into a pending permission card.
function parsePermission(
  part: Record<string, unknown>,
  sessionId: string
): AIPermission | null {
  const requestId = pick(part, "requestId", "permissionId", "id")
  if (!requestId) {
    return null
  }
  const partSession = pick(part, "sessionId")
  if (partSession && partSession !== sessionId) {
    return null
  }
  return {
    requestId: String(requestId),
    sessionId: partSession ? String(partSession) : sessionId,
    permission: String(pick(part, "permission") ?? "tool"),
    patterns: Array.isArray(part.patterns)
      ? part.patterns.map((value) => String(value))
      : [],
    always: Array.isArray(part.always)
      ? part.always.map((value) => String(value))
      : [],
    metadata: metadataOf(part),
  }
}

// Old AIView B()/Ul(): parse tool.* events into a tool-call card.
function parseTool(
  event: string,
  part: Record<string, unknown>
): AIToolCall | null {
  const id = pick(part, "toolCallId", "callId", "id", "partId")
  if (!id) {
    return null
  }
  const status: AIToolCall["status"] =
    event === "tool.success"
      ? "completed"
      : event === "tool.failed"
        ? "error"
        : event === "tool.progress"
          ? "running"
          : "pending"
  return {
    id: String(id),
    name: String(
      pick(part, "toolName", "tool", "name", "permission") ?? "tool"
    ),
    status,
    message: String(pick(part, "message", "status", "summary") ?? status),
    input: part.input ?? part.arguments ?? part.params ?? part.command ?? null,
    output: String(pick(part, "output", "stdout", "result") ?? ""),
    error: String(pick(part, "error", "stderr") ?? ""),
    updatedAt: new Date().toISOString(),
  }
}

type AiStreamOptions = {
  uuid: string
  sessionId: string
  token?: string
}

/**
 * Client-side mirror of the old AIView event stream: typewriter text plus the
 * interactive cards (ask_user question, permission request) and tool-call
 * progress cards. The REST API only accepts the prompt; all of these arrive
 * as events over the AI WebSocket.
 */
export function useAiStream({ uuid, sessionId, token }: AiStreamOptions) {
  const [text, setText] = useState("")
  const [isStreaming, setIsStreaming] = useState(false)
  const [pendingQuestion, setPendingQuestion] = useState<AIQuestion | null>(null)
  const [pendingPermission, setPendingPermission] =
    useState<AIPermission | null>(null)
  const [toolCalls, setToolCalls] = useState<AIToolCall[]>([])
  const bufferRef = useRef("")
  const frameRef = useRef<number | null>(null)
  const socketRef = useRef<WebSocket | null>(null)

  // Old AIView answers questions/permissions over the same WS with a
  // `permission.reply` event carrying the requestId and the chosen reply.
  function answerPermission(
    requestId: string,
    reply: string,
    answerSession?: string
  ) {
    const socket = socketRef.current
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return false
    }
    socket.send(
      JSON.stringify({
        event: "permission.reply",
        data: {
          requestId,
          sessionId: answerSession ?? sessionId,
          reply,
          message: reply,
        },
      })
    )
    setPendingQuestion((current) =>
      current?.requestId === requestId ? null : current
    )
    setPendingPermission((current) =>
      current?.requestId === requestId ? null : current
    )
    return true
  }

  function answerQuestion(question: AIQuestion, reply: string) {
    return answerPermission(question.requestId, reply, question.sessionId)
  }

  function reset() {
    bufferRef.current = ""
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
    setText("")
    setIsStreaming(false)
    setPendingQuestion(null)
    setPendingPermission(null)
    setToolCalls([])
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
      socketRef.current = socket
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

      if (name === "question.asked") {
        const question = parseQuestion(part, sessionId)
        if (question) {
          setPendingQuestion(question)
        }
        return
      }

      if (name === "permission.asked") {
        const permission = parsePermission(part, sessionId)
        if (permission) {
          setPendingPermission(permission)
        }
        return
      }

      if (name === "permission.replied") {
        const requestId = pick(part, "requestId", "permissionId")
        if (requestId) {
          setPendingPermission((current) =>
            current?.requestId === requestId ? null : current
          )
          setPendingQuestion((current) =>
            current?.requestId === requestId ? null : current
          )
        }
        return
      }

      if (
        name === "tool.called" ||
        name === "tool.progress" ||
        name === "tool.success" ||
        name === "tool.failed"
      ) {
        const call = parseTool(name, part)
        if (call) {
          setToolCalls((calls) => {
            const index = calls.findIndex((item) => item.id === call.id)
            if (index === -1) {
              return [...calls, call]
            }
            const next = [...calls]
            next[index] = call
            return next
          })
        }
        return
      }

      if (name === "ai:session_status") {
        const status = part.status ?? part.state
        if (status === "idle") {
          setIsStreaming(false)
          // Old AIView finishStreamingItems(): a finished session closes every
          // still-open tool (notably ask_user), which never emits its own
          // tool.success after the user answers. Without this it stays "running".
          setToolCalls((calls) =>
            calls.map((item) =>
              item.status === "pending" || item.status === "running"
                ? { ...item, status: "completed" }
                : item
            )
          )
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
      socketRef.current = null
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

  return {
    text,
    isStreaming,
    reset,
    pendingQuestion,
    pendingPermission,
    toolCalls,
    answerQuestion,
    answerPermission,
  }
}
