import { useDeferredValue, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { PlusIcon, SearchIcon, ServerIcon } from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { StatusBadge } from "@/components/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useI18n, type MessageKey } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import { formatCpu, formatDate, formatMemory } from "@/lib/format"

const statuses = [
  "all",
  "running",
  "stopped",
  "starting",
  "stopping",
  "suspended",
  "installing",
  "error",
] as const

export function ServersPage() {
  const { t } = useI18n()
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  const deferredSearch = useDeferredValue(search)

  const statusItems = Object.fromEntries(
    statuses.map((value) => [
      value,
      value === "all"
        ? t("common.all")
        : t(`servers.status.${value}` as MessageKey),
    ])
  )

  const query = useQuery({
    queryKey: ["servers", deferredSearch, status],
    queryFn: () =>
      serversApi.list({
        query: deferredSearch.trim() || undefined,
        status: status === "all" ? undefined : status,
      }),
  })

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {t("servers.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("servers.description")}
          </p>
        </div>
        <Button render={<Link to="/servers/new" />}>
          <PlusIcon data-icon="inline-start" />
          {t("servers.create")}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("servers.searchPlaceholder")}
            className="pl-8"
          />
        </div>
        <Select
          items={statusItems}
          value={status}
          onValueChange={(value) => setStatus(value ?? "all")}
        >
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {statuses.map((value) => (
                <SelectItem key={value} value={value}>
                  {value === "all"
                    ? t("common.all")
                    : t(`servers.status.${value}` as MessageKey)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState
          message={query.error instanceof Error ? query.error.message : undefined}
          onRetry={() => void query.refetch()}
        />
      ) : query.data && query.data.results.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {query.data.results.map((server) => (
            <Card key={server.uuid} className="flex flex-col">
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  <span className="truncate">{server.name}</span>
                  <StatusBadge status={server.status} />
                </CardTitle>
                <CardDescription>
                  {server.game || server.templateName || "—"} ·{" "}
                  {server.planName ||
                    server.subscriptionSummary?.planName ||
                    t("servers.noPlan")}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline">
                    {formatMemory(server.memoryMb)}
                  </Badge>
                  <Badge variant="outline">{formatMemory(server.diskMb)}</Badge>
                  <Badge variant="outline">{formatCpu(server.cpuPercent)}</Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  {t("servers.expiresAt")} ·{" "}
                  {formatDate(server.subscriptionSummary?.expiresAt)}
                </div>
                <Button
                  variant="outline"
                  className="mt-auto"
                  render={
                    <Link
                      to="/server/$uuid/console"
                      params={{ uuid: server.uuid }}
                    />
                  }
                >
                  <ServerIcon data-icon="inline-start" />
                  {t("servers.manage")}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title={t("servers.emptyTitle")}
          description={t("servers.emptyDescription")}
          action={
            <Button render={<Link to="/servers/new" />}>
              <PlusIcon data-icon="inline-start" />
              {t("servers.create")}
            </Button>
          }
        />
      )}
    </div>
  )
}
