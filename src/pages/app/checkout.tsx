import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate, useParams } from "@tanstack/react-router"
import { ChevronDownIcon, CreditCardIcon, TicketIcon, WalletIcon } from "lucide-react"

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
import { toast } from "@/components/ui/toast"
import { useI18n } from "@/i18n"
import type { MessageKey } from "@/i18n"
import { billingApi } from "@/lib/api/billing"
import { couponsApi } from "@/lib/api/coupons"
import { serversApi } from "@/lib/api/servers"
import { formatDateTime, formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

const paidStatuses = new Set(["paid", "completed", "fulfilled", "active"])
const failedStatuses = new Set(["failed", "cancelled", "refunded"])

export function CheckoutPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { orderId?: string }
  const orderId = params.orderId ?? ""
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [couponCode, setCouponCode] = useState("")
  const [couponError, setCouponError] = useState("")
  const [couponOpen, setCouponOpen] = useState(false)
  const [cdkCode, setCdkCode] = useState("")
  const [cdkError, setCdkError] = useState("")
  const [cdkNotice, setCdkNotice] = useState("")
  const [cdkOpen, setCdkOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)

  const query = useQuery({
    queryKey: ["server-order", orderId],
    queryFn: () => serversApi.order(orderId),
    enabled: Boolean(orderId),
  })

  const order = query.data
  const serverUuid = order?.server?.uuid ?? order?.serverUuid
  const paid = paidStatuses.has((order?.status ?? "").toLowerCase())
  const failed = failedStatuses.has((order?.status ?? "").toLowerCase())
  const currency = order?.currency ?? "CNY"
  const amount = Number(order?.total ?? order?.amount ?? order?.price ?? 0)

  const wallet = useQuery({
    queryKey: ["account", "wallet"],
    queryFn: billingApi.wallet,
    enabled: Boolean(order) && !paid && !serverUuid,
    retry: false,
  })
  const balance = Number(wallet.data?.balance ?? 0)
  const insufficient = Boolean(wallet.data) && amount > 0 && balance < amount

  const coupons = useQuery({
    queryKey: ["account", "coupons"],
    queryFn: couponsApi.list,
    enabled: Boolean(orderId) && !paid && !serverUuid,
    retry: false,
  })
  const availableCoupons = (coupons.data?.results ?? []).filter(
    (coupon) => (coupon.status ?? "available") === "available"
  )

  const applyCoupon = useMutation({
    mutationFn: (code: string) => serversApi.applyOrderCoupon(orderId, code),
    onSuccess: () => {
      setCouponCode("")
      setCouponError("")
      void query.refetch()
      void queryClient.invalidateQueries({ queryKey: ["account", "coupons"] })
    },
    onError: (cause) =>
      setCouponError(
        cause instanceof Error ? cause.message : t("checkout.couponFailed")
      ),
  })

  const cancel = useMutation({
    mutationFn: () => serversApi.cancelOrder(orderId),
    onSuccess: () => {
      setCancelOpen(false)
      void query.refetch()
    },
  })

  const redeemCdk = useMutation({
    mutationFn: (code: string) => billingApi.redeemCode(code),
    onSuccess: () => {
      setCdkCode("")
      setCdkError("")
      setCdkNotice(t("checkout.cdkRedeemed"))
      void queryClient.invalidateQueries({ queryKey: ["account", "wallet"] })
    },
    onError: (cause) => {
      setCdkNotice("")
      setCdkError(
        cause instanceof Error ? cause.message : t("checkout.cdkFailed")
      )
    },
  })

  const pay = useMutation({
    mutationFn: () => serversApi.payOrder(orderId),
    onSuccess: async (result) => {
      toast.add({ title: t("checkout.paySuccess"), type: "success" })

      const uuid = result.server?.uuid ?? result.uuid
      if (uuid) {
        await navigate({
          to: "/servers/$uuid/console",
          params: { uuid },
        })
        return
      }

      // Provisioning can finish asynchronously; poll the order for the server id.
      const deadline = Date.now() + 60_000
      while (Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 2000))
        try {
          const latest = await serversApi.order(orderId)
          const nextUuid =
            latest.server?.uuid ?? latest.serverUuid ?? latest.serverId
          if (nextUuid) {
            await navigate({
              to: "/servers/$uuid/console",
              params: { uuid: nextUuid },
            })
            return
          }
          if (latest.status === "failed" || latest.status === "cancelled") {
            break
          }
        } catch {
          // Keep polling until the deadline.
        }
      }

      toast.add({ title: t("checkout.payMaybeProvisioning"), type: "info" })
      await navigate({ to: "/servers" })
    },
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

  if (!order) {
    return <LoadingState />
  }

  const discount = Number(order.discountAmount ?? 0)
  const subtotal =
    order.subtotal ??
    order.listAmount ??
    (discount > 0 ? amount + discount : undefined)
  const cycle = order.billingCycle ?? "monthly"
  const cycleName = t(`common.billingCycle.${cycle}` as MessageKey)
  const firstPeriodLabel =
    cycle === "quarterly"
      ? t("checkout.firstQuarter")
      : cycle === "yearly"
        ? t("checkout.firstYear")
        : t("checkout.firstMonth")
  const gameLine = [
    order.spec?.gameName || order.game || t("checkout.unknownGame"),
    order.spec?.templateName || order.spec?.templateSlug || order.templateName,
  ]
    .filter(Boolean)
    .join(" · ")
  const planLabel =
    order.plan?.name ||
    order.planName ||
    (order.spec?.memoryMb
      ? `${Math.round(order.spec.memoryMb / 1024)}G`
      : t("checkout.plan"))
  const planLine = [planLabel, cycleName].filter(Boolean).join(" · ")
  const resources = [
    order.spec?.memoryMb
      ? `${Math.round(order.spec.memoryMb / 1024)}G`
      : null,
    order.spec?.diskMb ? `${Math.round(order.spec.diskMb / 1024)}G` : null,
    order.spec?.cpuPercent
      ? `${Math.max(1, Math.round(order.spec.cpuPercent / 100))} ${t(
          "checkout.cores"
        )}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ")
  const appliedCoupon = order.couponCode || order.coupon?.code

  function statusLabel(status?: string) {
    switch ((status ?? "").toLowerCase()) {
      case "pending":
        return t("checkout.statusPending")
      case "paid":
        return t("checkout.statusPaid")
      case "provisioning":
        return t("checkout.statusProvisioning")
      case "completed":
        return t("checkout.statusCompleted")
      case "failed":
        return t("checkout.statusFailed")
      case "cancelled":
        return t("checkout.statusCancelled")
      case "refunded":
        return t("checkout.statusRefunded")
      default:
        return status ?? "—"
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {t("checkout.confirmTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("checkout.description")}
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-1">
              <CardTitle className="truncate">{gameLine}</CardTitle>
              <CardDescription>{planLine}</CardDescription>
              {(order.name || order.serverName) && (
                <span className="text-sm text-muted-foreground">
                  {order.name ?? order.serverName}
                </span>
              )}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="font-heading text-2xl font-semibold">
                {formatMoney(amount, currency)}
              </span>
              <span className="text-xs text-muted-foreground">
                {firstPeriodLabel}
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <Row
            label={t("checkout.statusLabel")}
            value={statusLabel(order.status)}
          />
          {subtotal !== undefined && (
            <Row
              label={t("checkout.subtotal")}
              value={formatMoney(subtotal, currency)}
            />
          )}
          {discount > 0 && (
            <Row
              label={t("checkout.discount")}
              value={`-${formatMoney(discount, currency)}`}
            />
          )}
          {order.createdAt && (
            <Row
              label={t("checkout.createdAt")}
              value={formatDateTime(order.createdAt)}
            />
          )}

          <Button
            variant="ghost"
            size="sm"
            className="mt-1 self-start text-muted-foreground"
            onClick={() => setDetailsOpen((current) => !current)}
          >
            {detailsOpen
              ? t("checkout.hideDetails")
              : t("checkout.showDetails")}
            <ChevronDownIcon
              className={cn(
                "transition-transform",
                detailsOpen && "rotate-180"
              )}
            />
          </Button>

          {detailsOpen && (
            <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3">
              {resources && (
                <Row label={t("checkout.resources")} value={resources} />
              )}
              {order.plan?.recommendedPlayers && (
                <Row
                  label={t("checkout.players")}
                  value={order.plan.recommendedPlayers}
                />
              )}
              {order.promotion?.label && (
                <Row
                  label={t("checkout.pricePromo")}
                  value={order.promotion.label}
                />
              )}
              {appliedCoupon && (
                <Row label={t("checkout.priceCoupon")} value={appliedCoupon} />
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {!paid && !serverUuid && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TicketIcon className="size-4" />
              {t("checkout.couponTitle")}
            </CardTitle>
            <CardDescription>
              {appliedCoupon
                ? appliedCoupon
                : availableCoupons.length > 0
                  ? t("checkout.couponPick")
                  : t("checkout.couponEmpty")}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Button
              variant="ghost"
              size="sm"
              className="self-start text-muted-foreground"
              onClick={() => setCouponOpen((current) => !current)}
            >
              {couponOpen
                ? t("checkout.hideCouponCode")
                : t("checkout.haveCouponCode")}
              <ChevronDownIcon
                className={cn(
                  "transition-transform",
                  couponOpen && "rotate-180"
                )}
              />
            </Button>

            {couponOpen && (
              <div className="flex flex-wrap gap-2">
                <Input
                  className="min-w-48 flex-1"
                  value={couponCode}
                  placeholder={t("checkout.couponPlaceholder")}
                  onChange={(event) => setCouponCode(event.target.value)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!couponCode.trim() || applyCoupon.isPending}
                  onClick={() => applyCoupon.mutate(couponCode.trim())}
                >
                  {applyCoupon.isPending && <Spinner />}
                  {t("checkout.applyCoupon")}
                </Button>
              </div>
            )}

            {couponError && (
              <p className="text-xs text-destructive">{couponError}</p>
            )}

            {availableCoupons.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {availableCoupons.map((coupon) => (
                  <Button
                    key={coupon.id}
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setCouponCode(coupon.code ?? "")
                      if (coupon.code) {
                        applyCoupon.mutate(coupon.code)
                      }
                    }}
                  >
                    {coupon.name || coupon.code}
                  </Button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!paid && !serverUuid && amount > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <WalletIcon className="size-4" />
              {t("checkout.walletBalance")}
            </CardTitle>
            <CardDescription>{t("checkout.walletPayHint")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <Row
              label={t("checkout.walletBalance")}
              value={
                wallet.isLoading
                  ? "…"
                  : formatMoney(wallet.data?.balance ?? 0, currency)
              }
            />
            {insufficient && (
              <p className="text-xs text-destructive">
                {t("checkout.insufficientHint", {
                  need: formatMoney(amount, currency),
                  balance: formatMoney(balance, currency),
                })}
              </p>
            )}

            <Button
              variant="ghost"
              size="sm"
              className="self-start text-muted-foreground"
              onClick={() => setCdkOpen((current) => !current)}
            >
              {cdkOpen ? t("checkout.hideCdk") : t("checkout.haveCdk")}
              <ChevronDownIcon
                className={cn("transition-transform", cdkOpen && "rotate-180")}
              />
            </Button>

            {cdkOpen && (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-2">
                  <Input
                    className="min-w-48 flex-1"
                    value={cdkCode}
                    placeholder={t("checkout.cdkPlaceholder")}
                    onChange={(event) => setCdkCode(event.target.value)}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={redeemCdk.isPending}
                    onClick={() => {
                      const code = cdkCode.trim()
                      if (!code) {
                        setCdkNotice("")
                        setCdkError(t("checkout.cdkRequired"))
                        return
                      }
                      redeemCdk.mutate(code)
                    }}
                  >
                    {redeemCdk.isPending && <Spinner />}
                    {t("checkout.redeemCdk")}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("checkout.cdkHintShort")}
                </p>
                {cdkError && (
                  <p className="text-xs text-destructive">{cdkError}</p>
                )}
                {cdkNotice && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">
                    {cdkNotice}
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {failed && (
        <Alert variant="destructive">
          <AlertDescription>
            {statusLabel(order.status)}
            {order.failureReason ? ` · ${order.failureReason}` : ""}
          </AlertDescription>
        </Alert>
      )}

      {pay.isError && (
        <Alert variant="destructive">
          <AlertDescription>
            {pay.error instanceof Error
              ? pay.error.message
              : t("error.generic")}
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {serverUuid ? (
          <Button
            render={
              <Link to="/servers/$uuid/console" params={{ uuid: serverUuid }} />
            }
          >
            {t("checkout.openServer")}
          </Button>
        ) : (
          <Button
            disabled={pay.isPending || paid || insufficient}
            onClick={() => pay.mutate()}
          >
            {pay.isPending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <CreditCardIcon data-icon="inline-start" />
            )}
            {pay.isPending
              ? t("checkout.paying")
              : paid
                ? t("checkout.paid")
                : amount > 0
                  ? t("checkout.payAndOpen", {
                      amount: formatMoney(amount, currency),
                    })
                  : t("checkout.freeOpen")}
          </Button>
        )}
        {insufficient && (
          <Button variant="outline" render={<Link to="/account" />}>
            {t("checkout.goRecharge")}
          </Button>
        )}
        <Button variant="ghost" render={<Link to="/servers" />}>
          {t("checkout.backToServers")}
        </Button>
        {!paid && !serverUuid && (
          <>
            <Button variant="ghost" render={<Link to="/servers/new" />}>
              {t("checkout.backToCreate")}
            </Button>
            <Button
              variant="ghost"
              className="text-destructive"
              onClick={() => setCancelOpen(true)}
            >
              {t("checkout.cancelOrder")}
            </Button>
          </>
        )}
      </div>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("checkout.cancelTitle")}</DialogTitle>
            <DialogDescription>
              {t("checkout.cancelDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={cancel.isPending}
              onClick={() => cancel.mutate()}
            >
              {cancel.isPending && <Spinner />}
              {t("checkout.cancelOrder")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="truncate font-medium">{value}</span>
    </div>
  )
}
