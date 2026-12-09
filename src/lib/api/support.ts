import { api, requestBlob } from "./client"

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
  create: (payload: TicketCreatePayload, image?: File | null) => {
    if (!image) {
      return api.post<Ticket>("/api/client/tickets/", payload)
    }
    const form = new FormData()
    form.append("subject", payload.subject)
    form.append("category", payload.category)
    form.append("body", payload.body)
    if (payload.source) {
      form.append("source", payload.source)
    }
    if (payload.serverId) {
      form.append("server_id", payload.serverId)
    }
    form.append("image", image)
    return api.postForm<Ticket>("/api/client/tickets/", form)
  },
  reply: (id: string, body: string, image?: File | null) => {
    if (!image) {
      return api.post<unknown>(
        `/api/client/tickets/${encodeURIComponent(id)}/reply/`,
        { body }
      )
    }
    const form = new FormData()
    form.append("body", body)
    form.append("image", image)
    return api.postForm<unknown>(
      `/api/client/tickets/${encodeURIComponent(id)}/reply/`,
      form
    )
  },
  messageImage: async (ticketId: string, messageId: string) => {
    const blob = await requestBlob(
      `/api/client/tickets/${encodeURIComponent(ticketId)}/messages/${encodeURIComponent(messageId)}/image/`
    )
    return URL.createObjectURL(blob)
  },
  close: (id: string) =>
    api.post<unknown>(`/api/client/tickets/${encodeURIComponent(id)}/close/`),
}
