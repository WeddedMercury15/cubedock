import { create } from "zustand"

import { accountApi } from "@/lib/api/account"
import { authApi, type RegisterPayload } from "@/lib/api/auth"
import type { AuthTokens, User } from "@/lib/api/types"
import {
  clearSession,
  readSession,
  subscribeSession,
  writeSession,
  type Session,
} from "@/lib/auth-storage"

type AuthState = {
  session: Session | null
  user: User | null
  status: "loading" | "authenticated" | "guest"
  login: (
    username: string,
    password: string,
    smsCode?: string
  ) => Promise<User | null>
  register: (payload: RegisterPayload) => Promise<User | null>
  adoptSession: (tokens: AuthTokens) => Promise<User | null>
  loadUser: () => Promise<User | null>
  setUser: (user: User) => void
  logout: () => Promise<void>
}

const initialSession = readSession()

export const useAuthStore = create<AuthState>((set, get) => ({
  session: initialSession,
  user: null,
  status: initialSession ? "loading" : "guest",
  login: async (username, password, smsCode) => {
    const tokens = await authApi.login({
      username,
      password,
      ...(smsCode ? { smsCode } : {}),
    })
    const session: Session = {
      accessToken: tokens.access,
      refreshToken: tokens.refresh ?? null,
    }
    writeSession(session)
    let user: User | null = null
    try {
      user = await accountApi.me()
    } catch {
      user = null
    }
    set({ user, status: "authenticated" })
    return user
  },
  register: async (payload) => {
    const tokens = await authApi.register(payload)
    if (!tokens?.access) {
      return null
    }

    writeSession({
      accessToken: tokens.access,
      refreshToken: tokens.refresh ?? null,
    })
    let user: User | null = null
    try {
      user = await accountApi.me()
    } catch {
      user = null
    }
    set({ user, status: "authenticated" })
    return user
  },
  adoptSession: async (tokens) => {
    writeSession({
      accessToken: tokens.access,
      refreshToken: tokens.refresh ?? null,
    })
    let user: User | null = null
    try {
      user = await accountApi.me()
    } catch {
      user = null
    }
    set({ user, status: "authenticated" })
    return user
  },
  loadUser: async () => {
    if (!get().session) {
      set({ status: "guest", user: null })
      return null
    }

    try {
      const user = await accountApi.me()
      set({ user, status: "authenticated" })
      return user
    } catch {
      set({ user: null, status: "guest" })
      return null
    }
  },
  setUser: (user) => set({ user, status: "authenticated" }),
  logout: async () => {
    const refreshToken = get().session?.refreshToken
    try {
      await authApi.logout(refreshToken)
    } catch {
      // Ignore revocation failures; local session is cleared anyway.
    }
    clearSession()
    set({ session: null, user: null, status: "guest" })
  },
}))

subscribeSession((session) => {
  useAuthStore.setState({
    session,
    status: session ? useAuthStore.getState().status : "guest",
    user: session ? useAuthStore.getState().user : null,
  })
})
