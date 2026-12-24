import { agentRequest } from "./agent"
import { API_BASE } from "./client"

export type RemoteFile = {
  name: string
  path: string
  isDir: boolean
  size: number
  modified?: string
}

type RawEntry = Record<string, unknown>

function normalizeEntry(raw: RawEntry): RemoteFile {
  const name = String(raw.name ?? "")
  const isDir = Boolean(raw.isDir ?? raw.isDirectory ?? raw.type === "dir")
  return {
    name,
    path: String(raw.path ?? name),
    isDir,
    size: Number(raw.size ?? 0),
    modified:
      typeof raw.modTime === "string"
        ? raw.modTime
        : typeof raw.modified === "string"
          ? raw.modified
          : typeof raw.modifiedAt === "string"
            ? raw.modifiedAt
            : undefined,
  }
}

export function joinPath(dir: string, name: string) {
  const base = dir === "/" ? "" : dir.replace(/\/+$/, "")
  return `${base}/${name}`.replace(/\/{2,}/g, "/")
}

export function parentPath(path: string) {
  const clean = path.replace(/\/+$/, "")
  const index = clean.lastIndexOf("/")
  return index <= 0 ? "/" : clean.slice(0, index)
}

type DownloadLinkResponse = {
  url?: string
  name?: string
}

// Align with the old panel: mint a short-lived download token URL and hand it to
// the browser via a hidden anchor instead of buffering the whole file into a blob.
async function createDownloadLink(
  uuid: string,
  paths: string[],
  name: string
): Promise<string> {
  const data = await agentRequest<DownloadLinkResponse>(
    uuid,
    "/files/download-link",
    {
      method: "POST",
      body: { paths, format: "zip", name },
      timeout: 60_000,
    }
  )
  const url = String(data?.url ?? "")
  if (!url) {
    throw new Error("Missing download URL")
  }
  if (/^https?:\/\//i.test(url)) {
    return url
  }
  if (url.startsWith("/server/")) {
    return `${API_BASE}${url}`
  }
  const suffix = url.startsWith("/") ? url : `/${url}`
  return `${API_BASE}/server/${encodeURIComponent(uuid)}${suffix}`
}

function openDownloadUrl(url: string) {
  const link = document.createElement("a")
  link.href = url
  link.rel = "noopener"
  link.style.display = "none"
  document.body.appendChild(link)
  link.click()
  link.remove()
}

export const filesApi = {
  list: async (uuid: string, path: string) => {
    const data = await agentRequest<unknown>(uuid, "/files/list", {
      query: { path, limit: 1000, offset: 0 },
    })

    const payload = (data ?? {}) as Record<string, unknown>
    const raw = Array.isArray(data)
      ? data
      : (payload.files ?? payload.results ?? payload.entries ?? payload.data)

    return (Array.isArray(raw) ? (raw as RawEntry[]) : []).map(normalizeEntry)
  },
  read: async (uuid: string, path: string) => {
    const data = await agentRequest<Record<string, unknown> | string>(
      uuid,
      "/files/content",
      { query: { path } }
    )

    if (typeof data === "string") {
      return data
    }
    return typeof data?.content === "string" ? data.content : ""
  },
  save: (uuid: string, path: string, content: string) =>
    agentRequest(uuid, "/files/content", {
      method: "PUT",
      body: { path, content },
    }),
  mkdir: (uuid: string, path: string) =>
    agentRequest(uuid, "/files/mkdir", { method: "POST", body: { path } }),
  rename: (uuid: string, from: string, to: string) =>
    agentRequest(uuid, "/files/rename", {
      method: "PUT",
      body: { from, to },
    }),
  copy: (uuid: string, from: string, to: string) =>
    agentRequest(uuid, "/files/copy", { method: "POST", body: { from, to } }),
  trash: (uuid: string, paths: string[]) =>
    agentRequest(uuid, "/files/trash", { method: "POST", body: { paths } }),
  upload: (uuid: string, dir: string, file: File) => {
    const body = new FormData()
    body.append("path", dir)
    body.append("file", file)
    return agentRequest(uuid, "/files/upload", {
      method: "POST",
      body,
      timeout: 600_000,
    })
  },
  download: async (uuid: string, path: string, name: string) => {
    openDownloadUrl(await createDownloadLink(uuid, [path], name))
  },
  downloadZip: async (uuid: string, paths: string[], name: string) => {
    openDownloadUrl(await createDownloadLink(uuid, paths, name))
  },
}
