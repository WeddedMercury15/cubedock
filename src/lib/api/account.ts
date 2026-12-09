import { api } from "./client"
import type { Notification, NotificationListResponse, User } from "./types"

export type SocialAccount = {
  provider: string
  displayName?: string
  nickname?: string
  avatarUrl?: string
  bound?: boolean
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
  notificationsSummary: () =>
    api.get<{ unreadCount?: number; unread?: number }>(
      "/api/client/account/notifications/summary/"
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
  social: () => api.get<{ accounts: SocialAccount[] }>("/api/client/account/social/"),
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
  referralSummary: () => api.get<ReferralSummary>("/api/client/referrals/summary/"),
  referralInvitees: () =>
    api.get<{ results?: ReferralInvitee[] }>("/api/client/referrals/invitees/", {
      query: { limit: 20 },
    }),
  referralEvents: () =>
    api.get<{ results?: ReferralEvent[] }>("/api/client/referrals/events/", {
      query: { limit: 20 },
    }),
  updateReferralCode: (code: string) =>
    api.put<unknown>("/api/client/referrals/code/", { code }),
  transferReferralBalance: (amount: string | number) =>
    api.post<unknown>("/api/client/referrals/transfer/", { amount }),
}

export type { Notification }
