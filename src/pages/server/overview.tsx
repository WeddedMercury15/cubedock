import { Link, useParams } from "@tanstack/react-router"
import { ActivityIcon, CalendarIcon, CpuIcon, HardDriveIcon, MemoryStickIcon } from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useServer } from "@/hooks/use-server"
import { useI18n } from "@/i18n"
import { formatCpu, formatDate, formatMemory } from "@/lib/format"

export function ServerOverviewPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const query = useServer(params.uuid ?? "")

  if (query.isLoading) {
    return <LoadingState />
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        message={query.error instanceof Error ? query.error.message : undefined}
        onRetry={() => void query.refetch()}
      />
    )
  }

  const server = query.data

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold tracking-tight">
          {t("server.overview.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("server.overview.description")}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>{t("common.status")}</CardDescription>
            <CardTitle>
              <StatusBadge status={server.status} />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <CalendarIcon className="size-3.5" />
              {t("server.overview.expires")}
            </CardDescription>
            <CardTitle className="text-base">
              {formatDate(server.subscriptionSummary?.expiresAt)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <CalendarIcon className="size-3.5" />
              {t("server.overview.created")}
            </CardDescription>
            <CardTitle className="text-base">
              {formatDate(server.createdAt)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <ActivityIcon className="size-3.5" />
              {t("servers.plan")}
            </CardDescription>
            <CardTitle className="truncate text-base">
              {server.planName ??
                server.subscriptionSummary?.planName ??
                t("servers.noPlan")}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("server.overview.resources")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <Resource
            icon={MemoryStickIcon}
            label={t("common.memory")}
            value={formatMemory(server.memoryMb)}
          />
          <Resource
            icon={HardDriveIcon}
            label={t("common.disk")}
            value={formatMemory(server.diskMb)}
          />
          <Resource
            icon={CpuIcon}
            label={t("common.cpu")}
            value={formatCpu(server.cpuPercent)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("server.overview.metrics")}</CardTitle>
          <CardDescription>{t("server.overview.metricsHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {t("server.overview.metricsHint")}
          </p>
          <Button
            variant="outline"
            size="sm"
            render={
              <Link
                to="/server/$uuid/metrics"
                params={{ uuid: server.uuid }}
              />
            }
          >
            {t("server.overview.openMetrics")}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

function Resource({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof MemoryStickIcon
  label: string
  value: string
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border p-3">
      <div className="flex size-9 items-center justify-center rounded-lg bg-muted">
        <Icon className="size-4" />
      </div>
      <div className="flex flex-col">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="font-medium">{value}</span>
      </div>
    </div>
  )
}
