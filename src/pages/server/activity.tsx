import { useQuery } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import { ActivityIcon, RefreshCwIcon } from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import { formatDateTime } from "@/lib/format"

export function ServerActivityPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""

  const activity = useQuery({
    queryKey: ["server", uuid, "activity"],
    queryFn: () => serversApi.activity(uuid, { limit: 100 }),
    enabled: Boolean(uuid),
  })

  const rows = activity.data?.results ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.activity.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.activity.description")}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={activity.isFetching}
          onClick={() => void activity.refetch()}
        >
          {activity.isFetching ? <Spinner /> : <RefreshCwIcon />}
          {t("common.refresh")}
        </Button>
      </div>

      {activity.isLoading ? (
        <LoadingState />
      ) : activity.isError ? (
        <ErrorState
          message={
            activity.error instanceof Error ? activity.error.message : undefined
          }
          onRetry={() => void activity.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState title={t("server.activity.empty")} />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("server.activity.event")}</TableHead>
                <TableHead className="w-40">{t("server.activity.actor")}</TableHead>
                <TableHead className="hidden w-36 md:table-cell">
                  {t("server.activity.ip")}
                </TableHead>
                <TableHead className="w-44">{t("server.activity.time")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <ActivityIcon className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">
                        {entry.action ?? entry.event ?? "—"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <span className="truncate">
                        {entry.actorLabel ?? entry.username ?? "—"}
                      </span>
                      {entry.actorType && (
                        <Badge variant="secondary">{entry.actorType}</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden font-mono text-xs text-muted-foreground md:table-cell">
                    {entry.ip ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDateTime(entry.createdAt ?? entry.timestamp)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
