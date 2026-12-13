import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  CpuIcon,
  HardDriveIcon,
  MemoryStickIcon,
  MinusIcon,
  NetworkIcon,
  PlusIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group"
import { useI18n } from "@/i18n"
import { billingApi } from "@/lib/api/billing"
import type { AddonValues, Subscription } from "@/lib/api/types"
import { formatCpu, formatMemory, formatMoney } from "@/lib/format"

const ADDON_KEYS = [
  "cpuCores",
  "memoryGb",
  "diskGb",
  "bandwidthMbps",
] as const

type AddonKey = (typeof ADDON_KEYS)[number]

function serverUuid(subscription: Subscription) {
  const server = subscription.server
  if (typeof server === "string") {
    return server || subscription.serverId
  }
  return subscription.serverId ?? server?.uuid ?? server?.id
}

export function ChangeConfigDialog({
  subscription,
  open,
  currency,
  onOpenChange,
  onChanged,
}: {
  subscription: Subscription | null
  open: boolean
  currency: string
  onOpenChange: (open: boolean) => void
  onChanged: (message: string) => void
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const uuid = subscription ? (serverUuid(subscription) ?? "") : ""
  const currentPlanId = subscription?.plan?.id ?? ""
  const currentPrice = Number(subscription?.plan?.priceMonthly ?? 0)
  const currentPlanName = subscription?.plan?.name ?? subscription?.planName ?? "-"
  const server = subscription?.server
  const serverName =
    subscription?.serverName ||
    (server && typeof server === "object" ? server.name : undefined) ||
    "-"

  const [selectedPlanId, setSelectedPlanId] = useState("")
  const [tier, setTier] = useState("")
  const [addonValues, setAddonValues] = useState<AddonValues>({})
  const [error, setError] = useState("")

  const plans = useQuery({
    queryKey: ["account", "switch-plans", uuid],
    queryFn: () => billingApi.switchPlans(uuid),
    enabled: open && Boolean(uuid),
    retry: false,
  })
  const quote = useQuery({
    queryKey: ["account", "addons", uuid],
    queryFn: () => billingApi.addonQuote(uuid),
    enabled: open && Boolean(uuid),
    retry: false,
  })

  useEffect(() => {
    if (open) {
      setSelectedPlanId(currentPlanId)
      setTier("")
      setAddonValues({})
      setError("")
    }
  }, [open, currentPlanId, subscription?.id])

  useEffect(() => {
    if (!open || !plans.data) {
      return
    }
    const active = plans.data.results.filter((plan) => plan.isActive !== false)
    const performance = active.find((plan) => {
      const slug = plan.cpuTier?.slug?.toLowerCase() ?? ""
      return slug.includes("perf") || (plan.cpuTier?.name ?? "").includes("性能")
    })
    const current = active.find((plan) => plan.id === currentPlanId)
    setTier(
      performance?.cpuTier?.slug ?? current?.cpuTier?.slug ?? ""
    )
  }, [open, plans.data, currentPlanId])

  useEffect(() => {
    if (open && quote.data?.addons) {
      setAddonValues({ ...quote.data.addons })
    }
  }, [open, quote.data])

  function refresh() {
    void queryClient.invalidateQueries({
      queryKey: ["account", "subscriptions"],
    })
    void queryClient.invalidateQueries({ queryKey: ["account", "invoices"] })
    void queryClient.invalidateQueries({ queryKey: ["account", "membership"] })
  }

  const changePlan = useMutation({
    mutationFn: () =>
      billingApi.changePlan(uuid, {
        planId: selectedPlanId,
        memoryMb: selectedPlan?.memoryMb,
        diskMb: selectedPlan?.diskMb,
        cpuPercent: selectedPlan?.cpuPercent,
      }),
    onSuccess: (result) => {
      refresh()
      const cross = result.crossTierUpgrade
      const invoiceAmount = Number(
        result.planChange?.upgradeInvoiceAmount ?? 0
      )
      let message = t("account.changePlanSaved")
      if (cross?.queued) {
        message = t("account.crossTierUpgradeStarted", {
          plan: cross.targetPlanName ?? "",
        })
      } else if (cross && !cross.completed) {
        message = t("account.crossTierUpgradeFailed")
      } else if (result.planChange?.upgradeInvoiceId && invoiceAmount > 0) {
        message = t("account.changePlanSavedInvoice", {
          amount: formatMoney(invoiceAmount, currency),
        })
      }
      onChanged(message)
      onOpenChange(false)
    },
    onError: (cause) =>
      setError(
        cause instanceof Error
          ? cause.message
          : t("account.changeConfigPlanFailed")
      ),
  })

  const saveAddons = useMutation({
    mutationFn: () =>
      billingApi.saveAddons(uuid, {
        cpuCores: Number(addonValues.cpuCores ?? 0),
        memoryGb: Number(addonValues.memoryGb ?? 0),
        diskGb: Number(addonValues.diskGb ?? 0),
        bandwidthMbps: Number(addonValues.bandwidthMbps ?? 0),
      }),
    onSuccess: (result) => {
      refresh()
      void queryClient.invalidateQueries({
        queryKey: ["account", "addons", uuid],
      })
      const invoiceAmount = Number(result.upgradeInvoiceAmount ?? 0)
      let message = t("account.addonsSaved")
      if (result.upgradeInvoiceId && invoiceAmount > 0) {
        message = t("account.addonsUpgraded", {
          amount: formatMoney(invoiceAmount, currency),
        })
      } else if (Number(result.priceDelta ?? 0) < 0) {
        message = t("account.addonsDowngraded")
      }
      onChanged(message)
      onOpenChange(false)
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : t("account.addonsSaveFailed")
      ),
  })

  const selectablePlans = (plans.data?.results ?? []).filter(
    (plan) => plan.isActive !== false
  )
  const tierOrder: string[] = []
  const tierNames = new Map<string, string>()
  for (const plan of selectablePlans) {
    const slug = plan.cpuTier?.slug ?? ""
    if (!tierNames.has(slug)) {
      tierNames.set(slug, plan.cpuTier?.name ?? "")
      tierOrder.push(slug)
    }
  }
  const tierOptions = tierOrder
    .filter((slug) => Boolean(tierNames.get(slug)))
    .map((slug) => ({ slug, name: tierNames.get(slug) ?? "" }))
  const planGroups = tierOrder
    .filter((slug) => !tier || slug === tier)
    .map((slug) => ({
      slug,
      name: tierNames.get(slug) ?? "",
      plans: selectablePlans.filter(
        (plan) => (plan.cpuTier?.slug ?? "") === slug
      ),
    }))
    .filter((group) => group.plans.length > 0)
  const selectedPlan =
    selectablePlans.find((plan) => plan.id === selectedPlanId) ?? null
  const planDelta = selectedPlan
    ? Number(selectedPlan.priceMonthly ?? 0) - currentPrice
    : 0
  const planChanged = Boolean(
    selectedPlan && selectedPlan.id !== currentPlanId
  )

  const addonsSupported = quote.data?.addonsSupported !== false
  const addonRows = addonsSupported && quote.data
    ? [
        {
          key: "cpuCores" as AddonKey,
          icon: CpuIcon,
          label: t("account.addonCpu"),
          base: `${Number(quote.data.plan?.cpuPercent ?? 0) / 100} ${t("account.addonUnitCore")}`,
          unitPrice: Number(quote.data.unitPrices?.cpuCore ?? 0),
          max: Number(quote.data.limits?.cpuCores ?? 0),
        },
        {
          key: "memoryGb" as AddonKey,
          icon: MemoryStickIcon,
          label: t("account.addonMemory"),
          base: formatMemory(quote.data.plan?.memoryMb),
          unitPrice: Number(quote.data.unitPrices?.memoryGb ?? 0),
          max: Number(quote.data.limits?.memoryGb ?? 0),
        },
        {
          key: "diskGb" as AddonKey,
          icon: HardDriveIcon,
          label: t("account.addonDisk"),
          base: formatMemory(quote.data.plan?.diskMb),
          unitPrice: Number(quote.data.unitPrices?.diskGb ?? 0),
          max: Number(quote.data.limits?.diskGb ?? 0),
        },
        {
          key: "bandwidthMbps" as AddonKey,
          icon: NetworkIcon,
          label: t("account.addonBandwidth"),
          base: `${Number(quote.data.plan?.bandwidthMbps ?? 0)} Mbps`,
          unitPrice: Number(quote.data.unitPrices?.bandwidthMbps ?? 0),
          max: Number(quote.data.limits?.bandwidthMbps ?? 0),
        },
      ]
    : []

  const addonsTotal = addonRows.reduce(
    (sum, row) => sum + row.unitPrice * Number(addonValues[row.key] ?? 0),
    0
  )
  const addonsDirty = addonRows.some(
    (row) =>
      Number(addonValues[row.key] ?? 0) !==
      Number(quote.data?.addons?.[row.key] ?? 0)
  )
  const addonsDelta = addonsTotal - Number(quote.data?.addonMonthlyPrice ?? 0)

  function step(key: AddonKey, delta: number, max: number) {
    const next = Math.min(
      Math.max(Number(addonValues[key] ?? 0) + delta, 0),
      Math.max(max, 0)
    )
    setAddonValues((current) => ({ ...current, [key]: next }))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("account.changeConfigTitle")}</DialogTitle>
          <DialogDescription>
            {serverName} · {currentPlanName}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <section className="flex flex-col gap-3">
            <h4 className="text-sm font-medium">
              {t("account.changePlanSection")}
            </h4>
            {plans.isLoading ? (
              <Spinner />
            ) : plans.isError ? (
              <p className="text-sm text-muted-foreground">
                {t("account.changeConfigLoadFailed")}
              </p>
            ) : selectablePlans.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("account.changePlanEmpty")}
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {tierOptions.length > 1 && (
                  <ToggleGroup
                    aria-label={t("account.changePlanSection")}
                    value={[tier || "all"]}
                    onValueChange={(value) =>
                      setTier(value[0] === "all" ? "" : (value[0] ?? ""))
                    }
                    variant="outline"
                    size="sm"
                    spacing={1}
                    className="flex-wrap"
                  >
                    {[
                      { slug: "all", name: t("account.planTierAll") },
                      ...tierOptions,
                    ].map((option) => (
                      <ToggleGroupItem
                        key={option.slug}
                        value={option.slug}
                      >
                        {option.name}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                )}
                {planGroups.map((group) => (
                  <div
                    key={group.slug || "all"}
                    className="flex flex-col gap-2"
                  >
                    {group.name && (
                      <span className="text-xs font-medium text-muted-foreground">
                        {group.name}
                      </span>
                    )}
                    <div className="grid gap-2 sm:grid-cols-3">
                      {group.plans.map((plan) => {
                        const active = plan.id === selectedPlanId
                        return (
                          <button
                            key={plan.id}
                            type="button"
                            className={
                              active
                                ? "flex flex-col gap-1 rounded-lg border border-primary bg-primary/5 p-3 text-left"
                                : "flex flex-col gap-1 rounded-lg border p-3 text-left hover:border-primary/40"
                            }
                            onClick={() => setSelectedPlanId(plan.id)}
                          >
                            <span className="flex items-center justify-between gap-2 text-sm font-medium">
                              {plan.name ?? "-"}
                              {plan.id === currentPlanId && (
                                <Badge variant="secondary">
                                  {t("account.changePlanCurrent")}
                                </Badge>
                              )}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {formatMemory(plan.memoryMb)} ·{" "}
                              {formatMemory(plan.diskMb)} ·{" "}
                              {formatCpu(plan.cpuPercent)}
                            </span>
                            <span className="text-sm">
                              {formatMoney(plan.priceMonthly, currency)}
                              <span className="text-xs text-muted-foreground">
                                {t("common.perMonth")}
                              </span>
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                {planDelta > 0
                  ? t("account.changePlanDeltaUp", {
                      amount: formatMoney(planDelta, currency),
                    })
                  : planDelta < 0
                    ? t("account.changePlanDeltaDown", {
                        amount: formatMoney(Math.abs(planDelta), currency),
                      })
                    : t("account.changePlanDeltaSame")}
              </span>
              <Button
                size="sm"
                disabled={!planChanged || changePlan.isPending}
                onClick={() => changePlan.mutate()}
              >
                {changePlan.isPending && <Spinner />}
                {t("account.changePlanConfirm")}
              </Button>
            </div>
          </section>

          <section className="flex flex-col gap-3 border-t pt-4">
            <div className="flex flex-col gap-0.5">
              <h4 className="text-sm font-medium">
                {t("account.addonsTitle")}
              </h4>
              <p className="text-xs text-muted-foreground">
                {t("account.addonsHint")}
              </p>
            </div>
            {quote.isLoading ? (
              <Spinner />
            ) : quote.isError || !addonsSupported ? (
              <p className="text-sm text-muted-foreground">
                {t("account.addonsUnsupported")}
              </p>
            ) : (
              <>
                <div className="grid gap-2 sm:grid-cols-2">
                  {addonRows.map((row) => {
                    const value = Number(addonValues[row.key] ?? 0)
                    return (
                      <div
                        key={row.key}
                        className="flex items-center justify-between gap-3 rounded-lg border p-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                            <row.icon className="size-3.5" />
                          </span>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm">{row.label}</span>
                            <span className="text-xs text-muted-foreground">
                              {t("account.addonIncluded", { value: row.base })}
                              {" · "}
                              {row.unitPrice > 0
                                ? t("account.addonUnitPrice", {
                                    price: formatMoney(
                                      row.unitPrice,
                                      currency
                                    ),
                                  })
                                : "-"}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="icon-sm"
                            variant="outline"
                            aria-label="-"
                            disabled={value <= 0 || saveAddons.isPending}
                            onClick={() => step(row.key, -1, row.max)}
                          >
                            <MinusIcon />
                          </Button>
                          <span className="w-8 text-center text-sm tabular-nums">
                            {value}
                          </span>
                          <Button
                            size="icon-sm"
                            variant="outline"
                            aria-label="+"
                            disabled={value >= row.max || saveAddons.isPending}
                            onClick={() => step(row.key, 1, row.max)}
                          >
                            <PlusIcon />
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {t("account.addonMonthlyTotal", {
                      amount: formatMoney(addonsTotal, currency),
                    })}
                    {" · "}
                    {addonsDelta > 0
                      ? t("account.addonUpgradeNote", {
                          amount: formatMoney(addonsDelta, currency),
                        })
                      : addonsDelta < 0
                        ? t("account.addonDowngradeNote")
                        : t("account.changePlanDeltaSame")}
                  </span>
                  <Button
                    size="sm"
                    disabled={!addonsDirty || saveAddons.isPending}
                    onClick={() => saveAddons.mutate()}
                  >
                    {saveAddons.isPending && <Spinner />}
                    {t("account.addonApply")}
                  </Button>
                </div>
              </>
            )}
          </section>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("account.changeConfigClose")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
