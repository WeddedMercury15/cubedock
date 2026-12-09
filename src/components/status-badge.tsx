import { Badge } from "@/components/ui/badge"
import { useI18n } from "@/i18n"
import type { MessageKey } from "@/i18n/messages"
import type { ServerStatus } from "@/lib/api/types"

const knownStatuses = new Set([
  "running",
  "stopped",
  "starting",
  "stopping",
  "suspended",
  "installing",
  "error",
])

const variants: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  running: "default",
  starting: "secondary",
  stopping: "secondary",
  installing: "secondary",
  stopped: "outline",
  suspended: "destructive",
  error: "destructive",
}

export function StatusBadge({ status }: { status: ServerStatus }) {
  const { t } = useI18n()
  const key = knownStatuses.has(status) ? status : "unknown"

  return (
    <Badge variant={variants[key] ?? "outline"}>
      {t(`servers.status.${key}` as MessageKey)}
    </Badge>
  )
}
