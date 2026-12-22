import { Badge } from "@/components/ui/badge"
import { useI18n, type MessageKey } from "@/i18n"
import type { ServerStatus } from "@/lib/api/types"

const knownStatuses = new Set([
  "running",
  "offline",
  "stopped",
  "starting",
  "stopping",
  "suspended",
  "installing",
  "transferring",
  "error",
])

const variants: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  running: "default",
  offline: "outline",
  starting: "secondary",
  stopping: "secondary",
  installing: "secondary",
  transferring: "secondary",
  stopped: "outline",
  suspended: "destructive",
  error: "destructive",
}

export function serverStatusKey(status: ServerStatus) {
  return knownStatuses.has(status) ? status : "unknown"
}

export function StatusBadge({ status }: { status: ServerStatus }) {
  const { t } = useI18n()
  const key = serverStatusKey(status)

  return (
    <Badge variant={variants[key] ?? "outline"}>
      {t(`servers.status.${key}` as MessageKey)}
    </Badge>
  )
}
