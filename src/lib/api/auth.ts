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
  session: () => api.get<User>("/api/client/auth/"),
  logout: (refreshToken?: string | null) =>
    api.post<unknown>("/api/client/auth/logout/", refreshToken ? { refresh: refreshToken } : {}),
}
