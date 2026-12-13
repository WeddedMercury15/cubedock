import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n"
import { accountApi } from "@/lib/api/account"
import { billingApi } from "@/lib/api/billing"
import type { Invoice, Subscription, User } from "@/lib/api/types"
import { formatDate, formatMoney } from "@/lib/format"

function maskPhone(phone?: string) {
  if (!phone) {
    return ""
  }
  if (phone.includes("*")) {
    return phone
  }
  return phone.length < 7
    ? `${phone.slice(0, 1)}****`
    : `${phone.slice(0, 3)}****${phone.slice(-4)}`
}

export function AccountProfileSection({ user }: { user: User }) {
  const { t, setLanguage } = useI18n()
  const queryClient = useQueryClient()

  const subscriptions = useQuery({
    queryKey: ["account", "subscriptions", "summary"],
    queryFn: () => billingApi.subscriptions({ limit: 50 }),
    retry: false,
  })
  const invoices = useQuery({
    queryKey: ["account", "invoices", "summary"],
    queryFn: () => billingApi.invoices({ limit: 50 }),
    retry: false,
  })
  const wallet = useQuery({
    queryKey: ["account", "wallet"],
    queryFn: billingApi.wallet,
    retry: false,
  })
  const notifications = useQuery({
    queryKey: ["account", "notifications-summary"],
    queryFn: accountApi.notificationsSummary,
    retry: false,
  })
  const notificationCount = useQuery({
    queryKey: ["account", "notifications", "count"],
    queryFn: () => accountApi.notifications({ limit: 1 }),
    retry: false,
  })

  const [username, setUsername] = useState(user.username)
  const [language, setLanguageValue] = useState(
    String(user.language || "zh-hans")
      .toLowerCase()
      .startsWith("en")
      ? "en"
      : "zh-hans"
  )
  const [notice, setNotice] = useState<{
    tone: "success" | "error"
    message: string
  } | null>(null)

  useEffect(() => {
    setUsername(user.username)
    setLanguageValue(
      String(user.language || "zh-hans")
        .toLowerCase()
        .startsWith("en")
        ? "en"
        : "zh-hans"
    )
  }, [user.username, user.language])

  const profile = useMutation({
    mutationFn: () =>
      accountApi.update({
        username: username.trim() || undefined,
        language,
      }),
    onSuccess: () => {
      setNotice({ tone: "success", message: t("account.saved") })
      void queryClient.invalidateQueries({ queryKey: ["account"] })
    },
    onError: (cause) =>
      setNotice({
        tone: "error",
        message:
          cause instanceof Error ? cause.message : t("account.saveFailed"),
      }),
  })

  const [phoneOpen, setPhoneOpen] = useState(false)
  const [currentCode, setCurrentCode] = useState("")
  const [newPhone, setNewPhone] = useState("")
  const [newCode, setNewCode] = useState("")
  const [phoneError, setPhoneError] = useState("")
  const [currentCountdown, setCurrentCountdown] = useState(0)
  const [newCountdown, setNewCountdown] = useState(0)

  useEffect(() => {
    if (currentCountdown <= 0) {
      return
    }
    const timer = window.setInterval(
      () => setCurrentCountdown((value) => Math.max(0, value - 1)),
      1000
    )
    return () => window.clearInterval(timer)
  }, [currentCountdown])

  useEffect(() => {
    if (newCountdown <= 0) {
      return
    }
    const timer = window.setInterval(
      () => setNewCountdown((value) => Math.max(0, value - 1)),
      1000
    )
    return () => window.clearInterval(timer)
  }, [newCountdown])

  const sendCurrent = useMutation({
    mutationFn: accountApi.sendPhoneCode,
    onSuccess: (data) => {
      setPhoneError("")
      setCurrentCountdown(
        data?.retryAfter && data.retryAfter > 0 ? data.retryAfter : 60
      )
    },
    onError: (cause) =>
      setPhoneError(
        cause instanceof Error ? cause.message : t("account.phoneSmsSendFailed")
      ),
  })

  const sendNew = useMutation({
    mutationFn: (phone: string) => accountApi.sendNewPhoneCode(phone),
    onSuccess: (data) => {
      setPhoneError("")
      setNewCountdown(
        data?.retryAfter && data.retryAfter > 0 ? data.retryAfter : 60
      )
    },
    onError: (cause) =>
      setPhoneError(
        cause instanceof Error ? cause.message : t("account.phoneSmsSendFailed")
      ),
  })

  const changePhone = useMutation({
    mutationFn: () =>
      accountApi.changePhone({
        currentSmsCode: user.phone ? currentCode.trim() : undefined,
        newPhone: newPhone.trim(),
        newSmsCode: newCode.trim(),
      }),
    onSuccess: () => {
      setPhoneOpen(false)
      setCurrentCode("")
      setNewPhone("")
      setNewCode("")
      setNotice({
        tone: "success",
        message: user.phone
          ? t("account.phoneChanged")
          : t("account.phoneBound"),
      })
      void queryClient.invalidateQueries({ queryKey: ["account"] })
    },
    onError: (cause) =>
      setPhoneError(
        cause instanceof Error ? cause.message : t("account.phoneChangeFailed")
      ),
  })

  const subscriptionRows: Subscription[] = subscriptions.data?.results ?? []
  const activeSubscriptions = subscriptionRows.filter(
    (item) => item.status === "active"
  ).length
  const invoiceRows: Invoice[] = invoices.data?.results ?? []
  const dueInvoices = invoiceRows.filter(
    (item) => item.status === "open" || item.status === "past_due"
  )
  const unreadCount =
    notifications.data?.unreadCount ?? notifications.data?.unread ?? 0
  const currency = wallet.data?.currency ?? user.currency ?? "CNY"

  return (
    <div className="flex flex-col gap-4">
      {notice && (
        <Alert variant={notice.tone === "error" ? "destructive" : "default"}>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card size="sm">
          <CardHeader>
            <CardDescription>{t("account.statPlans")}</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {subscriptionRows.length}
            </CardTitle>
            <CardDescription className="text-xs">
              {t("account.statPlansHint", {
                active: activeSubscriptions,
                total: subscriptionRows.length,
              })}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>{t("account.statBalance")}</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {formatMoney(wallet.data?.balance ?? user.balance ?? 0, currency)}
            </CardTitle>
            <CardDescription className="text-xs">
              {t("account.statBalanceHint")}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>{t("account.statBills")}</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {dueInvoices.length}
            </CardTitle>
            <CardDescription className="text-xs">
              {dueInvoices.length > 0
                ? t("account.statBillsHint", { count: dueInvoices.length })
                : t("account.statBillsAllPaid")}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>{t("account.statMessages")}</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {unreadCount}
            </CardTitle>
            <CardDescription className="text-xs">
              {t("account.statMessagesHint", {
                total: notificationCount.data?.count ?? 0,
              })}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("account.basicInfo")}</CardTitle>
          <CardDescription>{t("account.profile")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm">
            {t("account.username")}
            <Input
              value={username}
              maxLength={16}
              disabled={user.canChangeUsername === false}
              placeholder={t("account.usernamePlaceholder")}
              onChange={(event) => setUsername(event.target.value)}
            />
            <span className="text-xs font-normal text-muted-foreground">
              {user.canChangeUsername === false
                ? t("account.usernameCooldown", {
                    date: user.usernameChangeAvailableAt
                      ? formatDate(user.usernameChangeAvailableAt)
                      : "-",
                  })
                : t("account.usernameHint")}
            </span>
          </label>

          <div className="flex flex-col gap-1.5 text-sm">
            {t("account.phone")}
            <div className="flex flex-wrap items-center gap-2">
              <Input
                readOnly
                value={maskPhone(user.phone) || t("account.phoneNotBound")}
                className="max-w-64"
              />
              <Button
                variant="outline"
                size="sm"
                disabled={user.canChangePhone === false}
                onClick={() => {
                  setPhoneError("")
                  setPhoneOpen(true)
                }}
              >
                {user.phone
                  ? t("account.phoneChangeAction")
                  : t("account.phoneBindAction")}
              </Button>
            </div>
            <span className="text-xs font-normal text-muted-foreground">
              {user.canChangePhone === false
                ? t("account.phoneCooldown", {
                    date: user.phoneChangeAvailableAt
                      ? formatDate(user.phoneChangeAvailableAt)
                      : "-",
                  })
                : user.phone
                  ? t("account.phoneHint")
                  : t("account.phoneBindHintShort")}
            </span>
          </div>

          <label className="flex max-w-64 flex-col gap-1.5 text-sm">
            {t("account.language")}
            <select
              className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
              value={language}
              onChange={(event) => {
                const value = event.target.value
                setLanguageValue(value)
                setLanguage(value === "en" ? "en-US" : "zh-CN")
              }}
            >
              <option value="zh-hans">简体中文</option>
              <option value="en">English</option>
            </select>
          </label>

          <div>
            <Button
              size="sm"
              disabled={profile.isPending}
              onClick={() => profile.mutate()}
            >
              {profile.isPending && <Spinner />}
              {t("account.save")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={phoneOpen} onOpenChange={setPhoneOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {user.phone
                ? t("account.phoneChangeTitle")
                : t("account.phoneBindTitle")}
            </DialogTitle>
            <DialogDescription>
              {user.phone
                ? t("account.phoneChangeHint")
                : t("account.phoneBindHint")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            {user.phone && (
              <>
                <div className="flex flex-col gap-1.5 text-sm">
                  {t("account.phoneCurrentLabel")}
                  <Input readOnly value={maskPhone(user.phone)} />
                </div>
                <div className="flex flex-col gap-1.5 text-sm">
                  {t("account.phoneCurrentCodeLabel")}
                  <div className="flex gap-2">
                    <Input
                      value={currentCode}
                      maxLength={6}
                      onChange={(event) => setCurrentCode(event.target.value)}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentCountdown > 0 || sendCurrent.isPending}
                      onClick={() => sendCurrent.mutate()}
                    >
                      {sendCurrent.isPending && <Spinner />}
                      {currentCountdown > 0
                        ? t("account.smsResendIn", {
                            seconds: currentCountdown,
                          })
                        : t("account.sendSmsCode")}
                    </Button>
                  </div>
                </div>
              </>
            )}
            <div className="flex flex-col gap-1.5 text-sm">
              {t("account.phoneNewLabel")}
              <div className="flex gap-2">
                <Input
                  value={newPhone}
                  maxLength={11}
                  placeholder={t("account.phoneNewPlaceholder")}
                  onChange={(event) => setNewPhone(event.target.value)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  disabled={
                    newCountdown > 0 ||
                    sendNew.isPending ||
                    !/^1[3-9]\d{9}$/.test(newPhone.trim())
                  }
                  onClick={() => sendNew.mutate(newPhone.trim())}
                >
                  {sendNew.isPending && <Spinner />}
                  {newCountdown > 0
                    ? t("account.smsResendIn", { seconds: newCountdown })
                    : t("account.sendSmsCode")}
                </Button>
              </div>
            </div>
            <div className="flex flex-col gap-1.5 text-sm">
              {t("account.phoneNewCodeLabel")}
              <Input
                value={newCode}
                maxLength={6}
                onChange={(event) => setNewCode(event.target.value)}
              />
            </div>
            {phoneError && (
              <p className="text-xs text-destructive">{phoneError}</p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPhoneOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                disabled={
                  changePhone.isPending ||
                  !newPhone.trim() ||
                  !newCode.trim() ||
                  (Boolean(user.phone) && !currentCode.trim())
                }
                onClick={() => changePhone.mutate()}
              >
                {changePhone.isPending && <Spinner />}
                {user.phone
                  ? t("account.phoneChangeSubmit")
                  : t("account.phoneBindSubmit")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
