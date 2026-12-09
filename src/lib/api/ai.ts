import { api } from "./client"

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
  content?: unknown
  text?: string
  createdAt?: string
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
}
