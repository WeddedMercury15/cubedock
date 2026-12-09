import { ApiError, readLanguage } from "./client"
import { serversApi } from "./servers"

type CachedToken = {
  token: string
  baseUrl?: string
  expiresAt: number
}

const tokenCache = new Map<string, CachedToken>()

async function getToken(uuid: string, force = false): Promise<CachedToken> {
  const cached = tokenCache.get(uuid)
  if (!force && cached && cached.expiresAt - Date.now() > 30_000) {
    return cached
  }

  const data = await serversApi.consoleToken(uuid)
  const parsed = data.expiresAt ? Date.parse(data.expiresAt) : Number.NaN
  const entries: CachedToken = {
    token: data.token,
    baseUrl: data.agentBaseUrl,
    expiresAt: Number.isNaN(parsed)
      ? Date.now() + (data.ttlSeconds ?? 300) * 1000
      : parsed,
  }
  tokenCache.set(uuid, entries)
  return entries
}

export async function agentToken(uuid: string) {
  const { token } = await getToken(uuid)
  return token
}

function buildUrl(
  baseUrl: string | undefined,
  uuid: string,
  path: string,
  query?: Record<string, string | number | boolean | null | undefined>
) {
  const root =
    baseUrl?.trim().replace(/\/+$/, "") ||
    `/server/${encodeURIComponent(uuid)}/api`
  const url = new URL(root + path, window.location.origin)

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value))
      }
    }
  }

  return url.toString()
}

async function toAgentError(response: Response) {
  let message = response.statusText || "Request failed"

  try {
    const body = (await response.json()) as {
      error?: { message?: string } | string
      message?: string
    }
    if (typeof body?.error === "string") {
      message = body.error
    } else {
      message = body?.error?.message ?? body?.message ?? message
    }
  } catch {
    message = response.statusText || message
  }

  return new ApiError(response.status, message)
}

export type AgentRequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH"
  body?: unknown
  query?: Record<string, string | number | boolean | null | undefined>
  headers?: Record<string, string>
  signal?: AbortSignal
  timeout?: number
}

export async function agentFetch(
  uuid: string,
  path: string,
  options: AgentRequestOptions = {}
) {
  const send = async (force: boolean) => {
    const { token, baseUrl } = await getToken(uuid, force)
    const {
      method = "GET",
      body,
      query,
      headers,
      signal,
      timeout = 30_000,
    } = options
    const isForm = body instanceof FormData

    return fetch(buildUrl(baseUrl, uuid, path, query), {
      method,
      headers: {
        Accept: "application/json",
        "Accept-Language": readLanguage(),
        Authorization: `Bearer ${token}`,
        ...(body !== undefined && !isForm
          ? { "Content-Type": "application/json" }
          : {}),
        ...headers,
      },
      body:
        body === undefined
          ? undefined
          : isForm
            ? (body as FormData)
            : JSON.stringify(body),
      signal: signal ?? AbortSignal.timeout(timeout),
    })
  }

  let response = await send(false)
  if (response.status === 401) {
    tokenCache.delete(uuid)
    response = await send(true)
  }

  if (!response.ok) {
    throw await toAgentError(response)
  }

  return response
}

export async function agentRequest<T = unknown>(
  uuid: string,
  path: string,
  options: AgentRequestOptions = {}
): Promise<T> {
  const response = await agentFetch(uuid, path, options)

  if (response.status === 204) {
    return undefined as T
  }

  const contentType = response.headers.get("content-type") ?? ""
  if (contentType.includes("application/json")) {
    return (await response.json()) as T
  }

  return (await response.text()) as T
}
