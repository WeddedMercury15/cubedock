import { API_BASE, api } from "./client"

export type AISession = {
  id: string
  title?: string
  summary?: string
  status?: string
  modelAlias?: string
  archivedAt?: string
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
  id?: string
  name?: string
  toolName?: string
  tool?: string
  tool_name?: string
  permission?: string
  input?: unknown
  toolUseId?: string
  isError?: boolean
  content?: string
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
  tool?: AIToolCall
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

export type AIQuestionOption = {
  label: string
  description?: string
}

export type AIQuestion = {
  requestId: string
  sessionId?: string
  question: string
  options: AIQuestionOption[]
  allowCustom: boolean
}

export type AISessionToken = {
  token: string
  expiresAt?: string
  permissions?: string[]
}

export type AIModelTier = {
  alias: string
  key?: string
  label?: string
  description?: string
  remaining?: number
  quota?: number
  weight?: number
}

export type AIUsage = {
  remainingAu?: number
  accountBalanceAu?: number
  heldAu?: number
  monthlyRemainingAu?: number
  permanentAu?: number
  referenceAu?: number
  requestCount?: number
  totalTokens?: number
  modelTiers?: AIModelTier[]
}

export type AIEscalation = {
  id: string
  status?: string
  reason?: string
  tried?: string
  ticketNumber?: string
  createdAt?: string
}

export type AITopupPack = {
  id: string
  tokens?: number
  price?: string | number
  firstPurchaseOnly?: boolean
}

export type AITopupPackList = {
  packs?: AITopupPack[]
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
  updateSession: (
    uuid: string,
    id: string,
    body: { modelAlias?: string; title?: string; archived?: boolean }
  ) =>
    api.patch<AISession>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sessions/${encodeURIComponent(id)}/`,
      body
    ),
  abort: (uuid: string, id: string, token: string) =>
    agentAIRequest(uuid, `/ai/sessions/${encodeURIComponent(id)}/abort`, token, {
      method: "POST",
    }),
  escalations: (uuid: string, id: string) =>
    api.get<AIEscalation[]>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sessions/${encodeURIComponent(id)}/escalation/`
    ),
  confirmEscalation: (
    uuid: string,
    id: string,
    escalationId: string,
    body: { reason?: string } = {}
  ) =>
    api.post<{ ticketNumber?: string }>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sessions/${encodeURIComponent(id)}/escalation/${encodeURIComponent(escalationId)}/confirm/`,
      body
    ),
  dismissEscalation: (uuid: string, id: string, escalationId: string) =>
    api.post<unknown>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/sessions/${encodeURIComponent(id)}/escalation/${encodeURIComponent(escalationId)}/dismiss/`,
      {}
    ),
  usage: (uuid: string) =>
    api.get<AIUsage>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/usage/`
    ),
  transcribeAudio: (uuid: string, blob: Blob) => {
    const form = new FormData()
    form.append("audio", blob, "voice-input.webm")
    return api.postForm<{ text?: string }>(
      `/api/client/servers/${encodeURIComponent(uuid)}/ai/audio/transcriptions/`,
      form,
      { signal: AbortSignal.timeout(90_000) }
    )
  },
  topupPacks: () => api.get<AITopupPackList>("/api/client/ai-token-topups/"),
  purchaseTopup: (packId: string) =>
    api.post<unknown>("/api/client/ai-token-topups/", {
      packId,
      paymentMethod: "wallet",
    }),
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
