import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CreditCardIcon, RefreshCwIcon, WalletIcon } from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useI18n } from "@/i18n"
import { billingApi } from "@/lib/api/billing"
import type { Invoice } from "@/lib/api/types"
import { formatDate, formatMoney } from "@/lib/format"

function statusClass(status: string) {
  if (status === "active" || status === "paid") {
    return "border-transparent bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
  }
  if (status === "past_due" || status === "suspended" || status === "open") {
    return "border-transparent bg-amber-500/15 text-amber-600 dark:text-amber-400"
  }
  return "border-transparent bg-muted text-muted-foreground"
}

function canPay(invoice: Invoice) {
  return invoice.status === "open" || invoice.status === "past_due"
}

export function AccountBillingPage() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [paying, setPaying] = useState<Invoice | null>(null)
  const [error, setError] = useState<string | null>(null)

  const wallet = useQuery({
    queryKey: ["account", "wallet"],
    queryFn: billingApi.wallet,
  })

  const subscriptions = useQuery({
    queryKey: ["account", "subscriptions"],
    queryFn: billingApi.subscriptions,
  })

  const invoices = useQuery({
    queryKey: ["account", "invoices"],
    queryFn: billingApi.invoices,
  })

  const refreshAll = () => {
    void wallet.refetch()
    void subscriptions.refetch()
    void invoices.refetch()
  }

  const pay = useMutation({
    mutationFn: (id: string) => billingApi.payInvoice(id),
    onSuccess: () => {
      setPaying(null)
      setError(null)
      void invoices.refetch()
      void wallet.refetch()
      void queryClient.invalidateQueries({ queryKey: ["account"] })
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

  const receipt = useMutation({
    mutationFn: (id: string) => billingApi.receipt(id),
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

  const subscriptionRows = subscriptions.data?.results ?? []
  const invoiceRows = invoices.data?.results ?? []
  const currency = wallet.data?.currency ?? "CNY"

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("account.billing.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("account.billing.description")}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={
            wallet.isFetching || subscriptions.isFetching || invoices.isFetching
          }
          onClick={refreshAll}
        >
          {wallet.isFetching || invoices.isFetching ? (
            <Spinner />
          ) : (
            <RefreshCwIcon />
          )}
          {t("common.refresh")}
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {wallet.isLoading ? (
        <LoadingState />
      ) : wallet.isError ? (
        <ErrorState
          message={
            wallet.error instanceof Error ? wallet.error.message : undefined
          }
          onRetry={() => void wallet.refetch()}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription className="flex items-center gap-1.5">
                <WalletIcon className="size-3.5" />
                {t("account.billing.balance")}
              </CardDescription>
              <CardTitle className="font-heading text-3xl">
                {formatMoney(wallet.data?.balance ?? 0, currency)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>
                {t("account.billing.promoBalance")}
              </CardDescription>
              <CardTitle className="font-heading text-3xl">
                {formatMoney(wallet.data?.promoBalance ?? 0, currency)}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("account.billing.subscriptions")}</CardTitle>
          <CardDescription>
            {t("account.billing.subscriptionsHint")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {subscriptions.isLoading ? (
            <LoadingState />
          ) : subscriptionRows.length === 0 ? (
            <EmptyState title={t("account.billing.emptySubscriptions")} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("account.billing.plan")}</TableHead>
                  <TableHead>{t("account.billing.server")}</TableHead>
                  <TableHead className="w-28">
                    {t("account.billing.status")}
                  </TableHead>
                  <TableHead className="hidden w-40 sm:table-cell">
                    {t("account.billing.periodEnd")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subscriptionRows.map((subscription) => (
                  <TableRow key={subscription.id}>
                    <TableCell className="font-medium">
                      {subscription.planName ??
                        subscription.plan?.name ??
                        "—"}
                    </TableCell>
                    <TableCell>{subscription.serverName ?? "—"}</TableCell>
                    <TableCell>
                      <Badge className={statusClass(subscription.status)}>
                        {subscription.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {formatDate(subscription.currentPeriodEnd)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCardIcon className="size-4" />
            {t("account.billing.invoices")}
          </CardTitle>
          <CardDescription>
            {t("account.billing.invoicesHint")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invoices.isLoading ? (
            <LoadingState />
          ) : invoiceRows.length === 0 ? (
            <EmptyState title={t("account.billing.emptyInvoices")} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("account.billing.plan")}</TableHead>
                  <TableHead>{t("account.billing.server")}</TableHead>
                  <TableHead className="w-28">
                    {t("account.billing.amount")}
                  </TableHead>
                  <TableHead className="w-24">
                    {t("account.billing.status")}
                  </TableHead>
                  <TableHead className="hidden w-36 md:table-cell">
                    {t("account.billing.due")}
                  </TableHead>
                  <TableHead className="w-32" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoiceRows.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell className="font-medium">
                      {invoice.planName ?? "—"}
                    </TableCell>
                    <TableCell>{invoice.serverName ?? "—"}</TableCell>
                    <TableCell>
                      {formatMoney(
                        invoice.amount ?? 0,
                        invoice.currency ?? currency
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge className={statusClass(invoice.status)}>
                        {invoice.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {formatDate(invoice.paidAt ?? invoice.dueAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      {canPay(invoice) ? (
                        <Button
                          size="sm"
                          disabled={pay.isPending}
                          onClick={() => setPaying(invoice)}
                        >
                          {t("account.billing.pay")}
                        </Button>
                      ) : invoice.status === "paid" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={receipt.isPending}
                          onClick={() => receipt.mutate(invoice.id)}
                        >
                          {t("account.billing.receipt")}
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={paying !== null}
        onOpenChange={(open) => !open && setPaying(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("account.billing.payTitle")}</DialogTitle>
            <DialogDescription>
              {t("account.billing.payDescription", {
                amount: formatMoney(
                  paying?.amount ?? 0,
                  paying?.currency ?? currency
                ),
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaying(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={pay.isPending}
              onClick={() => paying && pay.mutate(paying.id)}
            >
              {pay.isPending && <Spinner />}
              {t("account.billing.pay")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
