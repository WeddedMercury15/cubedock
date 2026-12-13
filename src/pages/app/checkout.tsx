import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate, useParams } from "@tanstack/react-router"
import { CreditCardIcon, TicketIcon } from "lucide-react"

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
import { useI18n } from "@/i18n"
import { couponsApi } from "@/lib/api/coupons"
import { serversApi } from "@/lib/api/servers"
import { formatMoney } from "@/lib/format"

const paidStatuses = new Set(["paid", "completed", "fulfilled", "active"])

export function CheckoutPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { orderId?: string }
  const orderId = params.orderId ?? ""
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [couponCode, setCouponCode] = useState("")
  const [couponError, setCouponError] = useState("")
  const [cancelOpen, setCancelOpen] = useState(false)

  const query = useQuery({
    queryKey: ["server-order", orderId],
    queryFn: () => serversApi.order(orderId),
    enabled: Boolean(orderId),
  })

  const order = query.data
  const serverUuid = order?.server?.uuid ?? order?.serverUuid
  const paid = paidStatuses.has((order?.status ?? "").toLowerCase())
  const amount = order?.total ?? order?.amount ?? order?.price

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

  const pay = useMutation({
    mutationFn: () => serversApi.payOrder(orderId),
    onSuccess: async (result) => {
      const uuid = result.server?.uuid ?? result.uuid
      if (uuid) {
        await navigate({
          to: "/servers/$uuid/console",
          params: { uuid },
        })
        return
      }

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
    (discount > 0 ? Number(amount ?? 0) + discount : undefined)

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {t("checkout.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("checkout.description")}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {order.serverName ?? order.name ?? t("checkout.title")}
          </CardTitle>
          <CardDescription>{orderId}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <Row label={t("checkout.order")} value={orderId} />
          <Row
            label={t("servers.plan")}
            value={order.planName ?? order.templateName ?? "—"}
          />
          <Row label={t("checkout.status")} value={order.status ?? "—"} />
          {subtotal !== undefined && (
            <Row
              label={t("checkout.subtotal")}
              value={formatMoney(subtotal, order.currency ?? "CNY")}
            />
          )}
          {discount > 0 && (
            <Row
              label={t("checkout.discount")}
              value={`-${formatMoney(discount, order.currency ?? "CNY")}`}
            />
          )}
          <Row
            label={t("checkout.amount")}
            value={formatMoney(amount, order.currency ?? "CNY")}
          />
          {order.couponCode && (
            <Row label={t("checkout.couponTitle")} value={order.couponCode} />
          )}
        </CardContent>
      </Card>

      {!pay.isError && !paid && !serverUuid && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TicketIcon className="size-4" />
              {t("checkout.couponTitle")}
            </CardTitle>
            <CardDescription>{t("checkout.couponHint")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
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
          <Button disabled={pay.isPending || paid} onClick={() => pay.mutate()}>
            {pay.isPending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <CreditCardIcon data-icon="inline-start" />
            )}
            {pay.isPending
              ? t("checkout.paying")
              : paid
                ? t("checkout.paid")
                : t("checkout.pay")}
          </Button>
        )}
        <Button variant="ghost" render={<Link to="/servers" />}>
          {t("checkout.backToServers")}
        </Button>
        {!paid && !serverUuid && (
          <Button
            variant="ghost"
            className="text-destructive"
            onClick={() => setCancelOpen(true)}
          >
            {t("checkout.cancelOrder")}
          </Button>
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
