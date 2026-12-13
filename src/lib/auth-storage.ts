export type Session = {
  accessToken: string
  refreshToken: string | null
}

type StoredAuth = {
  accessToken?: string
  refreshToken?: string
  state?: {
    accessToken?: string
    refreshToken?: string
  }
}

const STORAGE_KEY = "auth"
const listeners = new Set<(session: Session | null) => void>()

export function readSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return null
    }

    const stored = JSON.parse(raw) as StoredAuth
    const accessToken = stored.accessToken || stored.state?.accessToken || ""
    const refreshToken =
      stored.refreshToken || stored.state?.refreshToken || null

    return accessToken ? { accessToken, refreshToken } : null
  } catch {
    return null
  }
}

export function writeSession(session: Session) {
  const stored: StoredAuth = {
    accessToken: session.accessToken,
    refreshToken: session.refreshToken ?? undefined,
    state: {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken ?? undefined,
    },
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
  emit(session)
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY)
  emit(null)
}

export function subscribeSession(listener: (session: Session | null) => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function emit(session: Session | null) {
  for (const listener of listeners) {
    listener(session)
  }
}
