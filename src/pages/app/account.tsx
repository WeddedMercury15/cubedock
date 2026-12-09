import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  CopyIcon,
  GiftIcon,
  KeyRoundIcon,
  LanguagesIcon,
  Link2Icon,
  MoonIcon,
  SaveIcon,
  ShieldIcon,
  SparklesIcon,
  TrophyIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTheme } from "@/components/theme-provider"
import { useI18n, type MessageKey } from "@/i18n"
import { accountApi, type SocialAccount } from "@/lib/api/account"
import { authApi } from "@/lib/api/auth"
import { billingApi } from "@/lib/api/billing"
import { formatDate, formatMoney } from "@/lib/format"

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

  const social = useQuery({
    queryKey: ["account", "social"],
    queryFn: accountApi.social,
    retry: false,
  })

  const membership = useQuery({
    queryKey: ["account", "membership"],
    queryFn: accountApi.membership,
    retry: false,
  })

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

  const [socialBusy, setSocialBusy] = useState("")
  const [unbinding, setUnbinding] = useState<SocialAccount | null>(null)
  const [redeemOpen, setRedeemOpen] = useState(false)
  const [redeemPoints, setRedeemPoints] = useState("")
  const [codeOpen, setCodeOpen] = useState(false)
  const [codeValue, setCodeValue] = useState("")
  const [transferOpen, setTransferOpen] = useState(false)
  const [transferAmount, setTransferAmount] = useState("")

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

  const redeemRatio = membership.data?.redeemPointsPerYuan || 100
  const pointsBalance = membership.data?.profile?.pointsBalance ?? 0
  const redeemAmount = Math.floor((Number(redeemPoints) || 0) / redeemRatio)

  const redeem = useMutation({
    mutationFn: (points: number) => accountApi.redeemPoints(points),
    onSuccess: (result) => {
      setRedeemOpen(false)
      setRedeemPoints("")
      setNotice({
        tone: "success",
        message: t("membership.redeemSuccess", {
          amount: result?.creditedAmount ?? redeemAmount,
        }),
      })
      void queryClient.invalidateQueries({
        queryKey: ["account", "membership"],
      })
      void queryClient.invalidateQueries({ queryKey: ["account", "wallet"] })
    },
    onError: (cause) =>
      setNotice({
        tone: "error",
        message:
          cause instanceof Error ? cause.message : t("membership.redeemFailed"),
      }),
  })

  const updateCode = useMutation({
    mutationFn: (code: string) => accountApi.updateReferralCode(code),
    onSuccess: () => {
      setCodeOpen(false)
      setNotice({ tone: "success", message: t("referral.codeUpdated") })
      void queryClient.invalidateQueries({ queryKey: ["account", "referral"] })
    },
    onError: (cause) =>
      setNotice({
        tone: "error",
        message:
          cause instanceof Error
            ? cause.message
            : t("referral.codeUpdateFailed"),
      }),
  })

  const transfer = useMutation({
    mutationFn: (amount: string) => accountApi.transferReferralBalance(amount),
    onSuccess: () => {
      setTransferOpen(false)
      setTransferAmount("")
      setNotice({ tone: "success", message: t("referral.transferDone") })
      void queryClient.invalidateQueries({ queryKey: ["account", "referral"] })
      void queryClient.invalidateQueries({ queryKey: ["account", "wallet"] })
    },
    onError: (cause) =>
      setNotice({
        tone: "error",
        message:
          cause instanceof Error ? cause.message : t("referral.transferFailed"),
      }),
  })

  const socialAccounts = (social.data?.accounts ?? []).filter(
    (account) => account.provider !== "devmock" || account.bound
  )
  const referralLink =
    referral.data?.inviteLink ||
    (referral.data?.invitePath
      ? `${window.location.origin}${referral.data.invitePath}`
      : "")
  const promoBalance = referral.data?.wallet?.promoBalance

  async function copyText(value: string, message: string) {
    if (!value) {
      return
    }
    try {
      await navigator.clipboard.writeText(value)
      setNotice({ tone: "success", message })
    } catch {
      setNotice({ tone: "error", message: t("referral.copyFailed") })
    }
  }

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
  const showUsername = Boolean(
    user.displayName && user.displayName !== user.username
  )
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

      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>{t("account.profile")}</CardTitle>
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
                {showUsername && (
                  <span className="truncate text-xs text-muted-foreground">
                    {user.username}
                  </span>
                )}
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

        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview">
              {t("account.tabs.overview")}
            </TabsTrigger>
            <TabsTrigger value="security">
              {t("account.tabs.security")}
            </TabsTrigger>
            <TabsTrigger value="membership">
              {t("account.membershipTab")}
            </TabsTrigger>
            <TabsTrigger value="referral">
              {t("account.referralTab")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-4">
            <div className="grid gap-4 md:grid-cols-2">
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
            </div>
          </TabsContent>

          <TabsContent value="security" className="mt-4">
            <div className="grid gap-4">
              <Card>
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
                        onChange={(event) =>
                          setCurrentPassword(event.target.value)
                        }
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
                        onChange={(event) =>
                          setConfirmPassword(event.target.value)
                        }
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
                            <span className="text-sm font-medium">
                              {providerName}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {account.bound
                                ? account.nickname || t("account.socialBound")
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
            </div>
          </TabsContent>

          <TabsContent value="membership" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GiftIcon className="size-4" />
                  {t("account.membershipTab")}
                </CardTitle>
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
                          {Number(
                            membership.data.profile.renewalDiscountPercent ?? 0
                          ) > 0
                            ? t("membership.discountBenefit", {
                                percent:
                                  membership.data.profile
                                    .renewalDiscountPercent,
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
                              Math.floor(pointsBalance / redeemRatio) *
                                redeemRatio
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
                          user.currency ?? "CNY"
                        )}
                      />
                      <Stat
                        label={t("membership.pointsBalance")}
                        value={String(pointsBalance)}
                      />
                      <Stat
                        label={t("membership.pointsRate")}
                        value={`×${membership.data.profile.pointsRate ?? 1}`}
                      />
                    </div>
                    {membership.data.profile.nextLevel ? (
                      <p className="text-xs text-muted-foreground">
                        {t("membership.nextLevel", {
                          name: membership.data.profile.nextLevel.name ?? "",
                        })}
                        {" · "}
                        {t("membership.remainingSpend", {
                          amount: formatMoney(
                            membership.data.profile.nextLevel.remainingSpend ??
                              0,
                            user.currency ?? "CNY"
                          ),
                        })}
                      </p>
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
                                  amount: formatMoney(
                                    level.unlockSpend ?? 0,
                                    user.currency ?? "CNY"
                                  ),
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
                    <div className="flex flex-col gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        {t("membership.ledgerTitle")}
                      </span>
                      {(membership.data.ledger ?? []).length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          {t("membership.ledgerEmpty")}
                        </p>
                      ) : (
                        (membership.data.ledger ?? [])
                          .slice(0, 8)
                          .map((entry) => (
                            <div
                              key={entry.id}
                              className="flex items-center justify-between gap-3 text-xs"
                            >
                              <span className="text-muted-foreground">
                                {entry.description ||
                                  t(
                                    `membership.ledgerType.${entry.type || "earn"}` as MessageKey
                                  )}
                              </span>
                              <span className="font-mono">
                                {(entry.amount ?? entry.points ?? 0) > 0
                                  ? "+"
                                  : ""}
                                {entry.amount ?? entry.points ?? 0}
                              </span>
                            </div>
                          ))
                      )}
                    </div>
                  </>
                ) : null}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="referral" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserPlusIcon className="size-4" />
                  {t("account.referralTab")}
                </CardTitle>
                <CardDescription>
                  {t("referral.inviteLinkHint")}
                </CardDescription>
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
                        {Number(referral.data.tier.firstPaymentRate ?? 0)}%
                        {" · "}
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
                          user.currency ?? "CNY"
                        )}
                      />
                      <Stat
                        label={t("referral.totalSales")}
                        value={formatMoney(
                          referral.data.totals?.totalSales ?? 0,
                          user.currency ?? "CNY"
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
                          {formatMoney(
                            promoBalance ?? 0,
                            user.currency ?? "CNY"
                          )}
                        </span>
                      </div>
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
                    </div>
                    <div className="flex flex-col gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        {t("referral.inviteesTitle")}
                      </span>
                      {(invitees.data?.results ?? []).length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          {t("referral.emptyInvitees")}
                        </p>
                      ) : (
                        (invitees.data?.results ?? []).map((invitee, index) => (
                          <div
                            key={invitee.id ?? index}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <span className="font-medium">
                              {invitee.invitee ||
                                invitee.username ||
                                invitee.id}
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
                                      user.currency ?? "CNY"
                                    ),
                                  })}
                                </>
                              )}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                ) : null}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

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
            <div className="flex justify-end gap-2">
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
            </div>
          </div>
        </DialogContent>
      </Dialog>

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
            <div className="flex justify-end gap-2">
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
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("referral.transferTitle")}</DialogTitle>
            <DialogDescription>
              {t("referral.transferHint", {
                amount: formatMoney(promoBalance ?? 0, user.currency ?? "CNY"),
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
            <div className="flex justify-end gap-2">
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
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border p-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-heading text-lg font-semibold">{value}</span>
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
