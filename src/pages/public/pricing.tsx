import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/i18n"
import { publicApi } from "@/lib/api/public"
import { formatCpu, formatMemory, formatMoney } from "@/lib/format"
import { useAuthStore } from "@/stores/auth"

export function PricingPage() {
  const { t } = useI18n()
  const session = useAuthStore((state) => state.session)
  const catalog = useQuery({
    queryKey: ["public", "catalog"],
    queryFn: publicApi.catalog,
    staleTime: 5 * 60_000,
  })

  const plans = catalog.data?.plans ?? []
  const tiers = Array.from(
    new Map(
      plans.map((plan) => [
        plan.cpuTier?.slug ?? "default",
        {
          slug: plan.cpuTier?.slug ?? "default",
          name: plan.cpuTier?.name ?? t("pricing.cpuTier"),
        },
      ])
    ).values()
  )

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {t("pricing.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("pricing.description")}
        </p>
      </div>

      {catalog.isLoading ? (
        <LoadingState />
      ) : catalog.isError ? (
        <ErrorState onRetry={() => void catalog.refetch()} />
      ) : (
        <Tabs defaultValue={tiers[0]?.slug} className="mt-8">
          <TabsList>
            {tiers.map((tier) => (
              <TabsTrigger key={tier.slug} value={tier.slug}>
                {tier.name}
              </TabsTrigger>
            ))}
          </TabsList>
          {tiers.map((tier) => (
            <TabsContent
              key={tier.slug}
              value={tier.slug}
              keepMounted
              className="mt-4"
            >
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {plans
                  .filter(
                    (plan) => (plan.cpuTier?.slug ?? "default") === tier.slug
                  )
                  .map((plan) => (
                    <Card key={plan.id} className="flex flex-col">
                      <CardHeader>
                        <CardTitle className="flex items-center justify-between gap-2">
                          <span>{plan.name}</span>
                          {plan.isRecommended && (
                            <Badge>{t("pricing.recommended")}</Badge>
                          )}
                          {plan.comingSoon && (
                            <Badge variant="outline">
                              {t("common.comingSoon")}
                            </Badge>
                          )}
                        </CardTitle>
                        <CardDescription>{plan.description}</CardDescription>
                      </CardHeader>
                      <CardContent className="flex flex-1 flex-col gap-4">
                        <div className="flex items-baseline gap-1">
                          <span className="font-heading text-3xl font-semibold">
                            {formatMoney(plan.priceMonthly)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {t("common.perMonth")}
                          </span>
                        </div>
                        <dl className="grid grid-cols-2 gap-2 text-sm">
                          <Spec
                            label={t("common.memory")}
                            value={formatMemory(plan.memoryMb)}
                          />
                          <Spec
                            label={t("common.disk")}
                            value={formatMemory(plan.diskMb)}
                          />
                          <Spec
                            label={t("common.cpu")}
                            value={formatCpu(plan.cpuPercent)}
                          />
                          <Spec
                            label={t("common.bandwidth")}
                            value={`${plan.bandwidthMbps} Mbps`}
                          />
                        </dl>
                        {plan.recommendedPlayers && (
                          <p className="text-xs text-muted-foreground">
                            {plan.recommendedPlayers}
                          </p>
                        )}
                        {session ? (
                          <Button
                            className="mt-auto"
                            variant={plan.isRecommended ? "default" : "outline"}
                            disabled={plan.comingSoon}
                            render={
                              <Link
                                to="/servers/new"
                                search={{ plan: plan.slug }}
                              />
                            }
                          >
                            {t("pricing.start")}
                          </Button>
                        ) : (
                          <Button
                            className="mt-auto"
                            variant={plan.isRecommended ? "default" : "outline"}
                            disabled={plan.comingSoon}
                            render={<Link to="/register" />}
                          >
                            {t("pricing.start")}
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  ))}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      )}

      <p className="mt-8 text-xs text-muted-foreground">{t("pricing.note")}</p>
    </div>
  )
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-md border p-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  )
}
