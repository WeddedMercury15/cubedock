import { useEffect, useMemo, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useNavigate, useSearch } from "@tanstack/react-router"

import { ErrorState, LoadingState } from "@/components/page-state"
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n"
import { publicApi } from "@/lib/api/public"
import { serversApi } from "@/lib/api/servers"
import { formatCpu, formatMemory, formatMoney } from "@/lib/format"

export function CreateServerPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const search = useSearch({ strict: false }) as {
    plan?: string
    game?: string
  }
  const catalog = useQuery({
    queryKey: ["public", "catalog"],
    queryFn: publicApi.catalog,
    staleTime: 5 * 60_000,
  })

  const [gameSlug, setGameSlug] = useState(search.game ?? "")
  const [templateId, setTemplateId] = useState("")
  const [planSlug, setPlanSlug] = useState(search.plan ?? "")
  const [name, setName] = useState("")
  const [variables, setVariables] = useState<Record<string, string>>({})
  const [error, setError] = useState("")

  const templateDetail = useQuery({
    queryKey: ["server-template", templateId],
    queryFn: () => serversApi.template(templateId),
    enabled: Boolean(templateId),
    staleTime: 5 * 60_000,
  })

  useEffect(() => {
    const list = templateDetail.data?.variables ?? []
    if (list.length === 0) {
      setVariables({})
      return
    }
    const next: Record<string, string> = {}
    for (const variable of list) {
      if (variable.userEditable === false) {
        continue
      }
      next[variable.key] = String(variable.defaultValue ?? "")
    }
    setVariables(next)
  }, [templateDetail.data])

  const games = catalog.data?.games ?? []
  const plans = useMemo(
    () => catalog.data?.plans.filter((plan) => !plan.comingSoon) ?? [],
    [catalog.data]
  )
  const templates = useMemo(
    () =>
      catalog.data?.templates.filter(
        (template) => !gameSlug || template.gameTypeSlug === gameSlug
      ) ?? [],
    [catalog.data, gameSlug]
  )
  const selectedGame = games.find((game) => game.slug === gameSlug)
  const selectedTemplate = templates.find(
    (template) => template.id === templateId
  )
  const selectedPlan = plans.find((plan) => plan.slug === planSlug)

  const gameItems = Object.fromEntries(
    games.map((game) => [game.slug, game.name])
  )
  const templateItems = Object.fromEntries(
    templates.map((template) => [template.id, template.name])
  )
  const planItems = Object.fromEntries(
    plans.map((plan) => [
      plan.slug,
      `${plan.name} · ${formatMoney(plan.priceMonthly)}${t("common.perMonth")}`,
    ])
  )

  useEffect(() => {
    if (!catalog.data) {
      return
    }

    if (!gameSlug && catalog.data.defaultGameSlug) {
      setGameSlug(catalog.data.defaultGameSlug)
    }
    if (!planSlug && catalog.data.recommendedPlanSlug) {
      setPlanSlug(catalog.data.recommendedPlanSlug)
    }
  }, [catalog.data, gameSlug, planSlug])

  useEffect(() => {
    if (!catalog.data) {
      return
    }

    const current = catalog.data.templates.find(
      (template) => template.id === templateId
    )
    if (current && (!gameSlug || current.gameTypeSlug === gameSlug)) {
      return
    }

    const next =
      catalog.data.templates.find(
        (template) =>
          template.id === selectedGame?.primaryTemplateId ||
          template.slug === selectedGame?.primaryTemplateSlug
      ) ??
      catalog.data.templates.find(
        (template) => template.gameTypeSlug === gameSlug
      )

    setTemplateId(next?.id ?? "")
  }, [catalog.data, gameSlug, templateId, selectedGame])

  const create = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        templateId,
        planId: selectedPlan?.id,
        memoryMb: selectedPlan?.memoryMb,
        diskMb: selectedPlan?.diskMb,
        cpuPercent: selectedPlan?.cpuPercent,
        variables,
      }
      const preflight = await serversApi.preflight(payload)
      if (preflight.errors) {
        for (const value of Object.values(preflight.errors)) {
          throw new Error(Array.isArray(value) ? value[0] : value)
        }
      }
      if (preflight.ok === false && preflight.message) {
        throw new Error(preflight.message)
      }
      return serversApi.create(payload)
    },
    onSuccess: async (result) => {
      const uuid = result.server?.uuid ?? result.uuid
      if (uuid) {
        await navigate({
          to: "/server/$uuid/console",
          params: { uuid },
        })
        return
      }

      const orderId = result.orderId ?? result.id
      if (orderId) {
        await navigate({
          to: "/checkout/$orderId",
          params: { orderId },
        })
        return
      }

      await navigate({ to: "/servers" })
    },
    onError: (cause) => {
      setError(cause instanceof Error ? cause.message : t("error.generic"))
    },
  })

  if (catalog.isLoading) {
    return <LoadingState />
  }

  if (catalog.isError) {
    return <ErrorState onRetry={() => void catalog.refetch()} />
  }

  const canSubmit =
    Boolean(name.trim()) && Boolean(templateId) && Boolean(planSlug)

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {t("create.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("create.description")}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader>
            <CardTitle>{t("create.summary")}</CardTitle>
            <CardDescription>{t("create.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel>{t("create.game")}</FieldLabel>
                <Select
                  items={gameItems}
                  value={gameSlug}
                  onValueChange={(value) => setGameSlug(value ?? "")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t("create.selectPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {games.map((game) => (
                        <SelectItem key={game.id} value={game.slug}>
                          {game.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel>{t("create.template")}</FieldLabel>
                <Select
                  items={templateItems}
                  value={templateId}
                  onValueChange={(value) => setTemplateId(value ?? "")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t("create.selectPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {templates.map((template) => (
                        <SelectItem key={template.id} value={template.id}>
                          {template.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel>{t("create.plan")}</FieldLabel>
                <Select
                  items={planItems}
                  value={planSlug}
                  onValueChange={(value) => setPlanSlug(value ?? "")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t("create.selectPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {plans.map((plan) => (
                        <SelectItem key={plan.id} value={plan.slug}>
                          {plan.name} · {formatMoney(plan.priceMonthly)}
                          {t("common.perMonth")}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="server-name">
                  {t("create.name")}
                </FieldLabel>
                <Input
                  id="server-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t("create.namePlaceholder")}
                />
              </Field>

              {(templateDetail.data?.variables ?? [])
                .filter((variable) => variable.userEditable !== false)
                .map((variable) => {
                  const optionItems = Object.fromEntries(
                    (variable.options ?? []).map((option) => [
                      String(option.value ?? ""),
                      option.label ?? String(option.value ?? ""),
                    ])
                  )
                  return (
                    <Field key={variable.key}>
                      <FieldLabel>{variable.label || variable.key}</FieldLabel>
                      {variable.options?.length ? (
                        <Select
                          items={optionItems}
                          value={variables[variable.key] ?? ""}
                          onValueChange={(value) =>
                            setVariables((current) => ({
                              ...current,
                              [variable.key]: value ?? "",
                            }))
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue
                              placeholder={t("create.selectPlaceholder")}
                            />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {(variable.options ?? []).map((option) => (
                                <SelectItem
                                  key={String(option.value ?? "")}
                                  value={String(option.value ?? "")}
                                >
                                  {option.label ?? String(option.value ?? "")}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          value={variables[variable.key] ?? ""}
                          onChange={(event) =>
                            setVariables((current) => ({
                              ...current,
                              [variable.key]: event.target.value,
                            }))
                          }
                        />
                      )}
                      {variable.description && (
                        <p className="text-xs text-muted-foreground">
                          {variable.description}
                        </p>
                      )}
                    </Field>
                  )
                })}
            </FieldGroup>

            {error && (
              <Alert variant="destructive" className="mt-4">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button
              className="mt-5 w-full"
              disabled={!canSubmit || create.isPending}
              onClick={() => {
                setError("")
                create.mutate()
              }}
            >
              {create.isPending && <Spinner data-icon="inline-start" />}
              {create.isPending ? t("create.submitting") : t("create.submit")}
            </Button>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>{t("create.summary")}</CardTitle>
            <CardDescription>
              {selectedGame?.name ?? "—"} · {selectedTemplate?.name ?? "—"}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">{t("create.plan")}</span>
              <Badge variant="secondary">{selectedPlan?.name ?? "—"}</Badge>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                {t("common.memory")}
              </span>
              <span>{formatMemory(selectedPlan?.memoryMb)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">{t("common.disk")}</span>
              <span>{formatMemory(selectedPlan?.diskMb)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">{t("common.cpu")}</span>
              <span>{formatCpu(selectedPlan?.cpuPercent)}</span>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-t pt-3">
              <span className="text-muted-foreground">{t("create.plan")}</span>
              <span className="font-heading text-xl font-semibold">
                {selectedPlan
                  ? `${formatMoney(selectedPlan.priceMonthly)}${t("common.perMonth")}`
                  : "—"}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
