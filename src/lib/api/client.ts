import {
  clearSession,
  readSession,
  writeSession,
  type Session,
} from "@/lib/auth-storage"

type QueryValue = string | number | boolean | null | undefined

export type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"
  body?: unknown
  query?: Record<string, QueryValue>
  auth?: boolean
  headers?: Record<string, string>
  signal?: AbortSignal
}

export class ApiError extends Error {
  status: number
  code?: string
  detail?: unknown
  requestId?: string

  constructor(
    status: number,
    message: string,
    code?: string,
    detail?: unknown,
    requestId?: string
  ) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.code = code
    this.detail = detail
    this.requestId = requestId
  }
}

// Preview deployments talk to the stable API on cubedock.cn.
const PREVIEW_API_BASE: Record<string, string> = {
  "beta.cubedock.cn": "https://cubedock.cn",
}

export const API_BASE =
  import.meta.env.VITE_API_BASE ??
  PREVIEW_API_BASE[window.location.hostname] ??
  ""

// Backend-served assets (game covers, uploads) come back as root-relative paths.
export function assetUrl(path?: string | null) {
  if (!path) {
    return path ?? ""
  }
  if (/^(https?:|data:|blob:)/.test(path)) {
    return path
  }
  return API_BASE + path
}

let refreshPromise: Promise<Session | null> | null = null

export function readLanguage() {
  try {
    const stored = localStorage.getItem("ui")
    const language = stored ? JSON.parse(stored)?.language : undefined
    return String(language ?? "").startsWith("en") ? "en" : "zh-Hans"
  } catch {
    return "zh-Hans"
  }
}

function buildUrl(path: string, query?: Record<string, QueryValue>) {
  const url = path.startsWith("http")
    ? new URL(path)
    : new URL(API_BASE + path, window.location.origin)

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value))
      }
    }
  }

  return url.toString()
}

function firstFieldError(body: unknown) {
  if (!body || typeof body !== "object") {
    return null
  }

  for (const value of Object.values(body)) {
    if (Array.isArray(value) && typeof value[0] === "string") {
      return value[0]
    }
    if (typeof value === "string") {
      return value
    }
  }

  return null
}

async function toApiError(response: Response) {
  let body: unknown = null
  try {
    body = await response.json()
  } catch {
    body = null
  }

  const error = (
    body as { error?: { code?: string; message?: string; detail?: unknown } }
  )?.error
  const message =
    error?.message ??
    firstFieldError(body) ??
    response.statusText ??
    "Request failed"

  return new ApiError(
    response.status,
    message,
    error?.code,
    error?.detail ?? body,
    (body as { requestId?: string })?.requestId
  )
}

function redirectToLogin() {
  const { pathname, search } = window.location
  if (pathname.startsWith("/login")) {
    return
  }
  const redirect = encodeURIComponent(pathname + search)
  window.location.assign(`/login?redirect=${redirect}`)
}

function isOAuthClientAuthPath(path: string) {
  return /\/api\/client\/auth\/oauth\/[^/]+\/(authorize|complete)\/?$/.test(path)
}

async function refreshSession(): Promise<Session | null> {
  const session = readSession()
  if (!session?.refreshToken) {
    return null
  }

  if (!refreshPromise) {
    refreshPromise = request<{ access: string; refresh?: string }>(
      "/api/client/auth/refresh/",
      {
        method: "POST",
        body: { refresh: session.refreshToken },
        auth: false,
      }
    )
      .then((data) => {
        const next: Session = {
          accessToken: data.access,
          refreshToken: data.refresh ?? session.refreshToken,
        }
        writeSession(next)
        return next
      })
      .catch(() => {
        clearSession()
        return null
      })
      .finally(() => {
        refreshPromise = null
      })
  }

  return refreshPromise
}

async function execute(
  path: string,
  options: RequestOptions,
  token: string | null
) {
  const { method = "GET", body, query, auth = true, headers, signal } = options

  const isFormData = body instanceof FormData

  return fetch(buildUrl(path, query), {
    method: method === "PATCH" ? "POST" : method,
    headers: {
      Accept: "application/json",
      "Accept-Language": readLanguage(),
      ...(body !== undefined && !isFormData
        ? { "Content-Type": "application/json" }
        : {}),
      ...(method === "PATCH" ? { "X-HTTP-Method-Override": "PATCH" } : {}),
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body:
      body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    signal: signal ?? AbortSignal.timeout(30_000),
  })
}

export async function request<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { auth = true } = options
  const session = auth ? readSession() : null
  let response = await execute(path, options, session?.accessToken ?? null)

  if (
    response.status === 401 &&
    auth &&
    !isOAuthClientAuthPath(path) &&
    !path.includes("/auth/refresh/")
  ) {
    const refreshed = await refreshSession()
    if (refreshed) {
      response = await execute(path, options, refreshed.accessToken)
    } else {
      clearSession()
      redirectToLogin()
    }
  }

  if (!response.ok) {
    throw await toApiError(response)
  }

  if (response.status === 204) {
    return undefined as T
  }

  const contentType = response.headers.get("content-type") ?? ""
  if (contentType.includes("application/json")) {
    return (await response.json()) as T
  }

  // A static host without an API proxy answers /api/* with index.html.
  if (contentType.includes("text/html")) {
    throw new ApiError(
      response.status,
      "接口返回了 HTML，通常是部署环境没有把 /api 代理到后端。",
      "API_NOT_PROXIED"
    )
  }

  return (await response.text()) as T
}

export async function requestBlob(path: string): Promise<Blob> {
  let response = await execute(
    path,
    { method: "GET" },
    readSession()?.accessToken ?? null
  )

  if (response.status === 401) {
    const refreshed = await refreshSession()
    if (!refreshed) {
      clearSession()
      redirectToLogin()
    } else {
      response = await execute(path, { method: "GET" }, refreshed.accessToken)
    }
  }

  if (!response.ok) {
    throw await toApiError(response)
  }

  return response.blob()
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "GET" }),
  post: <T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, "method" | "body">
  ) => request<T>(path, { ...options, method: "POST", body }),
  postForm: <T>(
    path: string,
    form: FormData,
    options?: Omit<RequestOptions, "method" | "body">
  ) => request<T>(path, { ...options, method: "POST", body: form }),
  upload: <T>(
    path: string,
    form: FormData,
    options?: Omit<RequestOptions, "method" | "body">
  ) => request<T>(path, { ...options, method: "PUT", body: form }),
  patch: <T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, "method" | "body">
  ) => request<T>(path, { ...options, method: "PATCH", body }),
  put: <T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, "method" | "body">
  ) => request<T>(path, { ...options, method: "PUT", body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, "method">) =>
    request<T>(path, { ...options, method: "DELETE" }),
}
