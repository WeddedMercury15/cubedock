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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { useServer } from "@/hooks/use-server"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type { MetricPoint } from "@/lib/api/types"
import { formatBytes } from "@/lib/format"

const RANGES = [
  { key: "1h", hours: 1 },
  { key: "6h", hours: 6 },
  { key: "24h", hours: 24 },
  { key: "7d", hours: 168 },
  { key: "30d", hours: 720 },
] as const

const GRANULARITIES = [
  { key: "auto", bucketSeconds: null },
  { key: "1m", bucketSeconds: 60 },
  { key: "5m", bucketSeconds: 300 },
  { key: "15m", bucketSeconds: 900 },
  { key: "1h", bucketSeconds: 3600 },
  { key: "6h", bucketSeconds: 21600 },
  { key: "1d", bucketSeconds: 86400 },
] as const

const MAX_BUCKETS = 12

type RangeKey = (typeof RANGES)[number]["key"]
type GranularityKey = (typeof GRANULARITIES)[number]["key"]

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
    symbolSize: 6,
    color,
    areaStyle: dashed ? undefined : { opacity: 0.1 },
    lineStyle: dashed ? { type: "dashed" } : undefined,
    data,
  }
}

function pad(value: number) {
  return String(value).padStart(2, "0")
}

function formatAxisTime(value: number, hours: number) {
  const date = new Date(value)
  if (hours <= 24) {
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`
  }
  if (hours <= 168) {
    return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
  }
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function axisMinInterval(hours: number) {
  if (hours <= 1) return 5 * 60_000
  if (hours <= 6) return 30 * 60_000
  if (hours <= 24) return 2 * 3_600_000
  if (hours <= 168) return 12 * 3_600_000
  return 72 * 3_600_000
}

function baseOption(
  series: SeriesOption[],
  valueFormatter: (value: number) => string,
  hours: number,
  max?: number
): EChartsOption {
  return {
    animation: false,
    grid: { left: 56, right: 16, top: 30, bottom: 32 },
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
      minInterval: axisMinInterval(hours),
      axisLabel: {
        ...AXIS_LABEL,
        hideOverlap: true,
        fontFamily:
          "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
        formatter: (value: number) => formatAxisTime(value, hours),
      },
      axisLine: { lineStyle: { color: "rgba(148,163,184,0.4)" } },
      axisTick: { show: false },
    },
    yAxis: {
      type: "value",
      min: 0,
      max,
      axisLabel: {
        ...AXIS_LABEL,
        formatter: (value: number) => valueFormatter(value),
      },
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
  const [granularity, setGranularity] = useState<GranularityKey>("auto")

  const rangeConfig = RANGES.find((item) => item.key === range) ?? RANGES[0]
  const hours = rangeConfig.hours
  const bucketSeconds =
    GRANULARITIES.find((item) => item.key === granularity)?.bucketSeconds ??
    null

  // A bucket is only valid if it keeps the sample count between 1 and 12.
  const minBucket = hours <= 12 ? 60 : 3600
  const maxBucket = (hours * 3600) / MAX_BUCKETS
  const isBucketValid = (value: number | null) =>
    value === null || (value >= minBucket && value <= maxBucket)

  const metrics = useQuery({
    queryKey: ["server", uuid, "metrics", range, granularity],
    queryFn: () => {
      const end = new Date()
      const start = new Date(end.getTime() - hours * 3_600_000)
      const query: { start: string; end: string; bucketSeconds?: number } = {
        start: start.toISOString(),
        end: end.toISOString(),
      }
      if (bucketSeconds !== null) {
        query.bucketSeconds = bucketSeconds
      }
      return serversApi.metrics(uuid, query)
    },
    enabled: Boolean(uuid),
    refetchInterval: (query) => {
      const resolution = query.state.data?.resolution
      const interval = query.state.data?.intervalSeconds ?? 0
      return resolution === "hour" || interval > 60 ? false : 60_000
    },
  })

  const cpuAllocation = server.data?.cpuPercent || 100

  const options = useMemo(() => {
    const points = metrics.data?.points ?? []
    // Coarse data (hourly resolution or buckets > 1 min) shows peak lines.
    const showPeaks =
      metrics.data?.resolution === "hour" ||
      (metrics.data?.intervalSeconds ?? 0) > 60
    const cpu = (value?: number) =>
      Math.min(
        Number((((value ?? 0) / cpuAllocation) * 100).toFixed(2)),
        100
      )

    const cpuSeries: SeriesOption[] = [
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
    ]
    if (showPeaks) {
      cpuSeries.push(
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
        )
      )
    }
    const cpuOption = baseOption(
      cpuSeries,
      (value) => `${Number(value.toFixed(1))}%`,
      hours,
      100
    )

    const memorySeries: SeriesOption[] = [
      lineSeries(
        t("server.metrics.seriesAvg"),
        seriesData(points, "memoryBytes"),
        "#10b981"
      ),
    ]
    if (showPeaks) {
      memorySeries.push(
        lineSeries(
          t("server.metrics.seriesMax"),
          seriesData(points, "memoryBytesMax"),
          "#6ee7b7",
          true
        )
      )
    }
    const memoryOption = baseOption(
      memorySeries,
      (value) => formatBytes(value),
      hours
    )

    const diskOption = baseOption(
      [
        lineSeries(
          t("server.metrics.seriesDisk"),
          seriesData(points, "diskUsedBytes"),
          "#f59e0b"
        ),
      ],
      (value) => formatBytes(value),
      hours
    )

    const ioSeries: SeriesOption[] = [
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
    ]
    if (showPeaks) {
      ioSeries.push(
        lineSeries(
          t("server.metrics.seriesReadPeak"),
          seriesData(points, "blkReadRateMaxBps"),
          "#67e8f9",
          true
        ),
        lineSeries(
          t("server.metrics.seriesWritePeak"),
          seriesData(points, "blkWriteRateMaxBps"),
          "#fdba74",
          true
        )
      )
    }
    const ioOption = baseOption(
      ioSeries,
      (value) => formatBytes(value),
      hours
    )

    const bandwidthSeries: SeriesOption[] = [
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
    ]
    if (showPeaks) {
      bandwidthSeries.push(
        lineSeries(
          t("server.metrics.seriesRxPeak"),
          seriesData(points, "rxRateMaxBps"),
          "#c4b5fd",
          true
        ),
        lineSeries(
          t("server.metrics.seriesTxPeak"),
          seriesData(points, "txRateMaxBps"),
          "#f9a8d4",
          true
        )
      )
    }
    const bandwidthOption = baseOption(
      bandwidthSeries,
      (value) => formatBytes(value),
      hours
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
      traffic: baseOption(trafficSeries, (value) => formatBytes(value), hours),
    }
  }, [metrics.data, cpuAllocation, hours, t])

  const charts = [
    { key: "cpu", title: t("server.metrics.chartCpu"), option: options.cpu },
    { key: "memory", title: t("server.metrics.chartMemory"), option: options.memory },
    { key: "disk", title: t("server.metrics.chartDisk"), option: options.disk },
    { key: "io", title: t("server.metrics.chartIo"), option: options.io },
    { key: "bandwidth", title: t("server.metrics.chartBandwidth"), option: options.bandwidth },
    { key: "traffic", title: t("server.metrics.chartTraffic"), option: options.traffic },
  ]

  const points = metrics.data?.points ?? []

  const granularityItems = useMemo(() => {
    const items: Record<string, string> = {}
    for (const item of GRANULARITIES) {
      items[item.key] =
        item.key === "auto"
          ? t("server.metrics.granularityAuto")
          : t(`server.metrics.granularityOption.${item.key}` as never)
    }
    return items
  }, [t])

  const changeRange = (next: RangeKey) => {
    setRange(next)
    const nextHours = RANGES.find((item) => item.key === next)?.hours ?? 1
    const nextMin = nextHours <= 12 ? 60 : 3600
    const nextMax = (nextHours * 3600) / MAX_BUCKETS
    const current = GRANULARITIES.find(
      (item) => item.key === granularity
    )?.bucketSeconds
    if (
      current !== null &&
      current !== undefined &&
      (current < nextMin || current > nextMax)
    ) {
      setGranularity("auto")
    }
  }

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
              onClick={() => changeRange(item.key)}
            >
              {t(`server.metrics.range.${item.key}`)}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {t("server.metrics.granularity")}
          </span>
          <Select
            value={granularity}
            items={granularityItems}
            onValueChange={(value) =>
              setGranularity((value as GranularityKey) ?? "auto")
            }
          >
            <SelectTrigger size="sm" className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GRANULARITIES.map((item) => (
                <SelectItem
                  key={item.key}
                  value={item.key}
                  disabled={!isBucketValid(item.bucketSeconds)}
                >
                  {item.key === "auto"
                    ? t("server.metrics.granularityAuto")
                    : t(
                        `server.metrics.granularityOption.${item.key}` as never
                      )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
            metrics.error instanceof Error
              ? metrics.error.message
              : t("server.metrics.loadError")
          }
          onRetry={() => void metrics.refetch()}
        />
      ) : points.length === 0 ? (
        <EmptyState
          title={t("server.metrics.empty")}
          description={t("server.metrics.emptyHint")}
        />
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
