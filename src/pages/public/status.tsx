import { useQuery } from "@tanstack/react-query"
import { CircleCheckIcon, CircleXIcon, TriangleAlertIcon } from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useI18n } from "@/i18n"
import type { MessageKey } from "@/i18n/messages"
import { publicApi } from "@/lib/api/public"
import type { StatusLevel } from "@/lib/api/types"
import { formatDateTime } from "@/lib/format"

const knownStatuses = new Set([
  "operational",
  "degraded",
  "outage",
  "maintenance",
])

function statusLabel(status: StatusLevel, t: (key: MessageKey) => string) {
  return knownStatuses.has(status)
    ? t(`status.overall.${status}` as MessageKey)
    : status
}

function statusVariant(status: StatusLevel) {
  if (status === "operational") {
    return "default" as const
  }
  if (status === "degraded" || status === "maintenance") {
    return "secondary" as const
  }
  return "destructive" as const
}

function StatusIcon({ status }: { status: StatusLevel }) {
  if (status === "operational") {
    return <CircleCheckIcon className="size-4 text-primary" />
  }
  if (status === "degraded" || status === "maintenance") {
    return <TriangleAlertIcon className="size-4 text-muted-foreground" />
  }
  return <CircleXIcon className="size-4 text-destructive" />
}

export function StatusPage() {
  const { t } = useI18n()
  const query = useQuery({
    queryKey: ["public", "status"],
    queryFn: publicApi.status,
    refetchInterval: 60_000,
  })

  if (query.isLoading) {
    return <LoadingState />
  }

  if (query.isError || !query.data) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-12">
        <ErrorState onRetry={() => void query.refetch()} />
      </div>
    )
  }

  const status = query.data

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {t("status.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("status.description")}
        </p>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <StatusIcon status={status.overall} />
            {statusLabel(status.overall, t)}
            <Badge variant={statusVariant(status.overall)}>
              {statusLabel(status.overall, t)}
            </Badge>
          </CardTitle>
          <CardDescription>
            {t("status.generatedAt", {
              time: formatDateTime(status.generatedAt),
            })}
          </CardDescription>
        </CardHeader>
      </Card>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("status.components")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {status.components.map((component) => (
              <div key={component.name}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm">
                    <StatusIcon status={component.status} />
                    <span className="font-medium">{component.label}</span>
                  </div>
                  <Badge variant={statusVariant(component.status)}>
                    {statusLabel(component.status, t)}
                  </Badge>
                </div>
                {component.detail && (
                  <p className="mt-1 pl-6 text-xs text-muted-foreground">
                    {component.detail}
                  </p>
                )}
                <Separator className="mt-3" />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("status.regions")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {status.regions.map((region) => (
              <div
                key={region.name}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2 text-sm">
                  <StatusIcon status={region.status} />
                  <span className="font-medium">{region.name}</span>
                </div>
                <Badge variant={statusVariant(region.status)}>
                  {statusLabel(region.status, t)}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>{t("status.incidents")}</CardTitle>
        </CardHeader>
        <CardContent>
          {status.incidents.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("status.noIncidents")}
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {status.incidents.map((incident, index) => (
                <div key={incident.id ?? index} className="text-sm">
                  <p className="font-medium">{incident.title}</p>
                  {incident.body && (
                    <p className="text-muted-foreground">{incident.body}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
