import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import { PlusIcon, SaveIcon, Trash2Icon } from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { useServer } from "@/hooks/use-server"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type { RestartPolicy, ServerVariable } from "@/lib/api/types"

export function ServerStartupPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const server = useServer(uuid)
  const [command, setCommand] = useState("")
  const [values, setValues] = useState<Record<string, string>>({})
  const [newKey, setNewKey] = useState("")
  const [newValue, setNewValue] = useState("")
  const [policy, setPolicy] = useState<RestartPolicy | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const variables = useQuery({
    queryKey: ["server", uuid, "variables"],
    queryFn: () => serversApi.variables(uuid),
    enabled: Boolean(uuid),
  })

  const policyQuery = useQuery({
    queryKey: ["server", uuid, "restart-policy"],
    queryFn: () => serversApi.restartPolicy(uuid),
    enabled: Boolean(uuid),
  })

  useEffect(() => {
    if (server.data?.startup !== undefined) {
      setCommand(server.data.startup)
    }
  }, [server.data?.startup])

  const list: ServerVariable[] = Array.isArray(variables.data)
    ? variables.data
    : (variables.data?.variables ?? [])

  useEffect(() => {
    if (variables.data) {
      const next: Record<string, string> = {}
      for (const variable of list) {
        next[variable.key] = variable.value ?? ""
      }
      setValues(next)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variables.data])

  useEffect(() => {
    if (policyQuery.data) {
      setPolicy(policyQuery.data)
    }
  }, [policyQuery.data])

  const onError = (cause: unknown) =>
    setError(cause instanceof Error ? cause.message : t("error.generic"))

  const saveCommand = useMutation({
    mutationFn: () => serversApi.update(uuid, { startup: command }),
    onSuccess: () => {
      setError(null)
      setSaved("command")
      void queryClient.invalidateQueries({ queryKey: ["server", uuid] })
    },
    onError,
  })

  const saveVariables = useMutation({
    mutationFn: (items: { key: string; value: string }[]) =>
      serversApi.saveVariables(uuid, items),
    onSuccess: () => {
      setError(null)
      setSaved("variables")
      void variables.refetch()
    },
    onError,
  })

  const deleteVariable = useMutation({
    mutationFn: (id: string) => serversApi.deleteVariable(uuid, id),
    onSuccess: () => {
      setError(null)
      void variables.refetch()
    },
    onError,
  })

  const savePolicy = useMutation({
    mutationFn: (body: RestartPolicy) =>
      serversApi.saveRestartPolicy(uuid, body),
    onSuccess: () => {
      setError(null)
      setSaved("policy")
    },
    onError,
  })

  const syncVariables = useMutation({
    mutationFn: () => serversApi.syncVariables(uuid),
    onSuccess: () => {
      setError(null)
      setSaved("sync")
    },
    onError,
  })

  const editable = list.filter(
    (variable) =>
      !variable.isManaged && variable.templateVariable?.userEditable !== false
  )

  if (variables.isLoading) {
    return <LoadingState />
  }

  if (variables.isError) {
    return (
      <ErrorState
        message={
          variables.error instanceof Error ? variables.error.message : undefined
        }
        onRetry={() => void variables.refetch()}
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold tracking-tight">
          {t("server.startup.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("server.startup.description")}
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("server.startup.command")}</CardTitle>
          <CardDescription>{t("server.startup.commandHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Input
            value={command}
            className="font-mono"
            placeholder="java -Xms128M -Xmx{{SERVER_MEMORY}}M -jar server.jar"
            onChange={(event) => setCommand(event.target.value)}
          />
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              disabled={
                saveCommand.isPending || command === server.data?.startup
              }
              onClick={() => saveCommand.mutate()}
            >
              {saveCommand.isPending ? <Spinner /> : <SaveIcon />}
              {t("common.save")}
            </Button>
            {saved === "command" && (
              <span className="text-xs text-muted-foreground">
                {t("server.startup.saved")}
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("server.startup.variables")}</CardTitle>
          <CardDescription>{t("server.startup.variablesHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {editable.length === 0 ? (
            <EmptyState title={t("server.startup.empty")} />
          ) : (
            <div className="flex flex-col gap-2">
              {editable.map((variable) => (
                <div
                  key={variable.id}
                  className="grid gap-2 sm:grid-cols-[16rem_1fr_auto] sm:items-center"
                >
                  <div className="flex flex-col">
                    <span className="font-mono text-xs">{variable.key}</span>
                    {variable.templateVariable?.label && (
                      <span className="text-xs text-muted-foreground">
                        {variable.templateVariable.label}
                      </span>
                    )}
                  </div>
                  <Input
                    value={values[variable.key] ?? ""}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        [variable.key]: event.target.value,
                      }))
                    }
                  />
                  {!variable.isTemplateVariable && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("server.startup.deleteVariable")}
                      disabled={deleteVariable.isPending}
                      onClick={() => deleteVariable.mutate(variable.id)}
                    >
                      <Trash2Icon />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-[16rem_1fr_auto]">
            <Input
              value={newKey}
              placeholder={t("server.startup.variableKey")}
              className="font-mono"
              onChange={(event) => setNewKey(event.target.value.toUpperCase())}
            />
            <Input
              value={newValue}
              placeholder={t("server.startup.variableValue")}
              onChange={(event) => setNewValue(event.target.value)}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={saveVariables.isPending || !newKey.trim()}
              onClick={() => {
                saveVariables.mutate([{ key: newKey.trim(), value: newValue }])
                setNewKey("")
                setNewValue("")
              }}
            >
              <PlusIcon />
              {t("server.startup.addVariable")}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              disabled={saveVariables.isPending || editable.length === 0}
              onClick={() =>
                saveVariables.mutate(
                  editable.map((variable) => ({
                    key: variable.key,
                    value: values[variable.key] ?? "",
                  }))
                )
              }
            >
              {saveVariables.isPending ? <Spinner /> : <SaveIcon />}
              {t("common.save")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={syncVariables.isPending}
              onClick={() => syncVariables.mutate()}
            >
              {syncVariables.isPending && <Spinner />}
              {t("server.startup.syncRuntime")}
            </Button>
            {saved === "variables" && (
              <span className="text-xs text-muted-foreground">
                {t("server.startup.saved")}
              </span>
            )}
            {saved === "sync" && (
              <span className="text-xs text-muted-foreground">
                {t("server.startup.synced")}
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("server.startup.restart")}</CardTitle>
          <CardDescription>{t("server.startup.restartHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {policy && (
            <>
              <label className="flex items-center justify-between gap-4 text-sm">
                <span>{t("server.startup.restartEnabled")}</span>
                <Switch
                  checked={policy.crashAutoRestart}
                  onCheckedChange={(checked) =>
                    setPolicy({ ...policy, crashAutoRestart: checked })
                  }
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  {t("server.startup.restartInterval")}
                  <Input
                    type="number"
                    min={60}
                    max={3600}
                    value={policy.minIntervalSeconds}
                    onChange={(event) =>
                      setPolicy({
                        ...policy,
                        minIntervalSeconds: Number(event.target.value),
                      })
                    }
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  {t("server.startup.restartPerHour")}
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={policy.maxRestartsPerHour}
                    onChange={(event) =>
                      setPolicy({
                        ...policy,
                        maxRestartsPerHour: Number(event.target.value),
                      })
                    }
                  />
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  disabled={savePolicy.isPending || !policy}
                  onClick={() => policy && savePolicy.mutate(policy)}
                >
                  {savePolicy.isPending ? <Spinner /> : <SaveIcon />}
                  {t("common.save")}
                </Button>
                {saved === "policy" && (
                  <span className="text-xs text-muted-foreground">
                    {t("server.startup.saved")}
                  </span>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
