import { api } from "./client"
import type { Notification, NotificationListResponse, User } from "./types"

export const accountApi = {
  me: () => api.get<User>("/api/client/account/"),
  update: (payload: Partial<Pick<User, "displayName" | "email">>) =>
    api.patch<User>("/api/client/account/", payload),
  changePassword: (payload: {
    currentPassword: string
    newPassword: string
    confirmPassword: string
  }) => api.post<unknown>("/api/client/account/password/", payload),
  notifications: (query?: { limit?: number; offset?: number }) =>
    api.get<NotificationListResponse>("/api/client/account/notifications/", {
      query,
    }),
  markNotificationRead: (id: string) =>
    api.post<unknown>(
      `/api/client/account/notifications/${encodeURIComponent(id)}/mark-read/`
    ),
  markAllNotificationsRead: () =>
    api.post<unknown>("/api/client/account/notifications/mark-all-read/"),
  clearNotifications: () =>
    api.post<unknown>("/api/client/account/notifications/clear/"),
  deleteNotification: (id: string) =>
    api.delete<unknown>(
      `/api/client/account/notifications/${encodeURIComponent(id)}/`
    ),
}

export type { Notification }
