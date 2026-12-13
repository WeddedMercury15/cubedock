import { api, requestBlob } from "./client"
import type { Notification, NotificationListResponse, User } from "./types"

export type SocialAccount = {
  provider: string
  displayName?: string
  nickname?: string
  avatarUrl?: string
  bound?: boolean
  boundAt?: string
}

export type NotificationChannel = {
  id: string
  name?: string
  type?: string
  endpoint?: string
  secret?: string
  enabled?: boolean
  events?: string[]
  onebotTargetType?: string
  onebotTargetId?: string
  createdAt?: string
}

export type NotificationQuery = {
  q?: string
  unread?: boolean
  severity?: string
  type?: string
  server?: string
  limit?: number
  offset?: number
}

export type MembershipLevel = {
  level: number
  name: string
  unlockSpend?: string | number
  renewalDiscountPercent?: number
  discountPercent?: number
  pointsMultiplier?: number
}

export type MembershipLedgerEntry = {
  id: string
  type?: string
  amount?: number
  points?: number
  description?: string
  createdAt?: string
}

export type MembershipInfo = {
  enabled?: boolean
  profile?: {
    level?: number
    levelName?: string
    renewalDiscountPercent?: number
    pointsBalance?: number
    pointsRate?: number
    pointsMultiplier?: number
    progressPercent?: number
    totalSpend?: string | number
    nextLevel?: {
      name?: string
      remainingSpend?: string | number
    }
  }
  levels?: MembershipLevel[]
  ledger?: MembershipLedgerEntry[]
  redeemPointsPerYuan?: number
}

export type ReferralSummary = {
  enabled?: boolean
  code?: string
  inviteLink?: string
  invitePath?: string
  codeChangeLockedUntil?: string
  codeChangeAvailableAt?: string
  codeChangeDays?: number
  wallet?: {
    promoBalance?: string | number
  }
  totals?: {
    inviteCount?: number
    totalCommission?: string | number
    totalSales?: string | number
    clickCount?: number
  }
  tier?: {
    level?: number
    name?: string
    firstPaymentRate?: number
    renewalRate?: number
  }
}

export type ReferralInvitee = {
  id?: string
  invitee?: string
  username?: string
  status?: string
  source?: string
  totalCommission?: string | number
  totalConsumption?: string | number
  registeredAt?: string
  createdAt?: string
}

export type ReferralEvent = {
  id?: string
  type?: string
  amount?: string | number
  createdAt?: string
}

export const accountApi = {
  me: () => api.get<User>("/api/client/account/"),
  update: (payload: {
    username?: string
    language?: string
    smsNotificationsEnabled?: boolean
  }) => api.patch<User>("/api/client/account/", payload),
  avatar: async () => {
    const blob = await requestBlob("/api/client/account/avatar/")
    return URL.createObjectURL(blob)
  },
  uploadAvatar: (file: File) => {
    const form = new FormData()
    form.append("avatar", file)
    return api.upload<{ hasAvatar?: boolean }>(
      "/api/client/account/avatar/",
      form
    )
  },
  removeAvatar: () =>
    api.delete<{ hasAvatar?: boolean }>("/api/client/account/avatar/"),
  sendPhoneCode: () =>
    api.post<{ phoneMask?: string; code?: string; retryAfter?: number }>(
      "/api/client/account/phone/sms/current/"
    ),
  sendNewPhoneCode: (newPhone: string) =>
    api.post<{ phoneMask?: string; code?: string; retryAfter?: number }>(
      "/api/client/account/phone/sms/new/",
      { newPhone }
    ),
  changePhone: (payload: {
    currentSmsCode?: string
    newPhone: string
    newSmsCode: string
  }) => api.post<{ phone?: string }>("/api/client/account/phone/", payload),
  sendPasswordSms: () =>
    api.post<{ phoneMask?: string; code?: string; retryAfter?: number }>(
      "/api/client/account/password/sms/"
    ),
  changePassword: (payload: {
    currentPassword?: string
    smsCode?: string
    newPassword: string
    confirmPassword: string
  }) => api.post<unknown>("/api/client/account/password/", payload),
  notifications: (query?: NotificationQuery) =>
    api.get<NotificationListResponse>("/api/client/account/notifications/", {
      query: query as Record<string, string | number | boolean | undefined>,
    }),
  notification: (id: string) =>
    api.get<Notification>(
      `/api/client/account/notifications/${encodeURIComponent(id)}/`
    ),
  notificationsSummary: () =>
    api.get<{ unreadCount?: number; unread?: number }>(
      "/api/client/account/notifications/summary/"
    ),
  updateNotification: (id: string, payload: { isRead?: boolean }) =>
    api.patch<Notification>(
      `/api/client/account/notifications/${encodeURIComponent(id)}/`,
      payload
    ),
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
  notificationChannels: () =>
    api.get<{ results: NotificationChannel[] }>(
      "/api/client/account/notification-channels/"
    ),
  createNotificationChannel: (
    payload: Partial<NotificationChannel> & {
      name: string
      type: string
      endpoint: string
    }
  ) =>
    api.post<NotificationChannel>(
      "/api/client/account/notification-channels/",
      payload
    ),
  updateNotificationChannel: (
    id: string,
    payload: Partial<NotificationChannel>
  ) =>
    api.patch<NotificationChannel>(
      `/api/client/account/notification-channels/${encodeURIComponent(id)}/`,
      payload
    ),
  deleteNotificationChannel: (id: string) =>
    api.delete<unknown>(
      `/api/client/account/notification-channels/${encodeURIComponent(id)}/`
    ),
  testNotificationChannel: (id: string) =>
    api.post<unknown>(
      `/api/client/account/notification-channels/${encodeURIComponent(id)}/test/`
    ),
  social: () =>
    api.get<{ accounts: SocialAccount[] }>("/api/client/account/social/"),
  unbindSocial: (provider: string) =>
    api.delete<unknown>(
      `/api/client/account/social/${encodeURIComponent(provider)}/`
    ),
  membership: () => api.get<MembershipInfo>("/api/client/membership/"),
  redeemPoints: (points: number) =>
    api.post<{ creditedAmount?: string | number }>(
      "/api/client/membership/redeem/",
      { points }
    ),
  referralSummary: () =>
    api.get<ReferralSummary>("/api/client/referrals/summary/"),
  referralInvitees: () =>
    api.get<{ results?: ReferralInvitee[] }>(
      "/api/client/referrals/invitees/",
      {
        query: { limit: 20 },
      }
    ),
  referralEvents: () =>
    api.get<{ results?: ReferralEvent[] }>("/api/client/referrals/events/", {
      query: { limit: 20 },
    }),
  referralWithdrawals: () =>
    api.get<{ results?: Array<Record<string, unknown>> }>(
      "/api/client/referrals/withdrawals/",
      { query: { limit: 20 } }
    ),
  submitReferralWithdrawal: (payload: {
    amount: string
    channel: string
    realName: string
    idNumber: string
    payeeInfo: string
    sensitiveConsent: boolean
  }) => api.post<unknown>("/api/client/referrals/withdrawals/", payload),
  updateReferralCode: (code: string) =>
    api.put<unknown>("/api/client/referrals/code/", { code }),
  transferReferralBalance: (amount: string | number) =>
    api.post<unknown>("/api/client/referrals/transfer/", { amount }),
}

export type { Notification }
