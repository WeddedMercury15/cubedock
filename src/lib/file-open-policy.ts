/**
 * Port of cubedock-old's fileOpenPolicy: decide what happens when a file
 * entry is opened from the file manager, before fetching its content.
 */

/** Files larger than this are not loaded into the in-browser editor. */
export const FILE_EDIT_MAX_BYTES = 10 * 1024 * 1024

const ARCHIVE_NAME_PATTERN = /\.(zip|tar\.gz|tgz|tar|gz|rar|7z)$/i
const NBT_NAME_PATTERN = /\.(dat|dat_old|nbt)$/i
const REGION_NAME_PATTERN = /^r\.-?\d+\.-?\d+\.(mca|mcr)$/i

/** Contents are not text and must never be fetched into the editor. */
const BINARY_EXTENSIONS = new Set([
  "jar",
  "zip",
  "7z",
  "rar",
  "tar",
  "gz",
  "tgz",
  "bz2",
  "xz",
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "svg",
  "ico",
  "bmp",
  "mp3",
  "ogg",
  "wav",
  "flac",
  "mp4",
  "webm",
  "mkv",
  "avi",
  "mov",
  "class",
  "so",
  "dll",
  "dylib",
  "exe",
  "bin",
  "dat",
  "mca",
  "mcr",
  "db",
  "sqlite",
  "sqlite3",
  "woff",
  "woff2",
  "ttf",
  "otf",
  "eot",
  "pdf",
  "psd",
  "blend",
  "pak",
  "lock",
])

export type FileOpenPolicy =
  | { kind: "directory" }
  | { kind: "region" }
  | { kind: "nbt" }
  | { kind: "binary"; reason: "archive" | "binary" }
  | { kind: "too_large"; reason: "too_large" }
  | { kind: "edit" }

export type FileOpenInput = {
  name?: string
  path: string
  isDir?: boolean
  size?: number
}

export function fileExtension(name: string) {
  const match = name.toLowerCase().match(/\.([a-z0-9]+)$/)
  return match ? match[1] : ""
}

export function getFileOpenPolicy(
  file: FileOpenInput,
  options: { maxBytes?: number } = {}
): FileOpenPolicy {
  const maxBytes = options.maxBytes ?? FILE_EDIT_MAX_BYTES
  const name =
    file.name || file.path.split("/").filter(Boolean).pop() || file.path

  if (file.isDir) return { kind: "directory" }
  if (REGION_NAME_PATTERN.test(name)) return { kind: "region" }
  if (NBT_NAME_PATTERN.test(name)) return { kind: "nbt" }
  if (
    ARCHIVE_NAME_PATTERN.test(name) ||
    BINARY_EXTENSIONS.has(fileExtension(name))
  ) {
    return {
      kind: "binary",
      reason: ARCHIVE_NAME_PATTERN.test(name) ? "archive" : "binary",
    }
  }
  if (typeof file.size === "number" && file.size > maxBytes) {
    return { kind: "too_large", reason: "too_large" }
  }
  return { kind: "edit" }
}
