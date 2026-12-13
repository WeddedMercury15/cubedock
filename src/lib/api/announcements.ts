import { api } from "./client"

export type ClientAnnouncement = {
  id: string
  title: string
  body?: string
  createdAt?: string
  isRead?: boolean
  pinned?: boolean
  priority?: number
}

export type AnnouncementListResponse = {
  results: ClientAnnouncement[]
  unreadCount?: number
}

export const announcementsApi = {
  list: (unreadOnly = false) =>
    api.get<AnnouncementListResponse>("/api/client/announcements/", {
      query: unreadOnly ? { unread: true } : undefined,
    }),
  markRead: (id?: string) =>
    api.post<unknown>(
      "/api/client/announcements/mark-read/",
      id ? { announcementId: id } : {}
    ),
}
