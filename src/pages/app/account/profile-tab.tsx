import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { KeyRoundIcon, ShieldIcon, UsersIcon } from "lucide-react"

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
import type { MessageKey } from "@/i18n"
import { accountApi, type SocialAccount } from "@/lib/api/account"
import { authApi } from "@/lib/api/auth"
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

function passwordIssue(
  translate: (key: MessageKey) => string,
  method: "password" | "sms",
  values: {
    currentPassword: string
    smsCode: string
    newPassword: string
    confirmPassword: string
  }
) {
  if (method === "password" && !values.currentPassword) {
    return translate("account.pwdCurrentRequired")
  }
  if (method === "sms" && !values.smsCode.trim()) {
    return translate("account.pwdSmsRequired")
  }
  if (!values.newPassword) {
    return translate("account.pwdNewRequired")
  }
  if (values.newPassword.length < 8) {
    return translate("account.pwdTooShort")
  }
  if (values.newPassword.length > 64) {
    return translate("account.pwdTooLong")
  }
  if (!/[A-Za-z\u4e00-\u9fff]/.test(values.newPassword)) {
    return translate("account.pwdNeedLetterAndDigit")
  }
  if (!/\d/.test(values.newPassword)) {
    return translate("account.pwdNeedLetterAndDigit")
  }
  if (method === "password" && values.currentPassword === values.newPassword) {
    return translate("account.pwdSameAsCurrent")
  }
  if (!values.confirmPassword) {
    return translate("account.pwdConfirmRequired")
  }
  if (values.newPassword !== values.confirmPassword) {
    return translate("account.pwdMismatch")
  }
  return ""
}

export function AccountProfileTab({ user }: { user: User }) {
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
  const [language, setLanguageValue] = useState(user.language || "zh-hans")
  const [notice, setNotice] = useState<{
    tone: "success" | "error"
    message: string
  } | null>(null)

  useEffect(() => {
    setUsername(user.username)
    setLanguageValue(user.language || "zh-hans")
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

  const [method, setMethod] = useState<"password" | "sms">("password")
  const [passwordValues, setPasswordValues] = useState({
    currentPassword: "",
    smsCode: "",
    newPassword: "",
    confirmPassword: "",
  })
  const [passwordError, setPasswordError] = useState("")
  const [smsCountdown, setSmsCountdown] = useState(0)

  useEffect(() => {
    if (smsCountdown <= 0) {
      return
    }
    const timer = window.setInterval(
      () => setSmsCountdown((value) => Math.max(0, value - 1)),
      1000
    )
    return () => window.clearInterval(timer)
  }, [smsCountdown])

  const sendPasswordSms = useMutation({
    mutationFn: accountApi.sendPasswordSms,
    onSuccess: (data) => {
      setPasswordError("")
      setSmsCountdown(
        data?.retryAfter && data.retryAfter > 0 ? data.retryAfter : 60
      )
    },
    onError: (cause) =>
      setPasswordError(
        cause instanceof Error ? cause.message : t("account.smsSendFailed")
      ),
  })

  const savePassword = useMutation({
    mutationFn: () => {
      const issue = passwordIssue(t, method, passwordValues)
      if (issue) {
        throw new Error(issue)
      }
      return accountApi.changePassword({
        currentPassword:
          method === "password" ? passwordValues.currentPassword : undefined,
        smsCode: method === "sms" ? passwordValues.smsCode.trim() : undefined,
        newPassword: passwordValues.newPassword,
        confirmPassword: passwordValues.confirmPassword,
      })
    },
    onSuccess: () => {
      setPasswordValues({
        currentPassword: "",
        smsCode: "",
        newPassword: "",
        confirmPassword: "",
      })
      setPasswordError("")
      setNotice({ tone: "success", message: t("account.passwordChanged") })
    },
    onError: (cause) =>
      setPasswordError(
        cause instanceof Error
          ? cause.message
          : t("account.passwordChangeFailed")
      ),
  })

  const social = useQuery({
    queryKey: ["account", "social"],
    queryFn: accountApi.social,
    retry: false,
  })
  const [socialBusy, setSocialBusy] = useState("")
  const [unbinding, setUnbinding] = useState<SocialAccount | null>(null)

  const unbindSocial = useMutation({
    mutationFn: (provider: string) => accountApi.unbindSocial(provider),
    onSuccess: () => {
      setUnbinding(null)
      setNotice({ tone: "success", message: t("account.socialUnbindSuccess") })
      void queryClient.invalidateQueries({ queryKey: ["account", "social"] })
    },
    onError: (cause) =>
      setNotice({
        tone: "error",
        message:
          cause instanceof Error
            ? cause.message
            : t("account.socialUnbindFailed"),
      }),
  })

  async function bindSocial(provider: SocialAccount) {
    if (socialBusy) {
      return
    }
    setSocialBusy(provider.provider)
    try {
      const result = await authApi.oauthAuthorize(provider.provider, "bind")
      const url = result.authorizeUrl || ""
      if (!/^https?:\/\//i.test(url)) {
        setNotice({ tone: "error", message: t("account.socialBindFailed") })
        setSocialBusy("")
        return
      }
      window.location.href = url
    } catch (cause) {
      setNotice({
        tone: "error",
        message:
          cause instanceof Error
            ? cause.message
            : t("account.socialBindFailed"),
      })
      setSocialBusy("")
    }
  }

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
  const securityScore = user.phone ? 2 : 1
  const securityLabel =
    securityScore >= 2
      ? t("account.securityStrong")
      : securityScore === 1
        ? t("account.securityGood")
        : t("account.securityBasic")

  const socialAccounts = (social.data?.accounts ?? []).filter(
    (account) => account.provider !== "devmock" || account.bound
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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

      {notice && (
        <Alert variant={notice.tone === "error" ? "destructive" : "default"}>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("account.basicInfo")}</CardTitle>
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

          <div className="flex flex-col gap-1.5 text-sm">
            {t("account.language")}
            <select
              className="h-8 w-full max-w-64 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
              value={language}
              onChange={(event) => {
                const value = event.target.value
                setLanguageValue(value)
                if (value === "en" || value === "en-US") {
                  setLanguage("en-US")
                } else {
                  setLanguage("zh-CN")
                }
              }}
            >
              <option value="zh-hans">简体中文</option>
              <option value="en">English</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {t("account.security")}: {securityLabel}
            </span>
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

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldIcon className="size-4" />
            {t("account.passwordTitle")}
          </CardTitle>
          <CardDescription>{t("account.passwordDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5 text-sm">
            {t("account.verifyMethod")}
            <div className="flex gap-1">
              <Button
                size="sm"
                variant={method === "password" ? "default" : "outline"}
                onClick={() => {
                  setMethod("password")
                  setPasswordError("")
                }}
              >
                {t("account.methodPassword")}
              </Button>
              <Button
                size="sm"
                variant={method === "sms" ? "default" : "outline"}
                onClick={() => {
                  setMethod("sms")
                  setPasswordError("")
                }}
              >
                {t("account.methodSms")}
              </Button>
            </div>
          </div>

          {method === "password" ? (
            <label className="flex flex-col gap-1.5 text-sm">
              {t("account.currentPassword")}
              <Input
                type="password"
                value={passwordValues.currentPassword}
                onChange={(event) =>
                  setPasswordValues((values) => ({
                    ...values,
                    currentPassword: event.target.value,
                  }))
                }
              />
            </label>
          ) : (
            <div className="flex flex-col gap-1.5 text-sm">
              {t("account.smsCodeLabel")}
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  className="max-w-40"
                  maxLength={6}
                  value={passwordValues.smsCode}
                  disabled={!user.phone}
                  placeholder={t("account.smsCodePlaceholder")}
                  onChange={(event) =>
                    setPasswordValues((values) => ({
                      ...values,
                      smsCode: event.target.value,
                    }))
                  }
                />
                <Button
                  variant="outline"
                  size="sm"
                  disabled={
                    !user.phone || smsCountdown > 0 || sendPasswordSms.isPending
                  }
                  onClick={() => sendPasswordSms.mutate()}
                >
                  {sendPasswordSms.isPending && <Spinner />}
                  {smsCountdown > 0
                    ? t("account.smsResendIn", { seconds: smsCountdown })
                    : t("account.sendSmsCode")}
                </Button>
              </div>
              {!user.phone && (
                <span className="text-xs text-muted-foreground">
                  {t("account.smsNoPhone")}
                </span>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm">
              {t("account.newPassword")}
              <Input
                type="password"
                value={passwordValues.newPassword}
                onChange={(event) =>
                  setPasswordValues((values) => ({
                    ...values,
                    newPassword: event.target.value,
                  }))
                }
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              {t("account.confirmPassword")}
              <Input
                type="password"
                value={passwordValues.confirmPassword}
                onChange={(event) =>
                  setPasswordValues((values) => ({
                    ...values,
                    confirmPassword: event.target.value,
                  }))
                }
              />
            </label>
          </div>

          {passwordError && (
            <p className="text-xs text-destructive">{passwordError}</p>
          )}

          <div>
            <Button
              size="sm"
              disabled={savePassword.isPending}
              onClick={() => savePassword.mutate()}
            >
              {savePassword.isPending && <Spinner />}
              <KeyRoundIcon />
              {t("account.changePassword")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UsersIcon className="size-4" />
            {t("account.socialTitle")}
          </CardTitle>
          <CardDescription>{t("account.socialDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {social.isLoading ? (
            <Spinner />
          ) : socialAccounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("account.socialNoneAvailable")}
            </p>
          ) : (
            socialAccounts.map((account) => {
              const providerName =
                account.provider === "qq"
                  ? t("account.socialProviderQq")
                  : account.provider === "wechat"
                    ? t("account.socialProviderWechat")
                    : account.provider === "devmock"
                      ? t("account.socialProviderDevMock")
                      : account.displayName || account.provider
              return (
                <div
                  key={account.provider}
                  className="flex flex-wrap items-center gap-3 rounded-lg border p-3"
                >
                  <div className="flex size-9 items-center justify-center rounded-full bg-muted text-sm font-medium">
                    {providerName.slice(0, 1)}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm font-medium">{providerName}</span>
                    <span className="text-xs text-muted-foreground">
                      {account.bound
                        ? account.boundAt
                          ? t("account.socialBoundAt", {
                              date: formatDate(account.boundAt),
                            })
                          : account.nickname || t("account.socialBound")
                        : t("account.socialNotBound")}
                    </span>
                  </div>
                  {account.bound ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={unbindSocial.isPending}
                      onClick={() => setUnbinding(account)}
                    >
                      {t("account.socialUnbind")}
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={Boolean(socialBusy)}
                      onClick={() => void bindSocial(account)}
                    >
                      {socialBusy === account.provider && <Spinner />}
                      {t("account.socialBind")}
                    </Button>
                  )}
                </div>
              )
            })
          )}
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

      <Dialog
        open={unbinding !== null}
        onOpenChange={(open) => !open && setUnbinding(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {t("account.socialUnbindConfirmTitle", {
                provider: unbinding?.displayName || unbinding?.provider || "",
              })}
            </DialogTitle>
            <DialogDescription>
              {t("account.socialUnbindConfirmText")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setUnbinding(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={unbindSocial.isPending}
              onClick={() =>
                unbinding && unbindSocial.mutate(unbinding.provider)
              }
            >
              {unbindSocial.isPending && <Spinner />}
              {t("account.socialUnbind")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
