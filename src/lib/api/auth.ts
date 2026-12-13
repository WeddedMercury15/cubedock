import { api } from "./client"
import type { AuthTokens, User } from "./types"

export type LoginPayload = {
  username: string
  password: string
  smsCode?: string
}

export type RegisterPayload = {
  phone: string
  code: string
  password: string
  inviteCode?: string
  agreementAccepted: boolean
}

export type PasswordResetConfirmPayload = {
  phone: string
  code: string
  password: string
}

export type OAuthProvider = {
  provider: string
  displayName?: string
}

export type OAuthCompleteResponse = {
  status: "ok" | "bound" | "bindRequired" | "smsRequired" | string
  access?: string
  refresh?: string
  bindTicket?: string
  nickname?: string
  avatarUrl?: string
  ticket?: string
  phoneMask?: string
  code?: string
}

export type OAuthBindPayload = {
  bindTicket: string
  username: string
  password: string
  smsCode?: string
}

export const authApi = {
  login: (payload: LoginPayload) =>
    api.post<AuthTokens>("/api/client/auth/login/", payload, { auth: false }),
  register: (payload: RegisterPayload) =>
    api.post<AuthTokens>("/api/client/auth/register/", payload, { auth: false }),
  sendRegisterSms: (phone: string) =>
    api.post<unknown>("/api/client/auth/register/sms/", { phone }, { auth: false }),
  sendPasswordResetSms: (phone: string) =>
    api.post<unknown>(
      "/api/client/auth/password-reset/",
      { phone },
      { auth: false }
    ),
  confirmPasswordReset: (payload: PasswordResetConfirmPayload) =>
    api.post<unknown>("/api/client/auth/password-reset/confirm/", payload, {
      auth: false,
    }),
  oauthProviders: () =>
    api.get<{ providers: OAuthProvider[] }>(
      "/api/client/auth/oauth/providers/",
      { auth: false }
    ),
  oauthAuthorize: (provider: string, intent = "login") =>
    api.get<{ authorizeUrl?: string }>(
      `/api/client/auth/oauth/${encodeURIComponent(provider)}/authorize/`,
      { auth: false, query: { intent } }
    ),
  oauthComplete: (provider: string, code: string, state: string) =>
    api.post<OAuthCompleteResponse>(
      `/api/client/auth/oauth/${encodeURIComponent(provider)}/complete/`,
      { code, state },
      { auth: false }
    ),
  oauthBindLogin: (payload: OAuthBindPayload) =>
    api.post<AuthTokens>(
      "/api/client/auth/oauth/bind-login/",
      payload,
      { auth: false }
    ),
  oauthSmsLogin: (ticket: string, code: string) =>
    api.post<AuthTokens>(
      "/api/client/auth/oauth/sms-login/",
      { ticket, code },
      { auth: false }
    ),
  session: () => api.get<User>("/api/client/auth/"),
  logout: (refreshToken?: string | null) =>
    api.post<unknown>("/api/client/auth/logout/", refreshToken ? { refresh: refreshToken } : {}),
}
