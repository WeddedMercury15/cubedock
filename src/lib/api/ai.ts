import { API_BASE, api } from "./client"

export type AISession = {
  id: string
  title?: string
  summary?: string
  status?: string
  modelAlias?: string
  createdAt?: string
  updatedAt?: string
}

type AISessionListResponse = {
  results: AISession[]
  count: number
  limit?: number
  offset?: number
}

export type AIMessageBlock = {
  type?: string
  text?: string
  output?: string
  message?: string
}

export type AIMessage = {
  id?: string
  role?: string
  blocks?: AIMessageBlock[]
  parts?: AIMessageBlock[]
  content?: unknown
  text?: string
  time?: string
  createdAt?: string
}

export type AISessionToken = {
  token: string
  expiresAt?: string
  permissions?: string[]
}

async function readAgentError(response: Response) {
  try {
    const body = (await response.json()) as {
      detail?: unknown
      message?: unknown
      error?: unknown
    }
    const detail = body?.detail ?? body?.message ?? body?.error
    if (typeof detail === "string") {
      return detail
    }
    if (detail && typeof detail === "object") {
      const record = detail as Record<string, unknown>
      const message = record.message ?? record.detail
      if (typeof message === "string") {
        return message
      }
    }
  } catch {
    // ignore invalid error body
  }
  return response.statusText || "Request failed"
}

async function agentAIRequest<T>(
  uuid: string,
  path: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(
    `${API_BASE}/server/${encodeURIComponent(uuid)}/api${path}`,
    {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        Authorization: `Bearer ${token}`,
      },
    }
  )
  if (!response.ok) {
    throw new Error(await readAgentError(response))
  }
  if (response.status === 204) {
    return undefined as T
  }
  const text = await response.text()
  if (!text) {
    return undefined as T
  }
  try {
    return JSON.parse(text) as T
  } catch {
    return text as T
  }
}

export const aiApi = {
  sessions: (uuid: string) =>
    api.get<AISessionListResponse>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sessions/`,
      { query: { limit: 50 } }
    ),
  messages: (uuid: string, id: string) =>
    api.get<AIMessage[]>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sessions/${encodeURIComponent(id)}/messages/`
    ),
  token: (uuid: string, id: string) =>
    api.get<AISessionToken>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sessions/${encodeURIComponent(id)}/token/`
    ),
  agentMessages: async (uuid: string, id: string, token: string) => {
    const data = await agentAIRequest<AIMessage[] | { messages?: AIMessage[] }>(
      uuid,
      `/ai/sessions/${encodeURIComponent(id)}/messages`,
      token
    )
    return Array.isArray(data) ? data : (data.messages ?? [])
  },
  prompt: (
    uuid: string,
    id: string,
    token: string,
    body: {
      text: string
      model?: string
      images?: { mediaType: string; data: string }[]
    }
  ) =>
    agentAIRequest<unknown>(
      uuid,
      `/ai/sessions/${encodeURIComponent(id)}/prompt-async`,
      token,
      {
        method: "POST",
        body: JSON.stringify({
          text: body.text,
          model: body.model || undefined,
          images: body.images ?? [],
        }),
      }
    ),
  createSession: (uuid: string) =>
    api.post<AISession>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sessions/`,
      {}
    ),
  sendMessage: (uuid: string, id: string, content: string, position: number) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sessions/${encodeURIComponent(id)}/messages/`,
      {
        clientMessageId: `chat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        role: "user",
        kind: "text",
        text: content,
        images: [],
        tool: {},
        streaming: false,
        position,
      }
    ),
  deleteSession: (uuid: string, id: string) =>
    api.delete<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sessions/${encodeURIComponent(id)}/`
    ),
  completeSession: (uuid: string, id: string, summary: string) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sessions/${encodeURIComponent(id)}/complete/`,
      { summary }
    ),
  failSession: (uuid: string, id: string, reason: string) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sessions/${encodeURIComponent(id)}/fail/`,
      { reason }
    ),
  rollbackSession: (uuid: string, id: string, reason: string) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sessions/${encodeURIComponent(id)}/rollback/`,
      { reason }
    ),
  usage: (uuid: string) =>
    api.get<Record<string, unknown>>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/usage/`
    ),
  sqlAssist: (
    uuid: string,
    body: {
      prompt: string
      schema?: string
      locale?: string
      failedSql?: string
      errorMessage?: string
    }
  ) =>
    api.post<{ sql?: string; explanation?: string }>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sql-assist/`,
      body
    ),
}
