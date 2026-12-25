import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { format } from "date-fns"
import { enUS, zhCN } from "date-fns/locale"
import {
  CalendarDaysIcon,
  CreditCardIcon,
  ExternalLinkIcon,
  GiftIcon,
  RefreshCwIcon,
  TicketIcon,
  WalletIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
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
import { useI18n } from "@/i18n"
import type { MessageKey } from "@/i18n"
import { billingApi } from "@/lib/api/billing"
import {
  couponsApi,
  type Coupon,
  type CouponCenterItem,
} from "@/lib/api/coupons"
import type {
  RechargeOrder,
  WalletDueInvoice,
  WalletTransaction,
} from "@/lib/api/types"
import { formatDate, formatDateTime, formatMoney } from "@/lib/format"
import { RECORD_PAGE_SIZE, RecordPagination } from "./record-pagination"

type Direction = "all" | "in" | "out"

function isIncoming(transaction: WalletTransaction) {
  return !String(transaction.amount ?? "")
    .trim()
    .startsWith("-")
}

function transactionLabel(t: (key: MessageKey) => string, type?: string) {
  const map: Record<string, MessageKey> = {
    recharge: "account.transactionTypes.recharge",
    cdk_redeem: "account.transactionTypes.cdkRedeem",
    refund: "account.transactionTypes.refund",
    credit: "account.transactionTypes.credit",
    debit: "account.transactionTypes.debit",
    adjustment: "account.transactionTypes.adjustment",
    commission: "account.transactionTypes.commission",
    promo_transfer: "account.transactionTypes.promoTransfer",
    withdrawal: "account.transactionTypes.withdrawal",
    points_redeem: "account.transactionTypes.pointsRedeem",
  }
  return type && map[type] ? t(map[type]) : t("account.transactionTypes.other")
}

// Some transactions have no metadata.kind, so fall back to type.
function transactionTitle(
  t: (key: MessageKey) => string,
  row: WalletTransaction
): string {
  const meta = row.metadata ?? {}
  const kind =
    (typeof meta.kind === "string" ? meta.kind : "") || row.type || ""
  const map: Record<string, MessageKey> = {
    recharge: "account.transactionDescriptions.recharge",
    cdk_redeem: "account.transactionDescriptions.cdkRedeem",
    refund: "account.transactionDescriptions.refund",
    credit: "account.transactionDescriptions.credit",
    debit: "account.transactionDescriptions.debit",
    adjustment: "account.transactionDescriptions.adjustment",
    commission: "account.transactionDescriptions.commission",
    promo_transfer: "account.transactionDescriptions.promoTransfer",
    withdrawal: "account.transactionDescriptions.withdrawal",
    points_redeem: "account.transactionDescriptions.pointsRedeem",
    server_order_pay: "account.transactionDescriptions.serverOrderPay",
    server_order_provision_refund:
      "account.transactionDescriptions.provisionFailedRefund",
    renewal_pay: "account.transactionDescriptions.renewal",
    invoice_pay: "account.transactionDescriptions.invoicePay",
    plan_upgrade: "account.transactionDescriptions.planUpgrade",
    plan_downgrade_refund:
      "account.transactionDescriptions.planDowngradeRefund",
    addon_upgrade: "account.transactionDescriptions.addonUpgrade",
    addon_downgrade_refund:
      "account.transactionDescriptions.addonDowngradeRefund",
    cancel_refund: "account.transactionDescriptions.refund",
    ai_topup: "account.transactionDescriptions.aiTopup",
  }
  if (
    kind === "commission" &&
    (meta.source === "referral" || meta.referralScenario)
  ) {
    return t("account.transactionDescriptions.referralCommission")
  }
  return kind && map[kind] ? t(map[kind]) : ""
}

function paymentMethodLabel(t: (key: MessageKey) => string, id: string) {
  const map: Record<string, MessageKey> = {
    wechat_native: "account.paymentWechatNative",
    wechat_h5: "account.paymentWechatH5",
    alipay_page: "account.paymentAlipayPage",
    alipay_wap: "account.paymentAlipayWap",
    demo: "account.paymentDemo",
    manual: "account.paymentManual",
  }
  return map[id] ? t(map[id]) : id
}

function DatePicker({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  const selected = value ? new Date(`${value}T00:00:00`) : undefined
  const { language } = useI18n()
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-36 justify-start font-normal"
          >
            <CalendarDaysIcon />
            {selected ? format(selected, "yyyy-MM-dd") : placeholder}
          </Button>
        }
      />
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(date) => onChange(date ? format(date, "yyyy-MM-dd") : "")}
          locale={language === "zh-CN" ? zhCN : enUS}
          formatters={
            language === "zh-CN"
              ? { formatCaption: (date) => format(date, "yyyy年M月") }
              : undefined
          }
          autoFocus
        />
      </PopoverContent>
    </Popover>
  )
}

export function AccountWalletTab({ currency }: { currency: string }) {
  const { t } = useI18n()
  const queryClient = useQueryClient()

  const wallet = useQuery({
    queryKey: ["account", "wallet"],
    queryFn: billingApi.wallet,
  })
  const orders = useQuery({
    queryKey: ["account", "recharge-orders"],
    queryFn: () => billingApi.rechargeOrders({ limit: 20 }),
  })
  const [orderPage, setOrderPage] = useState(1)
  const orderRows = orders.data?.results ?? []
  const orderPageCount = Math.max(
    1,
    Math.ceil(orderRows.length / RECORD_PAGE_SIZE)
  )
  const orderCurrentPage = Math.min(orderPage, orderPageCount)
  const orderPageRows = orderRows.slice(
    (orderCurrentPage - 1) * RECORD_PAGE_SIZE,
    orderCurrentPage * RECORD_PAGE_SIZE
  )

  const [error, setError] = useState("")
  const pendingOrders = (orders.data?.results ?? []).filter(
    (order) => order.status === "pending"
  )

  const [rechargeOpen, setRechargeOpen] = useState(false)
  const [amount, setAmount] = useState("50")
  const [activeOrder, setActiveOrder] = useState<RechargeOrder | null>(null)
  const [attemptId, setAttemptId] = useState("")
  const [attemptStatus, setAttemptStatus] = useState("")
  const [presentation, setPresentation] = useState<{
    type?: string
    payload?: string
  } | null>(null)

  const methods = useQuery({
    queryKey: ["payment-methods", "recharge", amount],
    queryFn: () =>
      billingApi.paymentMethods({
        context: "recharge",
        platform: /android|iphone|ipad|ipod|mobile|micromessenger/i.test(
          navigator.userAgent
        )
          ? "mobile"
          : "desktop",
        amount,
      }),
    enabled: rechargeOpen && Boolean(activeOrder),
    retry: false,
  })

  const attempt = useQuery({
    queryKey: ["payment-attempt", attemptId],
    queryFn: () => billingApi.paymentAttempt(attemptId),
    enabled: Boolean(attemptId),
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === "paid" ||
        status === "expired" ||
        status === "closed" ||
        status === "failed"
        ? false
        : 2500
    },
  })

  if (attempt.data?.status && attempt.data.status !== attemptStatus) {
    setAttemptStatus(attempt.data.status)
    if (attempt.data.status === "paid") {
      setRechargeOpen(false)
      setActiveOrder(null)
      setAttemptId("")
      setPresentation(null)
      void queryClient.invalidateQueries({ queryKey: ["account", "wallet"] })
      void queryClient.invalidateQueries({
        queryKey: ["account", "recharge-orders"],
      })
    }
  }

  const createOrder = useMutation({
    mutationFn: () =>
      billingApi.createRechargeOrder({
        amount: Number(amount).toFixed(2),
        paymentMethod: "gateway",
      }),
    onSuccess: (order) => {
      setError("")
      setActiveOrder(order)
      void queryClient.invalidateQueries({
        queryKey: ["account", "recharge-orders"],
      })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : t("account.rechargeFailed")
      ),
  })

  const cancelOrder = useMutation({
    mutationFn: (id: string) => billingApi.cancelRechargeOrder(id),
    onSuccess: () => {
      setError("")
      void queryClient.invalidateQueries({
        queryKey: ["account", "recharge-orders"],
      })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error
          ? cause.message
          : t("account.rechargeCancelFailed")
      ),
  })

  const cancelAll = useMutation({
    mutationFn: async () => {
      let count = 0
      for (const order of pendingOrders) {
        await billingApi.cancelRechargeOrder(order.id)
        count += 1
      }
      return count
    },
    onSuccess: () => {
      setError("")
      void queryClient.invalidateQueries({
        queryKey: ["account", "recharge-orders"],
      })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error
          ? cause.message
          : t("account.rechargeCancelFailed")
      ),
  })

  const checkout = useMutation({
    mutationFn: (method: string) =>
      billingApi.checkoutRechargeOrder(activeOrder?.id ?? "", {
        method,
        returnUrl: `${window.location.origin}/payments/return`,
      }),
    onSuccess: (data) => {
      setError("")
      if (data.presentation?.type === "redirect" && data.presentation.payload) {
        const url = data.presentation.payload
        if (/^https?:\/\//i.test(url)) {
          window.location.href = url
          return
        }
      }
      setPresentation(data.presentation ?? null)
      setAttemptId(data.id)
      setAttemptStatus(data.status ?? "")
    },
    onError: (cause) =>
      setError(
        cause instanceof Error
          ? cause.message
          : t("account.paymentCheckoutFailed")
      ),
  })

  const [cdkOpen, setCdkOpen] = useState(false)
  const [cdkCode, setCdkCode] = useState("")
  const redeemCdk = useMutation({
    mutationFn: () => billingApi.redeemCode(cdkCode.trim()),
    onSuccess: () => {
      setCdkCode("")
      setCdkOpen(false)
      setError("")
      void queryClient.invalidateQueries({ queryKey: ["account", "wallet"] })
      void queryClient.invalidateQueries({
        queryKey: ["account", "recharge-orders"],
      })
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("account.cdkFailed")),
  })

  const [couponOpen, setCouponOpen] = useState(false)
  const [couponCode, setCouponCode] = useState("")
  const coupons = useQuery({
    queryKey: ["account", "coupons"],
    queryFn: couponsApi.list,
    enabled: couponOpen,
    retry: false,
  })
  const couponCenter = useQuery({
    queryKey: ["account", "coupon-center"],
    queryFn: couponsApi.center,
    enabled: couponOpen,
    retry: false,
  })
  const redeemCoupon = useMutation({
    mutationFn: () => couponsApi.redeem(couponCode.trim()),
    onSuccess: () => {
      setCouponCode("")
      setError("")
      void coupons.refetch()
      void couponCenter.refetch()
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : t("promotions.redeemFailed")
      ),
  })
  const claimCoupon = useMutation({
    mutationFn: (id: string) => couponsApi.claim(id),
    onSuccess: () => {
      setError("")
      void coupons.refetch()
      void couponCenter.refetch()
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : t("promotions.claimFailed")
      ),
  })

  const [type, setType] = useState("all")
  const [direction, setDirection] = useState<Direction>("all")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [txPage, setTxPage] = useState(1)

  const rows = wallet.data?.transactions ?? []
  const filtered = rows.filter((row) => {
    if (type !== "all" && row.type !== type) {
      return false
    }
    const incoming = isIncoming(row)
    if (direction === "in" && !incoming) {
      return false
    }
    if (direction === "out" && incoming) {
      return false
    }
    if (dateFrom && row.createdAt && row.createdAt.slice(0, 10) < dateFrom) {
      return false
    }
    if (dateTo && row.createdAt && row.createdAt.slice(0, 10) > dateTo) {
      return false
    }
    return true
  })
  const txPageCount = Math.max(
    1,
    Math.ceil(filtered.length / RECORD_PAGE_SIZE)
  )
  const txCurrentPage = Math.min(txPage, txPageCount)
  const txPageRows = filtered.slice(
    (txCurrentPage - 1) * RECORD_PAGE_SIZE,
    txCurrentPage * RECORD_PAGE_SIZE
  )

  const dueItems: WalletDueInvoice[] = wallet.data?.dueInvoices?.items ?? []
  const dueCount = wallet.data?.dueInvoices?.count ?? 0
  const dueTotal = wallet.data?.dueInvoices?.totalAmount ?? 0
  const availableCoupons = (coupons.data?.results ?? []).filter(
    (coupon) => (coupon.status ?? "available") === "available"
  ).length

  const transactionTypes = [
    "all",
    "recharge",
    "debit",
    "credit",
    "refund",
    "cdk_redeem",
    "commission",
    "promo_transfer",
    "withdrawal",
    "points_redeem",
    "adjustment",
  ]
  const typeItems = Object.fromEntries(
    transactionTypes.map((value) => [
      value,
      value === "all"
        ? t("account.txFilterAllTypes")
        : transactionLabel(t, value),
    ])
  )
  const directionItems = {
    all: t("account.txFilterAllDirections"),
    in: t("account.txFilterIn"),
    out: t("account.txFilterOut"),
  }

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <WalletIcon className="size-3.5" />
              {t("account.mainBalance")}
            </CardDescription>
            <CardTitle className="font-heading text-2xl">
              {formatMoney(
                wallet.data?.balance ?? 0,
                wallet.data?.currency ?? currency
              )}
            </CardTitle>
            <CardDescription className="text-xs">
              {t("account.mainBalanceHint")}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>{t("account.promoBalance")}</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {formatMoney(
                wallet.data?.promoBalance ?? 0,
                wallet.data?.currency ?? currency
              )}
            </CardTitle>
            <CardDescription className="text-xs">
              {t("account.promoBalanceHint")}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>{t("account.rechargedTotal")}</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {formatMoney(
                wallet.data?.rechargedTotal ?? 0,
                wallet.data?.currency ?? currency
              )}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {pendingOrders.length > 0 && (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {t("account.pendingRechargeHint", {
                count: pendingOrders.length,
              })}
            </span>
            <span className="flex gap-2">
              <Button
                size="sm"
                onClick={() => {
                  setAmount(String(pendingOrders[0]?.amount ?? "50"))
                  setActiveOrder(pendingOrders[0] ?? null)
                  setRechargeOpen(true)
                }}
              >
                {t("account.pendingRechargeContinue")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={cancelAll.isPending}
                onClick={() => cancelAll.mutate()}
              >
                {t("account.rechargeCancelAll")}
              </Button>
            </span>
          </AlertDescription>
        </Alert>
      )}

      {dueCount > 0 && (
        <Alert>
          <AlertDescription className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {t("account.dueInvoicesHint", {
                  count: dueCount,
                  amount: formatMoney(
                    dueTotal,
                    wallet.data?.currency ?? currency
                  ),
                })}
              </span>
              <Button
                size="sm"
                variant="outline"
                render={<Link to="/account/billing" />}
              >
                {t("account.btnOpenBilling")}
              </Button>
            </div>
            <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
              {dueItems.slice(0, 3).map((item, index) => (
                <li key={`${item.id ?? index}`}>
                  {t("account.dueInvoicesLine", {
                    server: item.serverName ?? "-",
                    start: item.periodStart
                      ? formatDate(item.periodStart)
                      : "-",
                    end: item.periodEnd ? formatDate(item.periodEnd) : "-",
                    amount: formatMoney(
                      item.amount ?? 0,
                      wallet.data?.currency ?? currency
                    ),
                  })}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          onClick={() => {
            setError("")
            setActiveOrder(null)
            setAttemptId("")
            setPresentation(null)
            setRechargeOpen(true)
          }}
        >
          <CreditCardIcon />
          {t("account.rechargeNow")}
        </Button>
        <Button size="sm" variant="outline" onClick={() => setCdkOpen(true)}>
          <GiftIcon />
          {t("account.cdkUseCode")}
        </Button>
        <Button size="sm" variant="outline" onClick={() => setCouponOpen(true)}>
          <TicketIcon />
          {t("account.couponsEntryTitle")}
          {availableCoupons > 0 && (
            <Badge variant="secondary" className="ml-1">
              {availableCoupons}
            </Badge>
          )}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto"
          disabled={wallet.isFetching || orders.isFetching}
          onClick={() => {
            void wallet.refetch()
            void orders.refetch()
          }}
        >
          {wallet.isFetching || orders.isFetching ? (
            <Spinner />
          ) : (
            <RefreshCwIcon />
          )}
          {t("common.refresh")}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("account.rechargeOrders")}</CardTitle>
        </CardHeader>
        <CardContent>
          {orderRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("account.emptyRechargeOrders")}
            </p>
          ) : (
            <>
              <div className="divide-y">
                {orderPageRows.map((order) => (
                  <div
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                  >
                    <div className="flex min-w-0 flex-col">
                      <span className="font-medium">
                        {formatMoney(
                          order.amount ?? 0,
                          order.currency ?? wallet.data?.currency ?? currency
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {order.createdAt ? formatDateTime(order.createdAt) : ""}
                        {order.number ? ` · ${order.number}` : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          order.status === "paid" ? "secondary" : "outline"
                        }
                      >
                        {t(
                          order.status === "paid"
                            ? "account.rechargeStatus.paid"
                            : order.status === "cancelled"
                              ? "account.rechargeStatus.cancelled"
                              : "account.rechargeStatus.pending"
                        )}
                      </Badge>
                      {order.status === "pending" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setAmount(String(order.amount ?? "50"))
                              setActiveOrder(order)
                              setRechargeOpen(true)
                            }}
                          >
                            {t("account.payRecharge")}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={cancelOrder.isPending}
                            onClick={() => cancelOrder.mutate(order.id)}
                          >
                            {t("common.cancel")}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <RecordPagination
                page={orderCurrentPage}
                totalPages={orderPageCount}
                onPageChange={setOrderPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("account.walletTransactions")}</CardTitle>
          <CardDescription>
            {t("account.txFilterResultCount", {
              shown: filtered.length,
              total: rows.length,
            })}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">
                {t("account.txFilterType")}
              </span>
              <Select
                items={typeItems}
                value={type}
                onValueChange={(value) => {
                  setType(value ?? "all")
                  setTxPage(1)
                }}
              >
                <SelectTrigger className="h-8 w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {transactionTypes.map((value) => (
                      <SelectItem key={value} value={value}>
                        {value === "all"
                          ? t("account.txFilterAllTypes")
                          : transactionLabel(t, value)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">
                {t("account.txFilterAllDirections")}
              </span>
              <Select
                items={directionItems}
                value={direction}
                onValueChange={(value) => {
                  setDirection((value ?? "all") as Direction)
                  setTxPage(1)
                }}
              >
                <SelectTrigger className="h-8 w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">
                      {t("account.txFilterAllDirections")}
                    </SelectItem>
                    <SelectItem value="in">
                      {t("account.txFilterIn")}
                    </SelectItem>
                    <SelectItem value="out">
                      {t("account.txFilterOut")}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">
                {t("account.txFilterDateFrom")}
              </span>
              <DatePicker
                value={dateFrom}
                onChange={(value) => {
                  setDateFrom(value)
                  setTxPage(1)
                }}
                placeholder={t("account.txFilterDateFrom")}
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">
                {t("account.txFilterDateTo")}
              </span>
              <DatePicker
                value={dateTo}
                onChange={(value) => {
                  setDateTo(value)
                  setTxPage(1)
                }}
                placeholder={t("account.txFilterDateTo")}
              />
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setType("all")
                setDirection("all")
                setDateFrom("")
                setDateTo("")
                setTxPage(1)
              }}
            >
              {t("account.resetFilters")}
            </Button>
          </div>

          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {rows.length === 0
                ? t("account.emptyTransactions")
                : t("account.emptyTransactionsFiltered")}
            </p>
          ) : (
            <div className="divide-y">
              {txPageRows.map((row) => {
                const incoming = isIncoming(row)
                const title =
                  transactionTitle(t, row) ||
                  (typeof row.description === "string"
                    ? row.description
                    : transactionLabel(t, row.type))
                const balanceLabel =
                  row.balanceType === "promo" || row.balancePool === "promo"
                    ? t("account.promoBalance")
                    : t("account.mainBalance")
                return (
                  <div
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                  >
                    <div className="flex min-w-0 flex-col">
                      <span className="font-medium">{title}</span>
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        <span>
                          {row.createdAt ? formatDateTime(row.createdAt) : ""}
                        </span>
                        <span>·</span>
                        <span>{balanceLabel}</span>
                        {row.relatedServer?.id && row.relatedServer.exists && (
                          <span className="inline-flex items-center gap-1">
                            <span>·</span>
                            {t("account.relatedServerPrefix")}
                            <Link
                              to="/servers/$uuid"
                              params={{ uuid: row.relatedServer.id }}
                              className="inline-flex items-center gap-0.5 text-primary hover:underline"
                            >
                              {row.relatedServer.name || row.relatedServer.id}
                              <ExternalLinkIcon className="size-3" />
                            </Link>
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span
                        className={
                          incoming
                            ? "font-medium text-emerald-600 dark:text-emerald-400"
                            : "font-medium text-destructive"
                        }
                      >
                        {incoming ? "+" : ""}
                        {formatMoney(row.amount, currency)}
                      </span>
                      {row.balanceAfter !== undefined && (
                        <span className="text-xs text-muted-foreground">
                          {t("account.balanceAfter")}{" "}
                          {formatMoney(row.balanceAfter, currency)}
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <RecordPagination
            page={txCurrentPage}
            totalPages={txPageCount}
            onPageChange={setTxPage}
          />
        </CardContent>
      </Card>

      <Dialog open={rechargeOpen} onOpenChange={setRechargeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("account.rechargeTitle")}</DialogTitle>
            <DialogDescription>
              {t("account.paymentChannelsHint")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5 text-sm">
              {t("account.rechargeAmount")}
              <Input
                type="number"
                min={1}
                step="0.01"
                value={amount}
                disabled={Boolean(activeOrder)}
                onChange={(event) => setAmount(event.target.value)}
              />
            </div>

            {!activeOrder ? (
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setRechargeOpen(false)}>
                  {t("common.cancel")}
                </Button>
                <Button
                  disabled={
                    createOrder.isPending ||
                    !Number(amount) ||
                    Number(amount) <= 0
                  }
                  onClick={() => createOrder.mutate()}
                >
                  {createOrder.isPending && <Spinner />}
                  {t("account.createRechargeOrder")}
                </Button>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-2 border-t pt-3">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("account.paymentMethod")}
                  </span>
                  {methods.isLoading ? (
                    <Spinner />
                  ) : (methods.data?.methods ?? []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {t("account.paymentGatewaysUnavailable")}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {(methods.data?.methods ?? []).map((method) => (
                        <Button
                          key={method.id}
                          size="sm"
                          variant="outline"
                          disabled={checkout.isPending}
                          onClick={() => checkout.mutate(method.id)}
                        >
                          {method.label ||
                            (method.labelKey
                              ? t(method.labelKey as MessageKey)
                              : paymentMethodLabel(t, method.id))}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
                {presentation && (
                  <div className="flex flex-col gap-1 rounded-lg border p-3 text-xs">
                    <span className="font-medium">
                      {attemptStatus === "paid"
                        ? t("account.rechargePaid")
                        : t("account.paymentWaiting")}
                    </span>
                    {presentation.payload && (
                      <span className="break-all text-muted-foreground">
                        {presentation.payload}
                      </span>
                    )}
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setActiveOrder(null)
                      setAttemptId("")
                      setPresentation(null)
                      createOrder.reset()
                    }}
                  >
                    {t("account.paymentSwitchChannel")}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={!activeOrder || cancelOrder.isPending}
                    onClick={() => {
                      if (activeOrder) {
                        cancelOrder.mutate(activeOrder.id)
                      }
                      setRechargeOpen(false)
                    }}
                  >
                    {t("common.cancel")}
                  </Button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={cdkOpen} onOpenChange={setCdkOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("account.cdkTitle")}</DialogTitle>
            <DialogDescription>{t("account.cdkHaveCode")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-sm">
              {t("account.cdkCode")}
              <Input
                value={cdkCode}
                placeholder={t("account.cdkPlaceholder")}
                onChange={(event) => setCdkCode(event.target.value)}
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setCdkOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                disabled={redeemCdk.isPending || !cdkCode.trim()}
                onClick={() => redeemCdk.mutate()}
              >
                {redeemCdk.isPending && <Spinner />}
                {t("account.redeemCdk")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={couponOpen} onOpenChange={setCouponOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("account.couponsModalTitle")}</DialogTitle>
            <DialogDescription>
              {t("account.couponsEntryHint")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto">
            <div className="flex flex-wrap items-center gap-2">
              <Input
                className="min-w-40 flex-1"
                value={couponCode}
                placeholder={t("promotions.redeemPlaceholder")}
                onChange={(event) => setCouponCode(event.target.value)}
              />
              <Button
                size="sm"
                disabled={redeemCoupon.isPending || !couponCode.trim()}
                onClick={() => redeemCoupon.mutate()}
              >
                {redeemCoupon.isPending && <Spinner />}
                {t("promotions.redeemAction")}
              </Button>
            </div>

            {(["available", "used", "expired"] as const).map((status) => {
              const list = (coupons.data?.results ?? []).filter(
                (coupon) => (coupon.status ?? "available") === status
              )
              if (list.length === 0) {
                return null
              }
              return (
                <div key={status} className="flex flex-col gap-2">
                  <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {t(
                      status === "available"
                        ? "promotions.groupAvailable"
                        : status === "used"
                          ? "promotions.groupUsed"
                          : "promotions.groupExpired"
                    )}
                  </span>
                  {list.map((coupon) => (
                    <CouponRow key={coupon.id} coupon={coupon} />
                  ))}
                </div>
              )
            })}

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {t("promotions.couponCenterTitle")}
              </span>
              {(couponCenter.data?.results ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {t("promotions.emptyCenter")}
                </p>
              ) : (
                (couponCenter.data?.results ?? []).map((coupon) => (
                  <CouponRow
                    key={coupon.id}
                    coupon={coupon}
                    action={
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={claimCoupon.isPending || !coupon.claimable}
                        onClick={() => claimCoupon.mutate(coupon.id)}
                      >
                        {coupon.claimable
                          ? t("promotions.claim")
                          : t("promotions.claimed")}
                      </Button>
                    }
                  />
                ))
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function CouponRow({
  coupon,
  action,
}: {
  coupon: Coupon | CouponCenterItem
  action?: React.ReactNode
}) {
  const { t } = useI18n()
  const percent = Number(coupon.discountValue ?? 0)
  const value =
    coupon.discountType === "percent"
      ? t("promotions.percentOff", {
          percent,
          zhe: String(Number(((100 - percent) / 10).toFixed(2))),
        })
      : t("promotions.fixedOff", { amount: Number(coupon.discountValue ?? 0) })

  return (
    <div className="flex items-center gap-3 rounded-lg border p-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-heading text-base font-semibold text-primary">
          {value}
        </span>
        <span className="truncate text-sm font-medium">
          {coupon.name || coupon.code || coupon.id}
        </span>
        <span className="text-xs text-muted-foreground">
          {coupon.expiresAt
            ? t("promotions.expiresAt", { date: formatDate(coupon.expiresAt) })
            : t("promotions.noExpiry")}
        </span>
      </div>
      {action}
    </div>
  )
}
