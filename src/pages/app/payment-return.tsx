import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { CheckCircle2Icon, ClockIcon, XCircleIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n"
import { billingApi } from "@/lib/api/billing"

function readAttemptId() {
  const fromQuery = new URLSearchParams(window.location.search).get("attempt")
  if (fromQuery) {
    return fromQuery
  }
  try {
    return sessionStorage.getItem("np:pay-attempt") || ""
  } catch {
    return ""
  }
}

export function PaymentReturnPage() {
  const { t } = useI18n()
  const attemptId = readAttemptId()

  const attempt = useQuery({
    queryKey: ["payment-attempt", attemptId],
    queryFn: () => billingApi.paymentAttempt(attemptId),
    enabled: Boolean(attemptId),
    retry: false,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      if (status === "paid" || status === "expired" || status === "closed" || status === "failed") {
        return false
      }
      return 2000
    },
  })

  const status = attempt.data?.status
  const paid = status === "paid"
  const failed = status === "expired" || status === "closed" || status === "failed"
  const pending = !attemptId || failed || attempt.isError
  const confirming = !paid && !pending

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 py-12">
      {confirming ? (
        <Alert>
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <Spinner />
            <span className="text-sm text-muted-foreground">
              {t("account.paymentReturnConfirming")}
            </span>
          </div>
        </Alert>
      ) : paid ? (
        <Alert>
          <CheckCircle2Icon />
          <AlertDescription className="flex flex-col items-center gap-4 py-4 text-center">
            <span className="text-base font-medium text-foreground">
              {t("account.paymentReturnSuccess")}
            </span>
            <Button render={<Link to="/account/billing" />}>
              {t("account.paymentReturnToWallet")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : pending ? (
        <Alert>
          <XCircleIcon />
          <AlertDescription className="flex flex-col items-center gap-4 py-4 text-center">
            <span className="text-base font-medium text-foreground">
              {t("account.paymentReturnPending")}
            </span>
            <Button render={<Link to="/account/billing" />}>
              {t("account.paymentReturnToWallet")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <Alert>
          <ClockIcon />
          <AlertDescription className="flex flex-col items-center gap-4 py-4 text-center">
            <span className="text-sm text-muted-foreground">
              {t("account.paymentReturnConfirming")}
            </span>
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
