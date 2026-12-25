import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CopyIcon, Link2Icon, UserPlusIcon, WalletIcon } from "lucide-react"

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
import { Switch } from "@/components/ui/switch"
import { useI18n } from "@/i18n"
import { accountApi } from "@/lib/api/account"
import { formatDate, formatDateTime, formatMoney } from "@/lib/format"
import { RECORD_PAGE_SIZE, RecordPagination } from "./record-pagination"

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border p-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-heading text-lg font-semibold">{value}</span>
    </div>
  )
}

export function AccountReferralTab({ currency }: { currency: string }) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [notice, setNotice] = useState("")

  const referral = useQuery({
    queryKey: ["account", "referral"],
    queryFn: accountApi.referralSummary,
    retry: false,
  })
  const invitees = useQuery({
    queryKey: ["account", "referral", "invitees"],
    queryFn: accountApi.referralInvitees,
    retry: false,
  })
  const events = useQuery({
    queryKey: ["account", "referral", "events"],
    queryFn: accountApi.referralEvents,
    retry: false,
  })
  const withdrawals = useQuery({
    queryKey: ["account", "referral", "withdrawals"],
    queryFn: accountApi.referralWithdrawals,
    retry: false,
  })
  const [inviteePage, setInviteePage] = useState(1)
  const [eventPage, setEventPage] = useState(1)
  const [withdrawalPage, setWithdrawalPage] = useState(1)
  const inviteeRows = invitees.data?.results ?? []
  const eventRows = events.data?.results ?? []
  const withdrawalRows = withdrawals.data?.results ?? []
  const inviteePageCount = Math.max(
    1,
    Math.ceil(inviteeRows.length / RECORD_PAGE_SIZE)
  )
  const eventPageCount = Math.max(
    1,
    Math.ceil(eventRows.length / RECORD_PAGE_SIZE)
  )
  const withdrawalPageCount = Math.max(
    1,
    Math.ceil(withdrawalRows.length / RECORD_PAGE_SIZE)
  )
  const inviteeCurrentPage = Math.min(inviteePage, inviteePageCount)
  const eventCurrentPage = Math.min(eventPage, eventPageCount)
  const withdrawalCurrentPage = Math.min(withdrawalPage, withdrawalPageCount)
  const inviteePageRows = inviteeRows.slice(
    (inviteeCurrentPage - 1) * RECORD_PAGE_SIZE,
    inviteeCurrentPage * RECORD_PAGE_SIZE
  )
  const eventPageRows = eventRows.slice(
    (eventCurrentPage - 1) * RECORD_PAGE_SIZE,
    eventCurrentPage * RECORD_PAGE_SIZE
  )
  const withdrawalPageRows = withdrawalRows.slice(
    (withdrawalCurrentPage - 1) * RECORD_PAGE_SIZE,
    withdrawalCurrentPage * RECORD_PAGE_SIZE
  )

  const [codeOpen, setCodeOpen] = useState(false)
  const [codeValue, setCodeValue] = useState("")
  const [transferOpen, setTransferOpen] = useState(false)
  const [transferAmount, setTransferAmount] = useState("50")
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [withdrawForm, setWithdrawForm] = useState({
    amount: "",
    channel: "alipay",
    realName: "",
    idNumber: "",
    payeeInfo: "",
    bankPhone: "",
    declare: false,
    consent: false,
  })

  const referralLink =
    referral.data?.inviteLink ||
    (referral.data?.invitePath
      ? `${window.location.origin}${referral.data.invitePath}`
      : "")
  const promoBalance = referral.data?.wallet?.promoBalance

  const updateCode = useMutation({
    mutationFn: (code: string) => accountApi.updateReferralCode(code),
    onSuccess: () => {
      setCodeOpen(false)
      setNotice(t("referral.codeUpdated"))
      void queryClient.invalidateQueries({ queryKey: ["account", "referral"] })
    },
    onError: (cause) =>
      setNotice(
        cause instanceof Error ? cause.message : t("referral.codeUpdateFailed")
      ),
  })

  const transfer = useMutation({
    mutationFn: (amount: string) => accountApi.transferReferralBalance(amount),
    onSuccess: () => {
      setTransferOpen(false)
      setTransferAmount("")
      setNotice(t("referral.transferDone"))
      void queryClient.invalidateQueries({ queryKey: ["account", "referral"] })
      void queryClient.invalidateQueries({ queryKey: ["account", "wallet"] })
    },
    onError: (cause) =>
      setNotice(
        cause instanceof Error ? cause.message : t("referral.transferFailed")
      ),
  })

  const withdraw = useMutation({
    mutationFn: () => {
      const amount = Number(withdrawForm.amount) || 0
      const payeeInfo =
        withdrawForm.channel === "bank"
          ? `${withdrawForm.payeeInfo.trim()} 预留手机号:${withdrawForm.bankPhone.trim()}`
          : withdrawForm.payeeInfo.trim()
      return accountApi.submitReferralWithdrawal({
        amount: amount.toFixed(2),
        channel: withdrawForm.channel,
        realName: withdrawForm.realName.trim(),
        idNumber: withdrawForm.idNumber.trim(),
        payeeInfo,
        sensitiveConsent: true,
      })
    },
    onSuccess: () => {
      setWithdrawOpen(false)
      setWithdrawForm({
        amount: "",
        channel: "alipay",
        realName: "",
        idNumber: "",
        payeeInfo: "",
        bankPhone: "",
        declare: false,
        consent: false,
      })
      setNotice(t("referral.withdrawFiled"))
      void queryClient.invalidateQueries({ queryKey: ["account", "referral"] })
      void queryClient.invalidateQueries({
        queryKey: ["account", "referral", "withdrawals"],
      })
    },
    onError: (cause) =>
      setNotice(
        cause instanceof Error ? cause.message : t("referral.withdrawFailed")
      ),
  })

  const withdrawAmount = Number(withdrawForm.amount) || 0
  const withdrawDisabled =
    withdraw.isPending ||
    withdrawAmount <= 0 ||
    withdrawAmount > Number(promoBalance ?? 0) ||
    !withdrawForm.realName.trim() ||
    !withdrawForm.idNumber.trim() ||
    !withdrawForm.payeeInfo.trim() ||
    (withdrawForm.channel === "bank" &&
      !/^1[3-9]\d{9}$/.test(withdrawForm.bankPhone.trim())) ||
    !withdrawForm.declare ||
    !withdrawForm.consent

  async function copyText(value: string, message: string) {
    if (!value) {
      return
    }
    try {
      await navigator.clipboard.writeText(value)
      setNotice(message)
    } catch {
      setNotice(t("referral.copyFailed"))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {notice && (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlusIcon className="size-4" />
            {t("account.referralTab")}
          </CardTitle>
          <CardDescription>{t("referral.inviteLinkHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {referral.isLoading ? (
            <Spinner />
          ) : referral.isError ? (
            <p className="text-sm text-muted-foreground">
              {t("referral.loadFailed")}
            </p>
          ) : referral.data ? (
            <>
              {referral.data.enabled === false && (
                <p className="text-sm text-muted-foreground">
                  {t("referral.programDisabled")}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  readOnly
                  value={referralLink}
                  className="min-w-52 flex-1 font-mono text-xs"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    void copyText(referralLink, t("referral.linkCopied"))
                  }
                >
                  <Link2Icon />
                  {t("referral.copyLink")}
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted-foreground">
                  {t("referral.inviteCodeLabel")}
                </span>
                <span className="font-mono font-medium">
                  {referral.data.code || "—"}
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("referral.codeCopied")}
                  onClick={() =>
                    void copyText(
                      referral.data?.code ?? "",
                      t("referral.codeCopied")
                    )
                  }
                >
                  <CopyIcon />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={Boolean(
                    referral.data.codeChangeAvailableAt ||
                    referral.data.codeChangeLockedUntil
                  )}
                  onClick={() => {
                    setCodeValue(referral.data?.code ?? "")
                    setCodeOpen(true)
                  }}
                >
                  {t("referral.editCode")}
                </Button>
                {(referral.data.codeChangeAvailableAt ||
                  referral.data.codeChangeLockedUntil) && (
                  <span className="text-xs text-muted-foreground">
                    {t("referral.codeChangeLockedUntil", {
                      date: formatDate(
                        referral.data.codeChangeAvailableAt ||
                          referral.data.codeChangeLockedUntil
                      ),
                    })}
                  </span>
                )}
              </div>
              {referral.data.tier && (
                <p className="text-xs text-muted-foreground">
                  {t("referral.tierTitle")}:{" "}
                  {t("referral.tierLevel", {
                    level: referral.data.tier.level ?? 0,
                  })}
                  {referral.data.tier.name
                    ? ` · ${referral.data.tier.name}`
                    : ""}
                  {" · "}
                  {t("referral.firstPaymentRate")}{" "}
                  {Number(referral.data.tier.firstPaymentRate ?? 0)}%{" · "}
                  {t("referral.renewalRate")}{" "}
                  {Number(referral.data.tier.renewalRate ?? 0)}%
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-4">
                <Stat
                  label={t("referral.totalInvites")}
                  value={String(referral.data.totals?.inviteCount ?? 0)}
                />
                <Stat
                  label={t("referral.totalCommission")}
                  value={formatMoney(
                    referral.data.totals?.totalCommission ?? 0,
                    currency
                  )}
                />
                <Stat
                  label={t("referral.totalSales")}
                  value={formatMoney(
                    referral.data.totals?.totalSales ?? 0,
                    currency
                  )}
                />
                <Stat
                  label={t("referral.totalClicks")}
                  value={String(referral.data.totals?.clickCount ?? 0)}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">
                    {t("account.billing.promoBalance")}
                  </span>
                  <span className="font-heading text-lg font-semibold">
                    {formatMoney(promoBalance ?? 0, currency)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={Number(promoBalance ?? 0) <= 0}
                    onClick={() => {
                      setTransferAmount(String(promoBalance ?? ""))
                      setTransferOpen(true)
                    }}
                  >
                    {t("referral.transferToMain")}
                  </Button>
                  <Button
                    size="sm"
                    disabled={Number(promoBalance ?? 0) <= 0}
                    onClick={() => {
                      setWithdrawForm((value) => ({
                        ...value,
                        amount: String(promoBalance ?? ""),
                      }))
                      setWithdrawOpen(true)
                    }}
                  >
                    <WalletIcon />
                    {t("referral.withdrawAction")}
                  </Button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("referral.inviteesTitle")}
                </span>
                {inviteeRows.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {t("referral.emptyInvitees")}
                  </p>
                ) : (
                  <>
                    <div className="divide-y">
                      {inviteePageRows.map((invitee, index) => (
                        <div
                          key={invitee.id ?? index}
                          className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                        >
                          <span className="font-medium">
                            {invitee.invitee || invitee.username || invitee.id}
                          </span>
                          <span className="text-muted-foreground">
                            {(invitee.registeredAt || invitee.createdAt) &&
                              t("referral.registeredAt", {
                                date: formatDate(
                                  invitee.registeredAt || invitee.createdAt
                                ),
                              })}
                            {invitee.totalCommission !== undefined && (
                              <>
                                {" · "}
                                {t("referral.contribution", {
                                  commission: formatMoney(
                                    invitee.totalCommission,
                                    currency
                                  ),
                                })}
                              </>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                    <RecordPagination
                      page={inviteeCurrentPage}
                      totalPages={inviteePageCount}
                      onPageChange={setInviteePage}
                    />
                  </>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("referral.eventsTitle")}
                </span>
                {eventRows.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {t("referral.emptyEvents")}
                  </p>
                ) : (
                  <>
                    <div className="divide-y">
                      {eventPageRows.map((event, index) => {
                        const incoming = !String(event.amount ?? "")
                          .trim()
                          .startsWith("-")
                        return (
                          <div
                            key={event.id ?? index}
                            className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                          >
                            <div className="flex min-w-0 flex-col">
                              <span className="font-medium">
                                {t(
                                  "account.transactionDescriptions.referralCommission"
                                )}
                              </span>
                              <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                                <span>
                                  {event.createdAt
                                    ? formatDateTime(event.createdAt)
                                    : ""}
                                </span>
                                <span>·</span>
                                <span>{t("account.promoBalance")}</span>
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
                              {formatMoney(event.amount ?? 0, currency)}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                    <RecordPagination
                      page={eventCurrentPage}
                      totalPages={eventPageCount}
                      onPageChange={setEventPage}
                    />
                  </>
                )}
              </div>

              {withdrawalRows.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("referral.withdrawalsTitle")}
                  </span>
                  <div className="divide-y">
                    {withdrawalPageRows.map((item, index) => (
                      <div
                        key={String(item.id ?? index)}
                        className="flex items-center justify-between gap-3 py-2 text-sm"
                      >
                        <span className="text-muted-foreground">
                          {String(item.createdAt ?? "")}
                        </span>
                        <span className="font-mono">
                          {formatMoney(Number(item.amount ?? 0), currency)}
                        </span>
                        <span>{String(item.status ?? "")}</span>
                      </div>
                    ))}
                  </div>
                  <RecordPagination
                    page={withdrawalCurrentPage}
                    totalPages={withdrawalPageCount}
                    onPageChange={setWithdrawalPage}
                  />
                </div>
              )}
            </>
          ) : null}
        </CardContent>
      </Card>

      <Dialog open={codeOpen} onOpenChange={setCodeOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("referral.editCodeTitle")}</DialogTitle>
            <DialogDescription>{t("referral.editCodeHint")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <Input
              value={codeValue}
              maxLength={16}
              placeholder={t("referral.editCodePlaceholder")}
              onChange={(event) =>
                setCodeValue(event.target.value.toUpperCase())
              }
            />
            <p className="text-xs text-muted-foreground">
              {t("referral.editCodeWarning")}
            </p>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setCodeOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                disabled={
                  updateCode.isPending ||
                  !/^[A-Z0-9]{4,16}$/.test(codeValue.trim())
                }
                onClick={() => updateCode.mutate(codeValue.trim())}
              >
                {updateCode.isPending && <Spinner />}
                {t("common.save")}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("referral.transferTitle")}</DialogTitle>
            <DialogDescription>
              {t("referral.transferHint", {
                amount: formatMoney(promoBalance ?? 0, currency),
              })}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <Input
              type="number"
              min={0}
              step="0.01"
              value={transferAmount}
              onChange={(event) => setTransferAmount(event.target.value)}
            />
            <DialogFooter>
              <Button variant="ghost" onClick={() => setTransferOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                disabled={
                  transfer.isPending ||
                  !transferAmount ||
                  Number(transferAmount) <= 0 ||
                  Number(transferAmount) > Number(promoBalance ?? 0)
                }
                onClick={() => transfer.mutate(transferAmount)}
              >
                {transfer.isPending && <Spinner />}
                {t("referral.transferConfirm")}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={withdrawOpen} onOpenChange={setWithdrawOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("referral.withdrawTitle")}</DialogTitle>
            <DialogDescription>
              {t("referral.withdrawHint", {
                amount: formatMoney(promoBalance ?? 0, currency),
              })}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm">
                {t("referral.withdrawAmount")}
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={withdrawForm.amount}
                  onChange={(event) =>
                    setWithdrawForm((value) => ({
                      ...value,
                      amount: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                {t("referral.withdrawChannel")}
                <select
                  className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none dark:bg-input/30"
                  value={withdrawForm.channel}
                  onChange={(event) =>
                    setWithdrawForm((value) => ({
                      ...value,
                      channel: event.target.value,
                    }))
                  }
                >
                  <option value="alipay">
                    {t("referral.withdrawChannelAlipay")}
                  </option>
                  <option value="bank">
                    {t("referral.withdrawChannelBank")}
                  </option>
                </select>
              </label>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm">
                {t("referral.withdrawRealName")}
                <Input
                  value={withdrawForm.realName}
                  onChange={(event) =>
                    setWithdrawForm((value) => ({
                      ...value,
                      realName: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                {t("referral.withdrawIdNumber")}
                <Input
                  value={withdrawForm.idNumber}
                  onChange={(event) =>
                    setWithdrawForm((value) => ({
                      ...value,
                      idNumber: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
            <label className="flex flex-col gap-1.5 text-sm">
              {t("referral.withdrawPayee")}
              <Input
                value={withdrawForm.payeeInfo}
                onChange={(event) =>
                  setWithdrawForm((value) => ({
                    ...value,
                    payeeInfo: event.target.value,
                  }))
                }
              />
            </label>
            {withdrawForm.channel === "bank" && (
              <label className="flex flex-col gap-1.5 text-sm">
                {t("referral.withdrawBankPhone")}
                <Input
                  value={withdrawForm.bankPhone}
                  onChange={(event) =>
                    setWithdrawForm((value) => ({
                      ...value,
                      bankPhone: event.target.value,
                    }))
                  }
                />
              </label>
            )}
            <label className="flex items-center gap-2 text-sm">
              <Switch
                size="sm"
                checked={withdrawForm.declare}
                onCheckedChange={(checked) =>
                  setWithdrawForm((value) => ({
                    ...value,
                    declare: Boolean(checked),
                  }))
                }
              />
              {t("referral.withdrawDeclare")}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Switch
                size="sm"
                checked={withdrawForm.consent}
                onCheckedChange={(checked) =>
                  setWithdrawForm((value) => ({
                    ...value,
                    consent: Boolean(checked),
                  }))
                }
              />
              {t("referral.withdrawConsent")}
            </label>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setWithdrawOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                disabled={withdrawDisabled}
                onClick={() => withdraw.mutate()}
              >
                {withdraw.isPending && <Spinner />}
                {t("referral.withdrawSubmit")}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
