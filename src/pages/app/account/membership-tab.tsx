import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { GiftIcon, SparklesIcon, TrophyIcon } from "lucide-react"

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
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n"
import type { MessageKey } from "@/i18n"
import { accountApi } from "@/lib/api/account"
import type { User } from "@/lib/api/types"
import { formatDateTime, formatMoney } from "@/lib/format"
import { RecordPagination, RECORD_PAGE_SIZE } from "./record-pagination"

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border p-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-heading text-lg font-semibold">{value}</span>
    </div>
  )
}

export function AccountMembershipTab({ user }: { user: User }) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const membership = useQuery({
    queryKey: ["account", "membership"],
    queryFn: accountApi.membership,
    retry: false,
  })
  const [redeemOpen, setRedeemOpen] = useState(false)
  const [redeemPoints, setRedeemPoints] = useState("")
  const [notice, setNotice] = useState("")
  const [ledgerPage, setLedgerPage] = useState(1)

  const redeemRatio = membership.data?.redeemPointsPerYuan || 100
  const pointsBalance = membership.data?.profile?.pointsBalance ?? 0
  const redeemAmount = Math.floor((Number(redeemPoints) || 0) / redeemRatio)

  const redeem = useMutation({
    mutationFn: (points: number) => accountApi.redeemPoints(points),
    onSuccess: (result) => {
      setRedeemOpen(false)
      setRedeemPoints("")
      setNotice(
        t("membership.redeemSuccess", {
          amount: result?.creditedAmount ?? redeemAmount,
        })
      )
      void queryClient.invalidateQueries({
        queryKey: ["account", "membership"],
      })
      void queryClient.invalidateQueries({ queryKey: ["account", "wallet"] })
    },
    onError: (cause) =>
      setNotice(
        cause instanceof Error ? cause.message : t("membership.redeemFailed")
      ),
  })

  const currency = user.currency ?? "CNY"
  const ledger = membership.data?.ledger ?? []
  const ledgerTotalPages = Math.ceil(ledger.length / RECORD_PAGE_SIZE)
  const currentLedgerPage = Math.min(ledgerPage, Math.max(1, ledgerTotalPages))
  const pagedLedger = ledger.slice(
    (currentLedgerPage - 1) * RECORD_PAGE_SIZE,
    currentLedgerPage * RECORD_PAGE_SIZE
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GiftIcon className="size-4" />
          {t("account.membershipTab")}
        </CardTitle>
        {notice && <CardDescription>{notice}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {membership.isLoading ? (
          <Spinner />
        ) : membership.isError ? (
          <p className="text-sm text-muted-foreground">
            {t("membership.loadFailed")}
          </p>
        ) : membership.data && !membership.data.enabled ? (
          <p className="text-sm text-muted-foreground">
            {t("membership.disabled")}
          </p>
        ) : membership.data?.profile ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="font-heading text-lg font-semibold">
                  {membership.data.profile.levelName ||
                    t("membership.currentLevel")}
                </span>
                <span className="text-sm text-muted-foreground">
                  {Number(membership.data.profile.renewalDiscountPercent ?? 0) >
                  0
                    ? t("membership.discountBenefit", {
                        percent: membership.data.profile.renewalDiscountPercent,
                      })
                    : t("membership.entryBenefit")}
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={pointsBalance < redeemRatio}
                onClick={() => {
                  setRedeemPoints(
                    String(
                      Math.floor(pointsBalance / redeemRatio) * redeemRatio
                    )
                  )
                  setRedeemOpen(true)
                }}
              >
                <SparklesIcon />
                {t("membership.redeemButton")}
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat
                label={t("membership.totalSpend")}
                value={formatMoney(
                  membership.data.profile.totalSpend ?? 0,
                  currency
                )}
              />
              <Stat
                label={t("membership.pointsBalance")}
                value={String(pointsBalance)}
              />
              <Stat
                label={t("membership.pointsRate")}
                value={`×${membership.data.profile.pointsMultiplier ?? membership.data.profile.pointsRate ?? 1}`}
              />
            </div>
            {membership.data.profile.nextLevel ? (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    {t("membership.nextLevel", {
                      name: membership.data.profile.nextLevel.name ?? "",
                    })}
                  </span>
                  <span>
                    {t("membership.remainingSpend", {
                      amount: formatMoney(
                        membership.data.profile.nextLevel.remainingSpend ?? 0,
                        currency
                      ),
                    })}
                  </span>
                </div>
                <Progress
                  value={Math.min(
                    Math.max(
                      Number(membership.data.profile.progressPercent ?? 0),
                      0
                    ),
                    100
                  )}
                />
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {t("membership.maxLevel")}
              </p>
            )}
            {(membership.data.levels ?? []).length > 0 && (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {(membership.data.levels ?? []).map((level) => {
                  const current =
                    level.level === membership.data?.profile?.level
                  return (
                    <div
                      key={level.level}
                      className={
                        current
                          ? "flex flex-col gap-1 rounded-lg border border-primary/40 bg-primary/5 p-3"
                          : "flex flex-col gap-1 rounded-lg border p-3"
                      }
                    >
                      <span className="flex items-center gap-1.5 text-sm font-medium">
                        <TrophyIcon className="size-3.5 text-muted-foreground" />
                        {level.name}
                        {current && (
                          <Badge variant="secondary">
                            {t("membership.currentLevel")}
                          </Badge>
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t("membership.unlockAt", {
                          amount: formatMoney(level.unlockSpend ?? 0, currency),
                        })}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t("membership.benefitDiscount", {
                          percent:
                            level.renewalDiscountPercent ??
                            level.discountPercent ??
                            0,
                        })}
                        {" · "}
                        {t("membership.benefitPoints", {
                          multiplier: level.pointsMultiplier ?? 1,
                        })}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">
                {t("membership.ledgerTitle")}
              </span>
              {ledger.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("membership.ledgerEmpty")}
                </p>
              ) : (
                <>
                  <div className="divide-y">
                    {pagedLedger.map((entry) => {
                      const amount = entry.amount ?? entry.points ?? 0
                      const incoming = amount >= 0
                      const typeLabel = t(
                        `membership.ledgerType.${entry.type || "earn"}` as MessageKey
                      )
                      return (
                        <div
                          key={entry.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                        >
                          <div className="flex min-w-0 flex-col">
                            <span className="font-medium">
                              {entry.description || typeLabel}
                            </span>
                            <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                              <span>
                                {entry.createdAt
                                  ? formatDateTime(entry.createdAt)
                                  : ""}
                              </span>
                              <span>·</span>
                              <span>{typeLabel}</span>
                            </span>
                          </div>
                          <span
                            className={
                              incoming
                                ? "font-medium text-emerald-600 dark:text-emerald-400"
                                : "font-medium text-destructive"
                            }
                          >
                            {incoming ? "+" : ""}
                            {amount}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                  <RecordPagination
                    page={currentLedgerPage}
                    totalPages={ledgerTotalPages}
                    onPageChange={setLedgerPage}
                  />
                </>
              )}
            </div>
          </>
        ) : null}
      </CardContent>

      <Dialog open={redeemOpen} onOpenChange={setRedeemOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("membership.redeemTitle")}</DialogTitle>
            <DialogDescription>
              {t("membership.redeemHint", {
                balance: pointsBalance,
                ratio: redeemRatio,
              })}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <Input
              type="number"
              min={redeemRatio}
              step={redeemRatio}
              value={redeemPoints}
              onChange={(event) => setRedeemPoints(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {Number(redeemPoints) >= redeemRatio
                ? t("membership.redeemPreview", { amount: redeemAmount })
                : t("membership.redeemMinHint", { min: redeemRatio })}
            </p>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setRedeemOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                disabled={
                  redeem.isPending ||
                  Number(redeemPoints) < redeemRatio ||
                  Number(redeemPoints) > pointsBalance
                }
                onClick={() => redeem.mutate(Number(redeemPoints))}
              >
                {redeem.isPending && <Spinner />}
                {t("membership.redeemConfirm")}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
