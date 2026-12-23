import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { SiQq, SiWechat } from "@icons-pack/react-simple-icons"
import { KeyRoundIcon, ShieldIcon, UsersIcon } from "lucide-react"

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
import { toast } from "@/components/ui/toast"
import { useI18n } from "@/i18n"
import type { MessageKey } from "@/i18n"
import { accountApi, type SocialAccount } from "@/lib/api/account"
import { authApi } from "@/lib/api/auth"
import type { User } from "@/lib/api/types"
import { formatDate } from "@/lib/format"
import { safeHttpsUrl } from "@/lib/safe-url"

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

export function AccountSecuritySection({ user }: { user: User }) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [notice, setNotice] = useState("")
  const [method, setMethod] = useState<"password" | "sms">("password")
  const [values, setValues] = useState({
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
      const issue = passwordIssue(t, method, values)
      if (issue) {
        throw new Error(issue)
      }
      return accountApi.changePassword({
        currentPassword:
          method === "password" ? values.currentPassword : undefined,
        smsCode: method === "sms" ? values.smsCode.trim() : undefined,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      })
    },
    onSuccess: () => {
      setValues({
        currentPassword: "",
        smsCode: "",
        newPassword: "",
        confirmPassword: "",
      })
      setPasswordError("")
      setNotice(t("account.passwordChanged"))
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
    refetchOnMount: "always",
  })
  const [socialBusy, setSocialBusy] = useState("")
  const [unbinding, setUnbinding] = useState<SocialAccount | null>(null)
  const [avatarErrors, setAvatarErrors] = useState<Record<string, boolean>>({})

  const unbindSocial = useMutation({
    mutationFn: (provider: string) => accountApi.unbindSocial(provider),
    onSuccess: () => {
      setUnbinding(null)
      toast.add({ title: t("account.socialUnbindSuccess"), type: "success" })
      void queryClient.invalidateQueries({ queryKey: ["account", "social"] })
    },
    onError: (cause) =>
      toast.add({
        title:
          cause instanceof Error ? cause.message : t("account.socialUnbindFailed"),
        type: "error",
      }),
  })

  async function bindSocial(provider: SocialAccount) {
    if (socialBusy) {
      return
    }
    setSocialBusy(provider.provider)
    try {
      const result = await authApi.oauthAuthorize(provider.provider, "bind")
      const url = safeHttpsUrl(result.authorizeUrl)
      if (!url) {
        toast.add({ title: t("account.socialBindFailed"), type: "error" })
        setSocialBusy("")
        return
      }
      window.location.href = url
    } catch (cause) {
      toast.add({
        title:
          cause instanceof Error ? cause.message : t("account.socialBindFailed"),
        type: "error",
      })
      setSocialBusy("")
    }
  }

  const socialAccounts = (social.data?.accounts ?? [])
    .filter((account) => account.provider !== "devmock" || account.bound)
    .sort((a, b) => {
      const order = (provider: string) =>
        provider === "wechat" ? 0 : provider === "qq" ? 1 : 2
      return order(a.provider) - order(b.provider)
    })

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldIcon className="size-4" />
            {t("account.passwordTitle")}
          </CardTitle>
          <CardDescription>{t("account.passwordDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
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
                autoComplete="current-password"
                value={values.currentPassword}
                onChange={(event) =>
                  setValues((value) => ({
                    ...value,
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
                  className="w-40"
                  maxLength={6}
                  value={values.smsCode}
                  disabled={!user.phone}
                  placeholder={t("account.smsCodePlaceholder")}
                  onChange={(event) =>
                    setValues((value) => ({
                      ...value,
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
                autoComplete="new-password"
                value={values.newPassword}
                onChange={(event) =>
                  setValues((value) => ({
                    ...value,
                    newPassword: event.target.value,
                  }))
                }
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              {t("account.confirmPassword")}
              <Input
                type="password"
                autoComplete="new-password"
                value={values.confirmPassword}
                onChange={(event) =>
                  setValues((value) => ({
                    ...value,
                    confirmPassword: event.target.value,
                  }))
                }
              />
            </label>
          </div>

          {passwordError && (
            <p className="text-xs text-destructive">{passwordError}</p>
          )}
          {notice && <p className="text-xs text-muted-foreground">{notice}</p>}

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
                  <div className="flex size-9 items-center justify-center rounded-full bg-muted">
                    {account.avatarUrl && !avatarErrors[account.provider] ? (
                      <img
                        src={account.avatarUrl}
                        alt=""
                        className="size-full rounded-full object-cover"
                        onError={() =>
                          setAvatarErrors((current) => ({
                            ...current,
                            [account.provider]: true,
                          }))
                        }
                      />
                    ) : account.provider === "qq" ? (
                      <SiQq className="size-4" />
                    ) : account.provider === "wechat" ? (
                      <SiWechat className="size-4" />
                    ) : (
                      <span className="text-sm font-medium">
                        {providerName.slice(0, 1)}
                      </span>
                    )}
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

      <Dialog
        open={unbinding !== null}
        onOpenChange={(open) => !open && setUnbinding(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {t("account.socialUnbindConfirmTitle", {
                provider: unbinding?.displayName || "",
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
