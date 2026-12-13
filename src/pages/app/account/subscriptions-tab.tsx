import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  CreditCardIcon,
  DownloadIcon,
  RefreshCwIcon,
  Settings2Icon,
  XCircleIcon,
} from "lucide-react"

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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useI18n } from "@/i18n"
import type { MessageKey } from "@/i18n"
import { billingApi } from "@/lib/api/billing"
import { couponsApi } from "@/lib/api/coupons"
import type { Invoice, RenewalOption, Subscription } from "@/lib/api/types"
import { formatDate, formatDateTime, formatMoney } from "@/lib/format"

import { ChangeConfigDialog } from "./change-config-dialog"

const PAGE_SIZE = 10

const subscriptionStatuses = [
  "all",
  "active",
  "past_due",
  "suspended",
  "cancelled",
] as const
const invoiceStatuses = ["all", "open", "paid", "void"] as const

function statusLabel(t: (key: MessageKey) => string, status: string) {
  const map: Record<string, MessageKey> = {
    active: "account.statusActive",
    past_due: "account.statusPastDue",
    suspended: "account.statusSuspended",
    cancelled: "account.statusCancelled",
    draft: "account.statusDraft",
    open: "account.statusOpen",
    paid: "account.statusPaid",
    void: "account.statusVoid",
  }
  return map[status] ? t(map[status]) : status
}

function statusClass(status: string) {
  if (status === "active" || status === "paid") {
    return "border-transparent bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
  }
  if (status === "past_due" || status === "suspended" || status === "open") {
    return "border-transparent bg-amber-500/15 text-amber-600 dark:text-amber-400"
  }
  return "border-transparent bg-muted text-muted-foreground"
}

function daysLeft(end?: string) {
  if (!end) {
    return null
  }
  const target = new Date(end).getTime()
  if (!Number.isFinite(target)) {
    return null
  }
  return Math.ceil((target - Date.now()) / 86_400_000)
}

function aiTokensUsed(subscription: Subscription) {
  const usage = subscription.usage
  return Number(
    usage?.ai_tokens ??
      usage?.aiTokens ??
      subscription.ai_tokens ??
      subscription.aiTokensUsed ??
      0
  )
}

function serverIdOf(subscription: Subscription) {
  const server = subscription.server
  if (typeof server === "string") {
    return server || subscription.serverId
  }
  return subscription.serverId ?? server?.uuid ?? server?.id
}

function serverNameOf(subscription: Subscription) {
  if (subscription.serverName) {
    return subscription.serverName
  }
  const server = subscription.server
  return typeof server === "object" ? server?.name : undefined
}

export function AccountSubscriptionsTab({ currency }: { currency: string }) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [configuring, setConfiguring] = useState<Subscription | null>(null)

  const subscriptions = useQuery({
    queryKey: ["account", "subscriptions"],
    queryFn: () => billingApi.subscriptions({ limit: 50 }),
  })
  const invoices = useQuery({
    queryKey: ["account", "invoices"],
    queryFn: () => billingApi.invoices({ limit: 50 }),
  })

  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  const subscriptionRows = subscriptions.data?.results ?? []
  const filteredSubscriptions = subscriptionRows.filter((row) => {
    const haystack =
      `${row.plan?.name ?? row.planName ?? ""} ${row.serverName ?? ""}`.toLowerCase()
    if (search && !haystack.includes(search.toLowerCase())) {
      return false
    }
    if (status !== "all" && row.status !== status) {
      return false
    }
    return true
  })
  const activeCount = subscriptionRows.filter(
    (row) => row.status === "active"
  ).length
  const pastDueCount = subscriptionRows.filter(
    (row) => row.status === "past_due"
  ).length

  const invoiceRows = invoices.data?.results ?? []
  const [invoiceSearch, setInvoiceSearch] = useState("")
  const [invoiceStatus, setInvoiceStatus] = useState("all")
  const [invoicePage, setInvoicePage] = useState(0)
  const filteredInvoices = invoiceRows.filter((row) => {
    const haystack =
      `${row.number ?? ""} ${row.planName ?? ""} ${row.serverName ?? ""} ${row.id}`.toLowerCase()
    if (invoiceSearch && !haystack.includes(invoiceSearch.toLowerCase())) {
      return false
    }
    if (invoiceStatus !== "all" && row.status !== invoiceStatus) {
      return false
    }
    return true
  })

  const statusItems = {
    all: t("account.filterAllStates"),
    active: t("account.statusActive"),
    past_due: t("account.statusPastDue"),
    suspended: t("account.statusSuspended"),
    cancelled: t("account.statusCancelled"),
  }
  const invoiceStatusItems = {
    all: t("account.filterAllStates"),
    open: t("account.statusOpen"),
    paid: t("account.statusPaid"),
    void: t("account.statusVoid"),
  }

  const invoicePages = Math.max(
    1,
    Math.ceil(filteredInvoices.length / PAGE_SIZE)
  )
  const invoiceSlice = filteredInvoices.slice(
    invoicePage * PAGE_SIZE,
    invoicePage * PAGE_SIZE + PAGE_SIZE
  )
  const openInvoices = invoiceRows.filter(
    (row) => row.status === "open" || row.status === "past_due"
  )

  function unpaidInvoiceFor(subscription: Subscription) {
    return (
      openInvoices.find(
        (invoice) => invoice.subscriptionId === subscription.id
      ) ?? null
    )
  }

  const [renewing, setRenewing] = useState<Subscription | null>(null)
  const [cycle, setCycle] = useState("monthly")
  const [couponId, setCouponId] = useState("")
  const renewOptions = useQuery({
    queryKey: ["account", "renewal-options", renewing?.id],
    queryFn: () => billingApi.renewalOptions(renewing?.id ?? ""),
    enabled: Boolean(renewing),
    retry: false,
  })
  const coupons = useQuery({
    queryKey: ["account", "coupons"],
    queryFn: couponsApi.list,
    enabled: Boolean(renewing),
    retry: false,
  })
  const availableCoupons = (coupons.data?.results ?? []).filter(
    (coupon) => (coupon.status ?? "available") === "available"
  )
  const options: RenewalOption[] = renewOptions.data?.options?.length
    ? renewOptions.data.options
    : (renewOptions.data?.plans ?? []).flatMap((plan) => plan.options ?? [])
  const currentOption =
    options.find((option) => option.cycle === cycle) ?? options[0] ?? null
  const selectedCoupon = availableCoupons.find(
    (coupon) => coupon.id === couponId
  )
  const couponDiscount = Number(selectedCoupon?.discountValue ?? 0)
  const optionPrice = Number(
    currentOption?.price ?? currentOption?.totalPrice ?? 0
  )
  const payable = Math.max(optionPrice - couponDiscount, 0)

  const renew = useMutation({
    mutationFn: () =>
      billingApi.renewSubscription(renewing?.id ?? "", {
        billingCycle: cycle,
        ...(couponId ? { couponId } : {}),
      }),
    onSuccess: () => {
      setError("")
      setRenewing(null)
      setCouponId("")
      void queryClient.invalidateQueries({
        queryKey: ["account", "subscriptions"],
      })
      void queryClient.invalidateQueries({ queryKey: ["account", "invoices"] })
      void queryClient.invalidateQueries({ queryKey: ["account", "wallet"] })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : t("account.renewFailed")
      ),
  })

  const [paying, setPaying] = useState<Invoice | null>(null)
  const [payCouponId, setPayCouponId] = useState("")
  const payCoupons = useQuery({
    queryKey: ["account", "coupons"],
    queryFn: couponsApi.list,
    enabled: Boolean(paying),
    retry: false,
  })
  const payCouponList = (payCoupons.data?.results ?? []).filter(
    (coupon) => (coupon.status ?? "available") === "available"
  )
  const payCoupon = payCouponList.find((coupon) => coupon.id === payCouponId)
  const payAmount = Math.max(
    Number(paying?.amount ?? 0) - Number(payCoupon?.discountValue ?? 0),
    0
  )

  const pay = useMutation({
    mutationFn: () =>
      billingApi.payInvoice(paying?.id ?? "", {
        paymentMethod: "wallet",
        ...(payCouponId ? { couponId: payCouponId } : {}),
      }),
    onSuccess: () => {
      setError("")
      setPaying(null)
      setPayCouponId("")
      void queryClient.invalidateQueries({ queryKey: ["account", "invoices"] })
      void queryClient.invalidateQueries({
        queryKey: ["account", "subscriptions"],
      })
      void queryClient.invalidateQueries({ queryKey: ["account", "wallet"] })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : t("account.payInvoiceFailed")
      ),
  })

  const receipt = useMutation({
    mutationFn: (id: string) => billingApi.receipt(id),
    onError: (cause) =>
      setError(
        cause instanceof Error
          ? cause.message
          : t("account.downloadReceiptFailed")
      ),
  })

  const toggleAutoRenew = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      billingApi.setAutoRenew(id, enabled),
    onSuccess: () => {
      setError("")
      void queryClient.invalidateQueries({
        queryKey: ["account", "subscriptions"],
      })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error
          ? cause.message
          : t("account.autoRenewToggleFailed")
      ),
  })

  const [cancelling, setCancelling] = useState<Subscription | null>(null)
  const refundQuote = useQuery({
    queryKey: ["account", "refund-quote", cancelling?.id],
    queryFn: () => billingApi.refundQuote(cancelling?.id ?? ""),
    enabled: Boolean(cancelling),
    retry: false,
  })
  const cancelSubscription = useMutation({
    mutationFn: () => billingApi.cancelSubscription(cancelling?.id ?? ""),
    onSuccess: () => {
      setError("")
      setCancelling(null)
      void queryClient.invalidateQueries({
        queryKey: ["account", "subscriptions"],
      })
      void queryClient.invalidateQueries({ queryKey: ["account", "wallet"] })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error
          ? cause.message
          : t("account.cancelSubscriptionFailed")
      ),
  })

  const summary = useMemo(() => {
    const parts = [t("account.countActive", { count: activeCount })]
    if (pastDueCount > 0) {
      parts.push(t("account.countPastDue", { count: pastDueCount }))
    }
    return parts.join(" · ")
  }, [t, activeCount, pastDueCount])

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {notice && (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("account.subscriptionsTab")}</CardTitle>
          <CardDescription>{t("account.subscriptionsIntro")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-2">
            <Input
              className="max-w-64"
              value={search}
              placeholder={t("account.searchSubscriptions")}
              onChange={(event) => {
                setSearch(event.target.value)
              }}
            />
            <Select
              items={statusItems}
              value={status}
              onValueChange={(value) => setStatus(value ?? "all")}
            >
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {subscriptionStatuses.map((value) => (
                    <SelectItem key={value} value={value}>
                      {statusItems[value]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <span className="flex h-8 items-center text-xs text-muted-foreground">
              {summary}
            </span>
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto"
              disabled={subscriptions.isFetching || invoices.isFetching}
              onClick={() => {
                void subscriptions.refetch()
                void invoices.refetch()
              }}
            >
              {subscriptions.isFetching || invoices.isFetching ? (
                <Spinner />
              ) : (
                <RefreshCwIcon />
              )}
              {t("common.refresh")}
            </Button>
          </div>

          {subscriptions.isLoading ? (
            <Spinner />
          ) : filteredSubscriptions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {subscriptionRows.length === 0
                ? t("account.emptySubscriptions")
                : t("account.emptySubscriptionsFiltered")}
            </p>
          ) : (
            <div className="grid gap-3">
              {filteredSubscriptions.map((subscription) => {
                const invoice = unpaidInvoiceFor(subscription)
                const left = daysLeft(subscription.currentPeriodEnd)
                const serverId = serverIdOf(subscription)
                return (
                  <div
                    key={subscription.id}
                    className="flex flex-col gap-3 rounded-lg border p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="flex flex-wrap items-center gap-2 font-medium">
                          {subscription.plan?.name ??
                            subscription.planName ??
                            "-"}
                          <Badge className={statusClass(subscription.status)}>
                            {statusLabel(t, subscription.status)}
                          </Badge>
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {serverNameOf(subscription) || "-"}
                          {left !== null && (
                            <>
                              {" · "}
                              {left < 0
                                ? t("account.daysOverdue", {
                                    days: Math.abs(left),
                                  })
                                : t("account.daysLeft", { days: left })}
                            </>
                          )}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {serverId &&
                          subscription.status === "active" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setNotice("")
                                setConfiguring(subscription)
                              }}
                            >
                              <Settings2Icon />
                              {t("account.btnChangeConfig")}
                            </Button>
                          )}
                        {invoice ? (
                          <>
                            <span className="text-xs text-muted-foreground">
                              {t("account.unpaidAmount")}{" "}
                              <strong className="text-foreground">
                                {formatMoney(
                                  invoice.amount ?? 0,
                                  invoice.currency ?? currency
                                )}
                              </strong>
                            </span>
                            <Button
                              size="sm"
                              onClick={() => setPaying(invoice)}
                            >
                              <CreditCardIcon />
                              {t("account.btnPay")}
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => {
                              setCouponId("")
                              setCycle(
                                (
                                  subscription as unknown as {
                                    billingCycle?: string
                                  }
                                ).billingCycle ?? "monthly"
                              )
                              setRenewing(subscription)
                            }}
                          >
                            {t("account.btnRenew")}
                          </Button>
                        )}
                        {subscription.status === "active" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setCancelling(subscription)}
                          >
                            <XCircleIcon />
                            {t("account.cancelSubscriptionTitle")}
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="grid gap-2 text-xs sm:grid-cols-4">
                      <div className="flex flex-col">
                        <span className="text-muted-foreground">
                          {t("account.colPeriodEnd")}
                        </span>
                        <span>
                          {formatDateTime(subscription.currentPeriodEnd)}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-muted-foreground">
                          {t("account.price")}
                        </span>
                        <span>
                          {t("account.monthlyPrice", {
                            price: formatMoney(
                              subscription.plan?.priceMonthly ?? 0,
                              currency
                            ),
                          })}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-muted-foreground">
                          {t("account.autoRenewLabel")}
                        </span>
                        <Switch
                          size="sm"
                          checked={subscription.autoRenew !== false}
                          disabled={toggleAutoRenew.isPending}
                          onCheckedChange={(checked) =>
                            toggleAutoRenew.mutate({
                              id: subscription.id,
                              enabled: Boolean(checked),
                            })
                          }
                        />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-muted-foreground">
                          {t("account.colAiTokens")}
                        </span>
                        <span>
                          {aiTokensUsed(subscription).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("account.invoiceHistoryTitle")}</CardTitle>
          <CardDescription>{t("account.subscriptionsIntro")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <Input
              className="max-w-72"
              value={invoiceSearch}
              placeholder={t("account.searchInvoices")}
              onChange={(event) => {
                setInvoiceSearch(event.target.value)
                setInvoicePage(0)
              }}
            />
            <Select
              items={invoiceStatusItems}
              value={invoiceStatus}
              onValueChange={(value) => {
                setInvoiceStatus(value ?? "all")
                setInvoicePage(0)
              }}
            >
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {invoiceStatuses.map((value) => (
                    <SelectItem key={value} value={value}>
                      {invoiceStatusItems[value]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setInvoiceSearch("")
                setInvoiceStatus("all")
                setInvoicePage(0)
              }}
            >
              {t("account.resetFilters")}
            </Button>
          </div>

          {invoices.isLoading ? (
            <Spinner />
          ) : invoiceSlice.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {invoiceRows.length === 0
                ? t("account.emptyInvoices")
                : t("account.emptyInvoicesFiltered")}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("account.colNumber")}</TableHead>
                  <TableHead>{t("account.colPlan")}</TableHead>
                  <TableHead>{t("account.colServer")}</TableHead>
                  <TableHead className="w-24">
                    {t("account.colAmount")}
                  </TableHead>
                  <TableHead className="w-24">
                    {t("account.billing.status")}
                  </TableHead>
                  <TableHead className="hidden w-32 md:table-cell">
                    {t("account.colDue")}
                  </TableHead>
                  <TableHead className="w-32" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoiceSlice.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell className="font-mono text-xs">
                      {invoice.number ?? invoice.id}
                    </TableCell>
                    <TableCell>{invoice.planName ?? "-"}</TableCell>
                    <TableCell>{invoice.serverName ?? "-"}</TableCell>
                    <TableCell>
                      {formatMoney(
                        invoice.amount ?? 0,
                        invoice.currency ?? currency
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge className={statusClass(invoice.status)}>
                        {statusLabel(t, invoice.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {formatDate(invoice.paidAt ?? invoice.dueAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      {invoice.status === "open" ||
                      invoice.status === "past_due" ? (
                        <Button size="sm" onClick={() => setPaying(invoice)}>
                          {t("account.payNow")}
                        </Button>
                      ) : invoice.status === "paid" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={receipt.isPending}
                          onClick={() => receipt.mutate(invoice.id)}
                        >
                          <DownloadIcon />
                          {t("account.downloadReceipt")}
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {invoicePages > 1 && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {t("account.pageSummary", {
                  first: invoicePage * PAGE_SIZE + 1,
                  last: Math.min(
                    (invoicePage + 1) * PAGE_SIZE,
                    filteredInvoices.length
                  ),
                  total: filteredInvoices.length,
                })}
              </span>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={invoicePage === 0}
                  onClick={() =>
                    setInvoicePage((page) => Math.max(0, page - 1))
                  }
                >
                  ‹
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={invoicePage >= invoicePages - 1}
                  onClick={() =>
                    setInvoicePage((page) =>
                      Math.min(invoicePages - 1, page + 1)
                    )
                  }
                >
                  ›
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={renewing !== null}
        onOpenChange={(open) => !open && setRenewing(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("account.renewTitle")}</DialogTitle>
            <DialogDescription>
              {t("account.renewHint", {
                plan: renewing?.plan?.name ?? renewing?.planName ?? "",
              })}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            {renewOptions.isLoading ? (
              <Spinner />
            ) : options.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("account.renewNoOptions")}
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-3">
                {options.map((option) => (
                  <button
                    key={option.cycle}
                    type="button"
                    className={
                      (currentOption?.cycle ?? cycle) === option.cycle
                        ? "flex flex-col items-start gap-0.5 rounded-lg border border-primary bg-primary/5 p-2 text-left"
                        : "flex flex-col items-start gap-0.5 rounded-lg border p-2 text-left"
                    }
                    onClick={() => setCycle(option.cycle ?? "monthly")}
                  >
                    <strong className="text-sm">
                      {t(
                        `common.billingCycle.${option.cycle ?? "monthly"}` as MessageKey
                      )}
                    </strong>
                    <span className="text-xs">
                      {formatMoney(
                        option.price ?? option.totalPrice ?? 0,
                        currency
                      )}
                    </span>
                    {option.months &&
                      option.months > 1 &&
                      option.monthlyEquivalent && (
                        <span className="text-xs text-muted-foreground">
                          {t("account.renewMonthlyEq", {
                            price: formatMoney(
                              option.monthlyEquivalent,
                              currency
                            ),
                          })}
                        </span>
                      )}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-1.5 text-sm">
              {t("account.renewCouponTitle")}
              {availableCoupons.length === 0 ? (
                <span className="text-xs text-muted-foreground">
                  {t("account.renewCouponEmpty")}
                </span>
              ) : (
                <select
                  className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none dark:bg-input/30"
                  value={couponId}
                  onChange={(event) => setCouponId(event.target.value)}
                >
                  <option value="">{t("account.payCouponNone")}</option>
                  {availableCoupons.map((coupon) => (
                    <option key={coupon.id} value={coupon.id}>
                      {coupon.name || coupon.code || coupon.id}
                      {coupon.discountValue
                        ? ` · -${coupon.discountValue}`
                        : ""}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {t("account.payCouponPayable", {
                  amount: formatMoney(payable, currency),
                })}
              </span>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setRenewing(null)}>
                  {t("account.notNow")}
                </Button>
                <Button
                  disabled={renew.isPending || options.length === 0}
                  onClick={() => renew.mutate()}
                >
                  {renew.isPending && <Spinner />}
                  {t("account.btnRenew")}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={paying !== null}
        onOpenChange={(open) => !open && setPaying(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("account.payInvoiceTitle")}</DialogTitle>
            <DialogDescription>
              {t("account.payInvoiceWarning")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5 text-sm">
              {t("account.payCouponLabel")}
              <select
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none dark:bg-input/30"
                value={payCouponId}
                onChange={(event) => setPayCouponId(event.target.value)}
              >
                <option value="">{t("account.payCouponNone")}</option>
                {payCouponList.map((coupon) => (
                  <option key={coupon.id} value={coupon.id}>
                    {coupon.name || coupon.code || coupon.id}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {t("account.payCouponPayable", {
                  amount: formatMoney(payAmount, paying?.currency ?? currency),
                })}
              </span>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setPaying(null)}>
                  {t("account.notNow")}
                </Button>
                <Button disabled={pay.isPending} onClick={() => pay.mutate()}>
                  {pay.isPending && <Spinner />}
                  {t("account.payNow")}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={cancelling !== null}
        onOpenChange={(open) => !open && setCancelling(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("account.cancelSubscriptionTitle")}</DialogTitle>
            <DialogDescription>
              {t("account.cancelSubscriptionWarning")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 text-sm">
            {refundQuote.isLoading ? (
              <Spinner />
            ) : (
              <div className="flex flex-col gap-1 rounded-lg border p-3 text-xs">
                <span className="text-muted-foreground">
                  {t("account.refundEstimate")}
                </span>
                <strong className="text-base">
                  {formatMoney(
                    Number(
                      (refundQuote.data as { amount?: string | number })
                        ?.amount ?? 0
                    ),
                    currency
                  )}
                </strong>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setCancelling(null)}>
                {t("account.keepSubscription")}
              </Button>
              <Button
                variant="destructive"
                disabled={cancelSubscription.isPending}
                onClick={() => cancelSubscription.mutate()}
              >
                {cancelSubscription.isPending && <Spinner />}
                {t("account.cancelSubscriptionTitle")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ChangeConfigDialog
        subscription={configuring}
        open={configuring !== null}
        currency={currency}
        onOpenChange={(open) => {
          if (!open) {
            setConfiguring(null)
          }
        }}
        onChanged={(message) => {
          setError("")
          setNotice(message)
        }}
      />
    </div>
  )
}
