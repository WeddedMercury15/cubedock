import { useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"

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
import { useI18n } from "@/i18n"
import { satisfactoryApi } from "@/lib/api/satisfactory"

export function SatisfactoryPanelPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const [password, setPassword] = useState("")
  const [fn, setFn] = useState("HealthCheck")
  const [dataJson, setDataJson] = useState("{}")
  const [result, setResult] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [confirmShutdown, setConfirmShutdown] = useState(false)
  const [pendingFn, setPendingFn] = useState("")

  const info = useQuery({
    queryKey: ["server", uuid, "satisfactory", "info"],
    queryFn: () => satisfactoryApi.info(uuid),
    enabled: Boolean(uuid),
    retry: false,
  })
  const state = useQuery({
    queryKey: ["server", uuid, "satisfactory", "state"],
    queryFn: () => satisfactoryApi.state(uuid),
    enabled: Boolean(uuid),
    retry: false,
  })

  const login = useMutation({
    mutationFn: () => satisfactoryApi.login(uuid, password),
    onSuccess: () => {
      setError("")
      setNotice(t("server.satisfactory.loginOk"))
      setPassword("")
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

  const rpc = useMutation({
    mutationFn: ({
      name,
      data,
    }: {
      name: string
      data: Record<string, unknown>
    }) => satisfactoryApi.rpc(uuid, name, data),
    onMutate: ({ name }) => {
      setPendingFn(name)
      setError("")
      setNotice("")
    },
    onSuccess: (data, { name }) => {
      setPendingFn("")
      setResult(JSON.stringify(data ?? {}, null, 2))
      setNotice(t("server.satisfactory.callOk", { fn: name }))
    },
    onError: (cause) => {
      setPendingFn("")
      setError(cause instanceof Error ? cause.message : t("error.generic"))
    },
  })

  function call(name: string, data: Record<string, unknown> = {}) {
    rpc.mutate({ name, data })
  }

  function callCustom() {
    let parsed: Record<string, unknown> = {}
    if (dataJson.trim()) {
      try {
        const value = JSON.parse(dataJson)
        if (value && typeof value === "object" && !Array.isArray(value)) {
          parsed = value as Record<string, unknown>
        } else {
          throw new Error("invalid")
        }
      } catch {
        setError(t("server.satisfactory.invalidJson"))
        return
      }
    }
    if (!fn.trim()) {
      setError(t("server.satisfactory.functionRequired"))
      return
    }
    call(fn.trim(), parsed)
  }

  return (
    <div className="flex flex-col gap-4">
      {(error || notice) && (
        <Alert variant={error ? "destructive" : "default"}>
          <AlertDescription>{error || notice}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("server.satisfactory.auth")}</CardTitle>
          <CardDescription>{t("server.satisfactory.authHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-2">
          <label className="flex max-w-64 flex-1 flex-col gap-1.5 text-sm">
            {t("server.satisfactory.adminPassword")}
            <Input
              type="password"
              value={password}
              placeholder={t("server.satisfactory.passwordPlaceholder")}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <Button
            size="sm"
            disabled={!password.trim() || login.isPending}
            onClick={() => login.mutate()}
          >
            {login.isPending && <Spinner />}
            {t("server.satisfactory.login")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("server.satisfactory.actions")}</CardTitle>
          <CardDescription>
            {info.data
              ? JSON.stringify(info.data)
              : state.data
                ? t("server.satisfactory.stateReady")
                : t("server.satisfactory.actionsHint")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {[
            { name: "HealthCheck", label: t("server.satisfactory.health") },
            {
              name: "QueryServerState",
              label: t("server.satisfactory.queryState"),
            },
            {
              name: "GetServerOptions",
              label: t("server.satisfactory.options"),
            },
            { name: "SaveGame", label: t("server.satisfactory.save") },
          ].map((action) => (
            <Button
              key={action.name}
              size="sm"
              variant="outline"
              disabled={rpc.isPending}
              onClick={() => call(action.name)}
            >
              {pendingFn === action.name && <Spinner />}
              {action.label}
            </Button>
          ))}
          <Button
            size="sm"
            variant="destructive"
            disabled={rpc.isPending}
            onClick={() => setConfirmShutdown(true)}
          >
            {pendingFn === "Shutdown" && <Spinner />}
            {t("server.satisfactory.shutdown")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("server.satisfactory.custom")}</CardTitle>
          <CardDescription>
            {t("server.satisfactory.customHint")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <label className="flex max-w-64 flex-col gap-1.5 text-sm">
            {t("server.satisfactory.function")}
            <Input value={fn} onChange={(event) => setFn(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            {t("server.satisfactory.dataJson")}
            <textarea
              rows={5}
              value={dataJson}
              className="w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 font-mono text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
              onChange={(event) => setDataJson(event.target.value)}
            />
          </label>
          <div>
            <Button size="sm" disabled={rpc.isPending} onClick={callCustom}>
              {rpc.isPending && <Spinner />}
              {t("server.satisfactory.call")}
            </Button>
          </div>
          {result && (
            <pre className="max-h-72 overflow-auto rounded-lg border bg-muted/40 p-3 font-mono text-xs">
              {result}
            </pre>
          )}
        </CardContent>
      </Card>

      <Dialog open={confirmShutdown} onOpenChange={setConfirmShutdown}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.satisfactory.shutdown")}</DialogTitle>
            <DialogDescription>
              {t("server.satisfactory.confirmShutdown")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmShutdown(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={rpc.isPending}
              onClick={() => {
                setConfirmShutdown(false)
                call("Shutdown")
              }}
            >
              {rpc.isPending && <Spinner />}
              {t("server.satisfactory.shutdown")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
