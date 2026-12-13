import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useParams } from "@tanstack/react-router"
import type { EChartsOption } from "echarts"
import {
  ActivityIcon,
  CalendarIcon,
  CpuIcon,
  HardDriveIcon,
  MemoryStickIcon,
} from "lucide-react"

import { EChart } from "@/components/echart"
import { ErrorState, LoadingState } from "@/components/page-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { useServer } from "@/hooks/use-server"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import { formatBytes, formatCpu, formatDate, formatMemory } from "@/lib/format"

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
  const subscription = server.subscription
  const subscriptionExpiresAt =
    subscription?.currentPeriodEnd ?? server.subscriptionSummary?.expiresAt
  const planName =
    subscription?.plan?.name ??
    server.planName ??
    server.subscriptionSummary?.planName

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
              {formatDate(subscriptionExpiresAt)}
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
              {planName ?? t("server.overview.customPlan")}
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
          <CardAction>
            <Button
              variant="outline"
              size="sm"
              render={
                <Link
                  to="/servers/$uuid/metrics"
                  params={{ uuid: server.uuid }}
                />
              }
            >
              {t("server.overview.openMetrics")}
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <OverviewMetricsCharts
            uuid={server.uuid}
            cpuAllocation={server.cpuPercent}
          />
        </CardContent>
      </Card>
    </div>
  )
}

function OverviewMetricsCharts({
  uuid,
  cpuAllocation = 100,
}: {
  uuid: string
  cpuAllocation?: number
}) {
  const { t } = useI18n()
  const metrics = useQuery({
    queryKey: ["server", uuid, "metrics", "overview"],
    queryFn: () => {
      const end = new Date()
      const start = new Date(end.getTime() - 6 * 3_600_000)
      return serversApi.metrics(uuid, {
        start: start.toISOString(),
        end: end.toISOString(),
      })
    },
    enabled: Boolean(uuid),
    refetchInterval: 60_000,
  })

  const options = useMemo(() => {
    const points = metrics.data?.points ?? []
    const cpu = (value?: number) =>
      Math.min(
        Number((((value ?? 0) / (cpuAllocation || 100)) * 100).toFixed(2)),
        100
      )

    return {
      cpu: miniOption(
        points.map(
          (point) =>
            [new Date(point.t).getTime(), cpu(point.cpuPercent)] as [
              number,
              number,
            ]
        ),
        "#3b82f6",
        (value) => `${value.toFixed(1)}%`,
        100,
        (value) => `${Math.round(value)}%`
      ),
      memory: miniOption(
        points.map(
          (point) =>
            [new Date(point.t).getTime(), point.memoryBytes] as [number, number]
        ),
        "#10b981",
        formatBytes,
        undefined,
        formatBytes
      ),
    }
  }, [cpuAllocation, metrics.data])

  if (metrics.isLoading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <Spinner />
      </div>
    )
  }

  if (metrics.isError) {
    return (
      <p className="py-6 text-center text-xs text-muted-foreground">
        {t("server.overview.metricsUnavailable")}
      </p>
    )
  }

  const points = metrics.data?.points ?? []
  if (points.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-muted-foreground">
        {t("server.metrics.empty")}
      </p>
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">{t("common.cpu")}</span>
        <EChart option={options.cpu} className="h-32 w-full" />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">
          {t("common.memory")}
        </span>
        <EChart option={options.memory} className="h-32 w-full" />
      </div>
    </div>
  )
}

function miniOption(
  data: [number, number][],
  color: string,
  formatValue: (value: number) => string,
  max?: number,
  formatAxis?: (value: number) => string
): EChartsOption {
  return {
    animation: false,
    grid: { left: 42, right: 8, top: 8, bottom: 20 },
    tooltip: {
      trigger: "axis",
      valueFormatter: (value) => formatValue(Number(value)),
    },
    xAxis: {
      type: "time",
      axisLabel: { color: "#94a3b8", fontSize: 9, hideOverlap: true },
      axisLine: { lineStyle: { color: "rgba(148,163,184,0.35)" } },
      axisTick: { show: false },
    },
    yAxis: {
      type: "value",
      min: 0,
      max,
      axisLabel: {
        color: "#94a3b8",
        fontSize: 9,
        formatter: (value: number) =>
          formatAxis ? formatAxis(value) : formatValue(value),
      },
      splitLine: { lineStyle: { color: "rgba(148,163,184,0.15)" } },
    },
    series: [
      {
        type: "line",
        smooth: true,
        showSymbol: false,
        color,
        areaStyle: { opacity: 0.12 },
        data,
      },
    ],
  }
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
