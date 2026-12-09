import { api } from "./client"

export type TicketMessage = {
  id: string
  body?: string
  authorType?: string
  authorName?: string
  createdAt?: string
  hasImage?: boolean
}

export type Ticket = {
  id: string
  number?: string | number
  subject: string
  category?: string
  status?: string
  createdAt?: string
  lastReplyAt?: string
  hasUnreadReply?: boolean
  serverId?: string
  serverName?: string
  messages?: TicketMessage[]
}

export type TicketListResponse = {
  results: Ticket[]
  count: number
  limit?: number
  offset?: number
}

export type TicketCreatePayload = {
  subject: string
  category: string
  body: string
  source?: string
  serverId?: string | null
}

export const supportApi = {
  list: (query?: {
    statusIn?: string[]
    q?: string
    limit?: number
    offset?: number
  }) =>
    api.get<TicketListResponse>("/api/client/tickets/", {
      query: {
        q: query?.q,
        limit: query?.limit ?? 50,
        offset: query?.offset,
        status__in: query?.statusIn?.length
          ? query.statusIn.join(",")
          : undefined,
      },
    }),
  unreadSummary: () =>
    api.get<Record<string, unknown>>("/api/client/tickets/unread_summary/"),
  get: (id: string) =>
    api.get<Ticket>(`/api/client/tickets/${encodeURIComponent(id)}/`),
  create: (payload: TicketCreatePayload) =>
    api.post<Ticket>("/api/client/tickets/", payload),
  reply: (id: string, body: string) =>
    api.post<unknown>(
      `/api/client/tickets/${encodeURIComponent(id)}/reply/`,
      { body }
    ),
  close: (id: string) =>
    api.post<unknown>(
      `/api/client/tickets/${encodeURIComponent(id)}/close/`
    ),
}
