export function safeHttpsUrl(value: unknown): string | null {
  if (typeof value !== "string") {
    return null
  }
  const trimmed = value.trim()
  if (!trimmed || trimmed.startsWith("//")) {
    return null
  }
  try {
    const url = new URL(trimmed)
    return url.protocol === "https:" ? trimmed : null
  } catch {
    return null
  }
}
