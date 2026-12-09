import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  ArrowUpCircleIcon,
  DownloadIcon,
  PuzzleIcon,
  RefreshCwIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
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
import { pluginsApi } from "@/lib/api/plugins"
import type { PluginCatalogItem, PluginInstall } from "@/lib/api/types"

export function ServerPluginsPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const [input, setInput] = useState("")
  const [query, setQuery] = useState("")
  const [removing, setRemoving] = useState<PluginInstall | null>(null)
  const [installing, setInstalling] = useState<PluginCatalogItem | null>(null)
  const [error, setError] = useState<string | null>(null)

  const installed = useQuery({
    queryKey: ["server", uuid, "plugins"],
    queryFn: () => pluginsApi.installed(uuid),
    enabled: Boolean(uuid),
  })

  const updates = useQuery({
    queryKey: ["server", uuid, "plugin-updates"],
    queryFn: () => pluginsApi.updates(uuid),
    enabled: Boolean(uuid),
  })

  const catalog = useQuery({
    queryKey: ["server", uuid, "plugin-catalog", query],
    queryFn: () => pluginsApi.catalog(uuid, { q: query || undefined }),
    enabled: Boolean(uuid),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ["server", uuid, "plugins"],
    })
    void queryClient.invalidateQueries({
      queryKey: ["server", uuid, "plugin-updates"],
    })
  }

  const onError = (cause: unknown) =>
    setError(cause instanceof Error ? cause.message : t("error.generic"))

  const install = useMutation({
    mutationFn: (item: PluginCatalogItem) => pluginsApi.install(uuid, item),
    onSuccess: () => {
      setInstalling(null)
      setError(null)
      invalidate()
    },
    onError,
  })

  const remove = useMutation({
    mutationFn: (id: string) => pluginsApi.remove(uuid, id),
    onSuccess: () => {
      setRemoving(null)
      setError(null)
      invalidate()
    },
    onError,
  })

  const update = useMutation({
    mutationFn: (item: PluginInstall) =>
      pluginsApi.update(
        uuid,
        item.id,
        updates.data?.updates?.find(
          (entry) => entry.pluginInstallId === item.id
        )?.latestVersion
      ),
    onSuccess: () => {
      setError(null)
      invalidate()
    },
    onError,
  })

  const latest = new Map(
    (updates.data?.updates ?? []).map((entry) => [
      entry.pluginInstallId,
      entry.latestVersion,
    ])
  )
  const rows = installed.data?.results ?? []
  const items = catalog.data?.results ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.plugins.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.plugins.description")}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={installed.isFetching}
          onClick={() => void installed.refetch()}
        >
          {installed.isFetching ? <Spinner /> : <RefreshCwIcon />}
          {t("common.refresh")}
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("server.plugins.installed")}</CardTitle>
          <CardDescription>
            {t("server.plugins.installedHint")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {installed.isLoading ? (
            <LoadingState />
          ) : installed.isError ? (
            <ErrorState
              message={
                installed.error instanceof Error
                  ? installed.error.message
                  : undefined
              }
              onRetry={() => void installed.refetch()}
            />
          ) : rows.length === 0 ? (
            <EmptyState title={t("server.plugins.emptyInstalled")} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("server.plugins.name")}</TableHead>
                  <TableHead className="w-32">
                    {t("server.plugins.version")}
                  </TableHead>
                  <TableHead className="w-28">
                    {t("server.plugins.status")}
                  </TableHead>
                  <TableHead className="w-32" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((plugin) => {
                  const name =
                    plugin.pluginName ?? plugin.name ?? plugin.slug ?? "—"
                  const version =
                    plugin.installedVersion ?? plugin.version ?? "—"
                  const next = latest.get(plugin.id)
                  return (
                    <TableRow key={plugin.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <PuzzleIcon className="size-4 shrink-0 text-muted-foreground" />
                          <span className="truncate">{name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {version}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {plugin.status ?? "installed"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          {next && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={t("server.plugins.update")}
                              disabled={update.isPending}
                              onClick={() => update.mutate(plugin)}
                            >
                              <ArrowUpCircleIcon />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("server.plugins.remove")}
                            onClick={() => setRemoving(plugin)}
                          >
                            <Trash2Icon />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("server.plugins.catalog")}</CardTitle>
          <CardDescription>
            {t("server.plugins.catalogHint")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form
            className="flex max-w-md items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              setQuery(input.trim())
            }}
          >
            <Input
              value={input}
              placeholder={t("server.plugins.searchPlaceholder")}
              onChange={(event) => setInput(event.target.value)}
            />
            <Button type="submit" size="sm">
              <SearchIcon />
              {t("common.search")}
            </Button>
          </form>

          {catalog.isLoading ? (
            <LoadingState />
          ) : catalog.isError ? (
            <ErrorState
              message={
                catalog.error instanceof Error
                  ? catalog.error.message
                  : undefined
              }
              onRetry={() => void catalog.refetch()}
            />
          ) : items.length === 0 ? (
            <EmptyState title={t("server.plugins.emptyCatalog")} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {items.map((item) => (
                <div
                  key={`${item.source}:${item.id}`}
                  className="flex gap-3 rounded-lg border p-3"
                >
                  <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                    {item.iconUrl ? (
                      <img
                        src={item.iconUrl}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <PuzzleIcon className="size-5" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">
                        {item.name ?? item.nameZh ?? item.slug}
                      </span>
                      <Badge variant="outline">{item.source}</Badge>
                    </div>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {item.description ?? item.descriptionZh ?? ""}
                    </p>
                    <div className="flex items-center gap-2">
                      {item.version && (
                        <span className="font-mono text-xs text-muted-foreground">
                          {item.version}
                        </span>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="ml-auto"
                        onClick={() => setInstalling(item)}
                      >
                        <DownloadIcon />
                        {t("server.plugins.install")}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={installing !== null}
        onOpenChange={(open) => !open && setInstalling(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.plugins.installTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.plugins.installDescription", {
                name:
                  installing?.name ??
                  installing?.nameZh ??
                  installing?.slug ??
                  "",
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInstalling(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={install.isPending}
              onClick={() => installing && install.mutate(installing)}
            >
              {install.isPending && <Spinner />}
              {t("server.plugins.install")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.plugins.removeTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.plugins.removeDescription", {
                name:
                  removing?.pluginName ??
                  removing?.name ??
                  removing?.slug ??
                  "",
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoving(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => removing && remove.mutate(removing.id)}
            >
              {remove.isPending && <Spinner />}
              {t("server.plugins.remove")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
