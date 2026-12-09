import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import { RotateCcwIcon } from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import { Switch } from "@/components/ui/switch"
import { useServer } from "@/hooks/use-server"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import { templatesApi } from "@/lib/api/templates"
import type { ClientTemplate } from "@/lib/api/types"

export function ServerReinstallPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const server = useServer(uuid)
  const queryClient = useQueryClient()
  const [templateId, setTemplateId] = useState("")
  const [values, setValues] = useState<Record<string, string>>({})
  const [preserveFiles, setPreserveFiles] = useState(true)
  const [startAfterInstall, setStartAfterInstall] = useState(true)
  const [reason, setReason] = useState("")
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const templates = useQuery({
    queryKey: ["templates", server.data?.gameSlug ?? "all"],
    queryFn: () => templatesApi.list(server.data?.gameSlug),
    enabled: Boolean(server.data),
  })

  const list: ClientTemplate[] = templates.data?.results ?? []

  useEffect(() => {
    if (!list.length) {
      return
    }
    setTemplateId((current) => {
      if (current && list.some((template) => template.id === current)) {
        return current
      }
      const own = server.data?.template
      return list.find((template) => template.id === own)?.id ?? list[0].id
    })
  }, [list, server.data?.template])

  const detail = useQuery({
    queryKey: ["template", templateId],
    queryFn: () => templatesApi.get(templateId),
    enabled: Boolean(templateId),
  })

  useEffect(() => {
    if (!detail.data) {
      return
    }
    const next: Record<string, string> = {}
    for (const variable of detail.data.variables ?? []) {
      if (variable.defaultValue !== undefined) {
        next[variable.key] = String(variable.defaultValue)
      }
    }
    setValues(next)
  }, [detail.data])

  const reinstall = useMutation({
    mutationFn: () =>
      serversApi.reinstall(uuid, {
        templateId: templateId || undefined,
        variables: Object.keys(values).length ? values : undefined,
        preserveFiles,
        startAfterInstall,
        reason: reason.trim() || undefined,
      }),
    onSuccess: () => {
      setConfirmOpen(false)
      setError(null)
      setDone(true)
      void queryClient.invalidateQueries({ queryKey: ["server", uuid] })
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

  if (server.isLoading) {
    return <LoadingState />
  }

  if (server.isError || !server.data) {
    return (
      <ErrorState
        message={
          server.error instanceof Error ? server.error.message : undefined
        }
        onRetry={() => void server.refetch()}
      />
    )
  }

  const current = server.data
  const editable =
    detail.data?.variables?.filter(
      (variable) => variable.userEditable !== false
    ) ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold tracking-tight">
          {t("server.reinstall.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("server.reinstall.description")}
        </p>
      </div>

      {done && (
        <Alert>
          <AlertDescription>
            {t("server.reinstall.success")}
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("server.reinstall.current")}</CardTitle>
          <CardDescription>
            {current.game ?? "—"} · {current.templateName ?? "—"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm">
            {t("server.reinstall.template")}
            {templates.isLoading ? (
              <LoadingState />
            ) : list.length === 0 ? (
              <span className="text-muted-foreground">
                {t("server.reinstall.noTemplates")}
              </span>
            ) : (
              <select
                value={templateId}
                className="h-9 rounded-lg border border-input bg-transparent px-2 text-sm"
                onChange={(event) => setTemplateId(event.target.value)}
              >
                {list.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
              </select>
            )}
          </label>

          {detail.isLoading ? (
            <LoadingState />
          ) : editable.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {editable.map((variable) => (
                <label
                  key={variable.key}
                  className="flex flex-col gap-1.5 text-sm"
                >
                  <span className="font-mono text-xs">{variable.key}</span>
                  <Input
                    value={values[variable.key] ?? ""}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        [variable.key]: event.target.value,
                      }))
                    }
                  />
                  {variable.description && (
                    <span className="text-xs text-muted-foreground">
                      {variable.description}
                    </span>
                  )}
                </label>
              ))}
            </div>
          ) : null}

          <label className="flex items-center justify-between gap-4 text-sm">
            <span className="flex flex-col">
              <span>{t("server.reinstall.preserveFiles")}</span>
              <span className="text-xs text-muted-foreground">
                {t("server.reinstall.preserveFilesHint")}
              </span>
            </span>
            <Switch
              checked={preserveFiles}
              onCheckedChange={setPreserveFiles}
            />
          </label>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span>{t("server.reinstall.startAfter")}</span>
            <Switch
              checked={startAfterInstall}
              onCheckedChange={setStartAfterInstall}
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm">
            {t("server.reinstall.reason")}
            <Input
              value={reason}
              placeholder={t("server.reinstall.reasonPlaceholder")}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>

          <div>
            <Button
              variant="destructive"
              disabled={!templateId || reinstall.isPending}
              onClick={() => setConfirmOpen(true)}
            >
              <RotateCcwIcon />
              {t("server.reinstall.action")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.reinstall.confirmTitle")}</DialogTitle>
            <DialogDescription>
              {preserveFiles
                ? t("server.reinstall.confirmKeep")
                : t("server.reinstall.confirmWipe")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={reinstall.isPending}
              onClick={() => reinstall.mutate()}
            >
              {reinstall.isPending && <Spinner />}
              {t("server.reinstall.action")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
