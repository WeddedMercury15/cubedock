import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import {
  ArrowRightIcon,
  BotIcon,
  CalendarClockIcon,
  HardDriveIcon,
  RocketIcon,
  ServerIcon,
  SparklesIcon,
} from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useSite } from "@/hooks/use-site"
import { useI18n } from "@/i18n"
import { publicApi } from "@/lib/api/public"
import { formatMemory, formatMoney } from "@/lib/format"

export function HomePage() {
  const { t } = useI18n()
  const { site } = useSite()
  const catalog = useQuery({
    queryKey: ["public", "catalog"],
    queryFn: publicApi.catalog,
    staleTime: 5 * 60_000,
  })

  const games = catalog.data?.games.slice(0, 6) ?? []
  const plans =
    catalog.data?.plans.filter((plan) => !plan.comingSoon).slice(0, 3) ?? []

  const features = [
    {
      icon: RocketIcon,
      title: t("home.featureDeployTitle"),
      description: t("home.featureDeployDescription"),
    },
    {
      icon: HardDriveIcon,
      title: t("home.featureDataTitle"),
      description: t("home.featureDataDescription"),
    },
    {
      icon: BotIcon,
      title: t("home.featureAiTitle"),
      description: t("home.featureAiDescription"),
    },
    {
      icon: ServerIcon,
      title: t("home.featureOpsTitle"),
      description: t("home.featureOpsDescription"),
    },
  ]

  return (
    <div className="flex flex-col">
      <section className="relative overflow-hidden border-b">
        <img
          src="/backgrounds/hero.webp"
          alt=""
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/90 to-background/30" />
        <div className="relative mx-auto w-full max-w-6xl px-4 py-20 lg:py-28">
          <div className="flex max-w-2xl flex-col items-start gap-5">
            <Badge variant="outline" className="bg-background/60">
              <SparklesIcon />
              {t("home.badge")}
            </Badge>
            <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              {t("home.title")}
            </h1>
            <p className="max-w-xl text-base text-muted-foreground">
              {t("home.description")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="lg" render={<Link to="/games" />}>
                {t("home.primaryCta")}
                <ArrowRightIcon data-icon="inline-end" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                render={<Link to="/pricing" />}
              >
                {t("home.secondaryCta")}
              </Button>
            </div>
            <div className="mt-6 grid w-full max-w-lg grid-cols-3 gap-3">
              <Stat
                value={catalog.data ? String(catalog.data.games.length) : "—"}
                label={t("home.statGames")}
              />
              <Stat
                value={catalog.data ? String(catalog.data.plans.length) : "—"}
                label={t("home.statPlans")}
              />
              <Stat
                value={
                  site?.dataRetentionDays
                    ? String(site.dataRetentionDays)
                    : "—"
                }
                label={t("home.statRetention")}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              {t("home.featuredTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("home.featuredDescription")}
            </p>
          </div>
          <Button variant="ghost" size="sm" render={<Link to="/games" />}>
            {t("common.viewAll")}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
        {catalog.isLoading ? (
          <LoadingState />
        ) : catalog.isError ? (
          <ErrorState onRetry={() => void catalog.refetch()} />
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {games.map((game) => (
              <Card key={game.id} className="overflow-hidden pt-0">
                <img
                  src={game.iconUrl}
                  alt={game.name}
                  loading="lazy"
                  className="aspect-[16/9] w-full object-cover"
                />
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-2">
                    <span className="truncate">{game.name}</span>
                    <Badge variant="secondary">
                      {t("games.templates", { count: game.templateCount })}
                    </Badge>
                  </CardTitle>
                  <CardDescription className="line-clamp-2">
                    {game.description}
                  </CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="border-y bg-muted/30">
        <div className="mx-auto w-full max-w-6xl px-4 py-16">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              {t("home.featuresTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("home.featuresDescription")}
            </p>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <Card key={feature.title}>
                <CardHeader>
                  <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-muted">
                    <feature.icon className="size-4" />
                  </div>
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              {t("home.pricingTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("home.pricingDescription")}
            </p>
          </div>
          <Button variant="ghost" size="sm" render={<Link to="/pricing" />}>
            {t("common.viewAll")}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => (
            <Card key={plan.id}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  <span>{plan.name}</span>
                  {plan.isRecommended && (
                    <Badge>{t("common.recommended")}</Badge>
                  )}
                </CardTitle>
                <CardDescription className="line-clamp-2">
                  {plan.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex items-baseline gap-1">
                  <span className="font-heading text-2xl font-semibold">
                    {formatMoney(plan.priceMonthly)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("common.perMonth")}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline">
                    {formatMemory(plan.memoryMb)}
                  </Badge>
                  <Badge variant="outline">
                    {formatMemory(plan.diskMb)}
                  </Badge>
                  <Badge variant="outline">
                    {plan.bandwidthMbps} Mbps
                  </Badge>
                </div>
                <Button
                  variant="outline"
                  render={<Link to="/pricing" />}
                >
                  {t("pricing.start")}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-t bg-muted/30">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-4 px-4 py-16 text-center">
          <CalendarClockIcon className="size-6 text-muted-foreground" />
          <h2 className="font-heading text-2xl font-semibold tracking-tight">
            {t("home.ctaTitle")}
          </h2>
          <p className="max-w-lg text-sm text-muted-foreground">
            {t("home.ctaDescription")}
          </p>
          <Button size="lg" render={<Link to="/register" />}>
            {t("home.ctaAction")}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
      </section>
    </div>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-lg border bg-background/60 p-3 backdrop-blur">
      <div className="font-heading text-xl font-semibold">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}
