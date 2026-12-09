import { useMutation, useQuery } from "@tanstack/react-query"
import { Link, useNavigate, useParams } from "@tanstack/react-router"
import { CreditCardIcon } from "lucide-react"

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
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import { formatMoney } from "@/lib/format"

const paidStatuses = new Set(["paid", "completed", "fulfilled", "active"])

export function CheckoutPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { orderId?: string }
  const orderId = params.orderId ?? ""
  const navigate = useNavigate()

  const query = useQuery({
    queryKey: ["server-order", orderId],
    queryFn: () => serversApi.order(orderId),
    enabled: Boolean(orderId),
  })

  const pay = useMutation({
    mutationFn: () => serversApi.payOrder(orderId),
    onSuccess: async (result) => {
      const uuid = result.server?.uuid ?? result.uuid
      if (uuid) {
        await navigate({
          to: "/server/$uuid/console",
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

  const order = query.data
  const serverUuid = order.server?.uuid ?? order.serverUuid
  const paid = paidStatuses.has((order.status ?? "").toLowerCase())
  const amount = order.total ?? order.amount ?? order.price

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
          <Row
            label={t("checkout.amount")}
            value={formatMoney(amount, order.currency ?? "CNY")}
          />
        </CardContent>
      </Card>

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
              <Link to="/server/$uuid/console" params={{ uuid: serverUuid }} />
            }
          >
            {t("checkout.openServer")}
          </Button>
        ) : (
          <Button
            disabled={pay.isPending || paid}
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
                : t("checkout.pay")}
          </Button>
        )}
        <Button variant="ghost" render={<Link to="/servers" />}>
          {t("checkout.backToServers")}
        </Button>
      </div>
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
