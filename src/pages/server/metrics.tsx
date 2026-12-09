import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import type {
  BarSeriesOption,
  EChartsOption,
  SeriesOption,
} from "echarts"
import { RefreshCwIcon } from "lucide-react"

import { EChart } from "@/components/echart"
import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { useServer } from "@/hooks/use-server"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type { MetricPoint } from "@/lib/api/types"
import { formatBytes, formatRate } from "@/lib/format"

const RANGES = [
  { key: "1h", hours: 1 },
  { key: "6h", hours: 6 },
  { key: "24h", hours: 24 },
  { key: "7d", hours: 168 },
  { key: "30d", hours: 720 },
] as const

type RangeKey = (typeof RANGES)[number]["key"]

const AXIS_LABEL = { color: "#94a3b8", fontSize: 10 }

function seriesData(points: MetricPoint[], key: keyof MetricPoint) {
  return points.map(
    (point) =>
      [new Date(point.t).getTime(), Number(point[key] ?? 0)] as [number, number]
  )
}

function lineSeries(
  name: string,
  data: [number, number][],
  color: string,
  dashed = false
): SeriesOption {
  return {
    name,
    type: "line",
    smooth: true,
    showSymbol: false,
    symbol: "circle",
    symbolSize: 4,
    color,
    areaStyle: dashed ? undefined : { opacity: 0.1 },
    lineStyle: dashed ? { type: "dashed" } : undefined,
    data,
  }
}

function baseOption(
  series: SeriesOption[],
  valueFormatter: (value: number) => string,
  max?: number
): EChartsOption {
  return {
    animation: false,
    grid: { left: 56, right: 16, top: 28, bottom: 28 },
    legend: {
      top: 0,
      textStyle: { color: "#94a3b8", fontSize: 11 },
      icon: "roundRect",
      itemWidth: 12,
      itemHeight: 8,
    },
    tooltip: {
      trigger: "axis",
      valueFormatter: (value) => valueFormatter(Number(value)),
    },
    xAxis: {
      type: "time",
      axisLabel: { ...AXIS_LABEL, hideOverlap: true },
      axisLine: { lineStyle: { color: "rgba(148,163,184,0.4)" } },
      axisTick: { show: false },
    },
    yAxis: {
      type: "value",
      min: 0,
      max,
      axisLabel: AXIS_LABEL,
      splitLine: { lineStyle: { color: "rgba(148,163,184,0.18)" } },
    },
    series,
  }
}

export function ServerMetricsPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const server = useServer(uuid)
  const [range, setRange] = useState<RangeKey>("1h")

  const hours = RANGES.find((item) => item.key === range)?.hours ?? 1

  const metrics = useQuery({
    queryKey: ["server", uuid, "metrics", range],
    queryFn: () => {
      const end = new Date()
      const start = new Date(end.getTime() - hours * 3_600_000)
      return serversApi.metrics(uuid, {
        start: start.toISOString(),
        end: end.toISOString(),
      })
    },
    enabled: Boolean(uuid),
    refetchInterval: (query) =>
      query.state.data?.resolution === "hour" ? false : 60_000,
  })

  const cpuAllocation = server.data?.cpuPercent || 100

  const options = useMemo(() => {
    const points = metrics.data?.points ?? []
    const cpu = (value?: number) =>
      Math.min(
        Number((((value ?? 0) / cpuAllocation) * 100).toFixed(2)),
        100
      )

    const cpuOption = baseOption(
      [
        lineSeries(
          t("server.metrics.seriesAvg"),
          points.map(
            (point) =>
              [new Date(point.t).getTime(), cpu(point.cpuPercent)] as [
                number,
                number,
              ]
          ),
          "#3b82f6"
        ),
        lineSeries(
          t("server.metrics.seriesMax"),
          points.map(
            (point) =>
              [new Date(point.t).getTime(), cpu(point.cpuPercentMax)] as [
                number,
                number,
              ]
          ),
          "#93c5fd",
          true
        ),
      ],
      (value) => `${value.toFixed(1)}%`,
      100
    )

    const memoryOption = baseOption(
      [
        lineSeries(
          t("server.metrics.seriesAvg"),
          seriesData(points, "memoryBytes"),
          "#10b981"
        ),
        lineSeries(
          t("server.metrics.seriesMax"),
          seriesData(points, "memoryBytesMax"),
          "#6ee7b7",
          true
        ),
      ],
      (value) => formatBytes(value)
    )

    const diskOption = baseOption(
      [
        lineSeries(
          t("server.metrics.seriesDisk"),
          seriesData(points, "diskUsedBytes"),
          "#f59e0b"
        ),
      ],
      (value) => formatBytes(value)
    )

    const ioOption = baseOption(
      [
        lineSeries(
          t("server.metrics.seriesRead"),
          seriesData(points, "blkReadRateBps"),
          "#06b6d4"
        ),
        lineSeries(
          t("server.metrics.seriesWrite"),
          seriesData(points, "blkWriteRateBps"),
          "#f97316"
        ),
      ],
      (value) => formatRate(value)
    )

    const bandwidthOption = baseOption(
      [
        lineSeries(
          t("server.metrics.seriesRx"),
          seriesData(points, "rxRateBps"),
          "#8b5cf6"
        ),
        lineSeries(
          t("server.metrics.seriesTx"),
          seriesData(points, "txRateBps"),
          "#ec4899"
        ),
      ],
      (value) => formatRate(value)
    )

    const trafficSeries: BarSeriesOption[] = [
      {
        name: t("server.metrics.seriesRx"),
        type: "bar",
        stack: "traffic",
        barMaxWidth: 24,
        color: "#8b5cf6",
        data: seriesData(points, "rxBytes"),
      },
      {
        name: t("server.metrics.seriesTx"),
        type: "bar",
        stack: "traffic",
        barMaxWidth: 24,
        color: "#ec4899",
        data: seriesData(points, "txBytes"),
      },
    ]

    return {
      cpu: cpuOption,
      memory: memoryOption,
      disk: diskOption,
      io: ioOption,
      bandwidth: bandwidthOption,
      traffic: baseOption(trafficSeries, (value) => formatBytes(value)),
    }
  }, [metrics.data, cpuAllocation, t])

  const charts = [
    { key: "cpu", title: t("server.metrics.chartCpu"), option: options.cpu },
    { key: "memory", title: t("server.metrics.chartMemory"), option: options.memory },
    { key: "disk", title: t("server.metrics.chartDisk"), option: options.disk },
    { key: "io", title: t("server.metrics.chartIo"), option: options.io },
    { key: "bandwidth", title: t("server.metrics.chartBandwidth"), option: options.bandwidth },
    { key: "traffic", title: t("server.metrics.chartTraffic"), option: options.traffic },
  ]

  const points = metrics.data?.points ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold tracking-tight">
          {t("server.metrics.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("server.metrics.description")}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {RANGES.map((item) => (
            <Button
              key={item.key}
              size="sm"
              variant={range === item.key ? "default" : "outline"}
              onClick={() => setRange(item.key)}
            >
              {t(`server.metrics.range.${item.key}`)}
            </Button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span>
            {t("server.metrics.totalRx")}{" "}
            <strong className="text-foreground">
              {formatBytes(metrics.data?.totals?.rxBytes ?? 0)}
            </strong>
          </span>
          <span>
            {t("server.metrics.totalTx")}{" "}
            <strong className="text-foreground">
              {formatBytes(metrics.data?.totals?.txBytes ?? 0)}
            </strong>
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={metrics.isFetching}
            onClick={() => void metrics.refetch()}
          >
            {metrics.isFetching ? <Spinner /> : <RefreshCwIcon />}
            {t("server.metrics.refresh")}
          </Button>
        </div>
      </div>

      {metrics.isLoading ? (
        <LoadingState />
      ) : metrics.isError ? (
        <ErrorState
          message={
            metrics.error instanceof Error ? metrics.error.message : undefined
          }
          onRetry={() => void metrics.refetch()}
        />
      ) : points.length === 0 ? (
        <EmptyState title={t("server.metrics.empty")} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {charts.map((chart) => (
            <Card key={chart.key}>
              <CardHeader>
                <CardTitle className="text-sm">{chart.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <EChart option={chart.option} className="h-56 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
