import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  KeyRoundIcon,
  LanguagesIcon,
  MoonIcon,
  SaveIcon,
  ShieldIcon,
} from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { useTheme } from "@/components/theme-provider"
import { useI18n } from "@/i18n"
import { accountApi } from "@/lib/api/account"
import { billingApi } from "@/lib/api/billing"
import { formatMoney } from "@/lib/format"

export function AccountPage() {
  const { t, language, setLanguage } = useI18n()
  const { theme, setTheme } = useTheme()
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ["account"],
    queryFn: accountApi.me,
  })

  const wallet = useQuery({
    queryKey: ["account", "wallet"],
    queryFn: billingApi.wallet,
  })

  const [displayName, setDisplayName] = useState("")
  const [email, setEmail] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [notice, setNotice] = useState<{
    tone: "success" | "error"
    message: string
  } | null>(null)

  useEffect(() => {
    if (query.data) {
      setDisplayName(query.data.displayName ?? "")
      setEmail(query.data.email ?? "")
    }
  }, [query.data])

  const profile = useMutation({
    mutationFn: () =>
      accountApi.update({
        displayName: displayName.trim() || undefined,
        email: email.trim() || undefined,
      }),
    onSuccess: () => {
      setNotice({ tone: "success", message: t("account.profileSaved") })
      void queryClient.invalidateQueries({ queryKey: ["account"] })
    },
    onError: (cause) =>
      setNotice({
        tone: "error",
        message: cause instanceof Error ? cause.message : t("error.generic"),
      }),
  })

  const password = useMutation({
    mutationFn: () =>
      accountApi.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      }),
    onSuccess: () => {
      setNotice({ tone: "success", message: t("account.passwordChanged") })
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
    },
    onError: (cause) =>
      setNotice({
        tone: "error",
        message: cause instanceof Error ? cause.message : t("error.generic"),
      }),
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

  const user = query.data
  const name = user.displayName || user.username
  const passwordMismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword
  const passwordTooShort = newPassword.length > 0 && newPassword.length < 8

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {t("account.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("account.description")}
        </p>
      </div>

      {notice && (
        <Alert variant={notice.tone === "error" ? "destructive" : "default"}>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>{t("account.profile")}</CardTitle>
            <CardDescription>{user.username}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <Avatar className="size-12">
                <AvatarImage src={user.avatarUrl} alt="" />
                <AvatarFallback>
                  {name.slice(0, 1).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {user.username}
                </span>
              </div>
            </div>
            <Separator />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm">
                {t("account.displayName")}
                <Input
                  value={displayName}
                  placeholder={user.username}
                  onChange={(event) => setDisplayName(event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                {t("account.email")}
                <Input
                  type="email"
                  value={email}
                  placeholder={t("account.notSet")}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
            </div>
            <div>
              <Button
                size="sm"
                disabled={profile.isPending}
                onClick={() => profile.mutate()}
              >
                {profile.isPending ? <Spinner /> : <SaveIcon />}
                {t("common.save")}
              </Button>
            </div>
            <dl className="flex flex-col gap-2 text-sm">
              <Row label={t("account.phone")} value={user.phone} />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("account.balance")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-heading text-3xl font-semibold">
              {formatMoney(
                wallet.data?.balance ?? user.balance ?? 0,
                wallet.data?.currency ?? user.currency ?? "CNY"
              )}
            </div>
            {Number(wallet.data?.promoBalance ?? 0) > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                {t("account.billing.promoBalance")}:{" "}
                {formatMoney(
                  wallet.data?.promoBalance ?? 0,
                  wallet.data?.currency ?? "CNY"
                )}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("account.preferences")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm">
                <LanguagesIcon className="size-4 text-muted-foreground" />
                {t("account.language")}
              </div>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant={language === "zh-CN" ? "default" : "outline"}
                  onClick={() => setLanguage("zh-CN")}
                >
                  简体中文
                </Button>
                <Button
                  size="sm"
                  variant={language === "en-US" ? "default" : "outline"}
                  onClick={() => setLanguage("en-US")}
                >
                  English
                </Button>
              </div>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm">
                <MoonIcon className="size-4 text-muted-foreground" />
                {t("account.theme")}
              </div>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant={theme === "light" ? "default" : "outline"}
                  onClick={() => setTheme("light")}
                >
                  {t("common.themeLight")}
                </Button>
                <Button
                  size="sm"
                  variant={theme === "dark" ? "default" : "outline"}
                  onClick={() => setTheme("dark")}
                >
                  {t("common.themeDark")}
                </Button>
                <Button
                  size="sm"
                  variant={theme === "system" ? "default" : "outline"}
                  onClick={() => setTheme("system")}
                >
                  {t("common.themeSystem")}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldIcon className="size-4" />
              {t("account.security")}
            </CardTitle>
            <CardDescription>{t("account.securityHint")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <KeyRoundIcon className="size-4 text-muted-foreground" />
              {t("account.changePassword")}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1.5 text-sm">
                {t("account.currentPassword")}
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                {t("account.newPassword")}
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                {t("account.confirmPassword")}
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("account.passwordHint")}
            </p>
            {passwordMismatch && (
              <p className="text-xs text-destructive">
                {t("account.passwordMismatch")}
              </p>
            )}
            {passwordTooShort && (
              <p className="text-xs text-destructive">
                {t("account.passwordTooShort")}
              </p>
            )}
            <div>
              <Button
                size="sm"
                disabled={
                  password.isPending ||
                  !currentPassword ||
                  !newPassword ||
                  !confirmPassword ||
                  passwordMismatch ||
                  passwordTooShort
                }
                onClick={() => password.mutate()}
              >
                {password.isPending ? <Spinner /> : <SaveIcon />}
                {t("account.changePassword")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value?: string }) {
  const { t } = useI18n()

  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate font-medium">{value || t("account.notSet")}</dd>
    </div>
  )
}
