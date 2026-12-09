const locale = () =>
  document.documentElement.lang === "en" ? "en-US" : "zh-CN"

export function formatDate(value?: string | null) {
  if (!value) {
    return "—"
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return "—"
  }

  return new Intl.DateTimeFormat(locale(), { dateStyle: "medium" }).format(date)
}

export function formatDateTime(value?: string | null) {
  if (!value) {
    return "—"
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return "—"
  }

  return new Intl.DateTimeFormat(locale(), {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)
}

export function formatMoney(
  value: string | number | undefined,
  currency = "CNY"
) {
  if (value === undefined || value === null || value === "") {
    return "—"
  }

  const amount = typeof value === "string" ? Number(value) : value
  if (!Number.isFinite(amount)) {
    return String(value)
  }

  return new Intl.NumberFormat(locale(), {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function formatMemory(mb?: number) {
  if (!mb) {
    return "—"
  }

  return mb >= 1024 ? `${Math.round(mb / 102.4) / 10} GB` : `${mb} MB`
}

export function formatCpu(percent?: number) {
  if (!percent) {
    return "—"
  }

  const cores = percent / 100
  return `${Number.isInteger(cores) ? cores : cores.toFixed(1)} vCPU`
}
