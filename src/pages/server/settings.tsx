import { useEffect, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate, useParams } from "@tanstack/react-router"
import { RotateCcwIcon, SaveIcon, Trash2Icon } from "lucide-react"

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
import { useServer } from "@/hooks/use-server"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"

export function ServerSettingsPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const query = useServer(uuid)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [name, setName] = useState("")
  const [confirmName, setConfirmName] = useState("")
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (query.data?.name) {
      setName(query.data.name)
    }
  }, [query.data?.name])

  const rename = useMutation({
    mutationFn: () => serversApi.update(uuid, { name: name.trim() }),
    onSuccess: () => {
      setError(null)
      void queryClient.invalidateQueries({ queryKey: ["server", uuid] })
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

  const remove = useMutation({
    mutationFn: () => serversApi.remove(uuid),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["servers"] })
      void navigate({ to: "/servers" })
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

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
  const canDelete = confirmName.trim() === server.name
  const busyStatuses = [
    "running",
    "starting",
    "stopping",
    "installing",
    "transferring",
  ]
  const deleteBlocked = busyStatuses.includes(String(server.status))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold tracking-tight">
          {t("server.settings.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("server.settings.description")}
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("server.settings.general")}</CardTitle>
          <CardDescription>{t("server.settings.generalHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="server-name">
              {t("server.settings.name")}
            </label>
            <Input
              id="server-name"
              value={name}
              maxLength={64}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div>
            <Button
              size="sm"
              disabled={
                rename.isPending || !name.trim() || name.trim() === server.name
              }
              onClick={() => rename.mutate()}
            >
              {rename.isPending ? <Spinner /> : <SaveIcon />}
              {t("common.save")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("server.reinstall.title")}</CardTitle>
          <CardDescription>{t("server.reinstall.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            size="sm"
            render={
              <Link
                to="/servers/$uuid/reinstall"
                params={{ uuid: server.uuid }}
              />
            }
          >
            <RotateCcwIcon />
            {t("server.reinstall.action")}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-destructive">
            {t("server.settings.danger")}
          </CardTitle>
          <CardDescription>{t("server.settings.dangerHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {deleteBlocked && (
            <Alert>
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                <span>{t("server.settings.deleteBlockedRunning")}</span>
                <Button
                  size="sm"
                  variant="outline"
                  render={
                    <Link
                      to="/servers/$uuid/console"
                      params={{ uuid: server.uuid }}
                    />
                  }
                >
                  {t("server.settings.deleteGoStop")}
                </Button>
              </AlertDescription>
            </Alert>
          )}
          <div>
            <Button
              variant="destructive"
              size="sm"
              disabled={deleteBlocked}
              onClick={() => {
                setConfirmName("")
                setDeleteOpen(true)
              }}
            >
              <Trash2Icon />
              {t("server.settings.delete")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.settings.deleteTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.settings.deleteDescription", { name: server.name })}
            </DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={confirmName}
            placeholder={server.name}
            onChange={(event) => setConfirmName(event.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={!canDelete || remove.isPending}
              onClick={() => remove.mutate()}
            >
              {remove.isPending && <Spinner />}
              {t("server.settings.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
