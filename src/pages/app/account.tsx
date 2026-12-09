import { useQuery } from "@tanstack/react-query"
import { LanguagesIcon, MoonIcon, ShieldIcon } from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useTheme } from "@/components/theme-provider"
import { useI18n } from "@/i18n"
import { accountApi } from "@/lib/api/account"
import { formatMoney } from "@/lib/format"

export function AccountPage() {
  const { t, language, setLanguage } = useI18n()
  const { theme, setTheme } = useTheme()
  const query = useQuery({
    queryKey: ["account"],
    queryFn: accountApi.me,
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

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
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
            <dl className="flex flex-col gap-2 text-sm">
              <Row label={t("account.email")} value={user.email} />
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
              {formatMoney(user.balance ?? 0, user.currency ?? "CNY")}
            </div>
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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldIcon className="size-4" />
              {t("account.security")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {t("account.securityHint")}
            </p>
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
