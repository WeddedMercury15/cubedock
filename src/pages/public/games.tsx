import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { SearchIcon } from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useI18n } from "@/i18n"
import { assetUrl } from "@/lib/api/client"
import { publicApi } from "@/lib/api/public"

export function GamesPage() {
  const { t } = useI18n()
  const [search, setSearch] = useState("")
  const catalog = useQuery({
    queryKey: ["public", "catalog"],
    queryFn: publicApi.catalog,
    staleTime: 5 * 60_000,
  })

  const keyword = search.trim().toLowerCase()
  const games =
    catalog.data?.games.filter(
      (game) =>
        !keyword ||
        game.name.toLowerCase().includes(keyword) ||
        game.description.toLowerCase().includes(keyword)
    ) ?? []

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {t("games.title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("games.description")}</p>
      </div>

      <div className="relative mt-6 max-w-sm">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("games.searchPlaceholder")}
          className="pl-8"
        />
      </div>

      {catalog.isLoading ? (
        <LoadingState />
      ) : catalog.isError ? (
        <ErrorState onRetry={() => void catalog.refetch()} />
      ) : games.length === 0 ? (
        <div className="mt-8">
          <EmptyState title={t("games.empty")} />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((game) => (
            <Card key={game.id} className="overflow-hidden pt-0">
              <img
                src={assetUrl(game.iconUrl)}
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
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {game.recommendedPlayers && (
                    <Badge variant="outline">
                      {t("games.recommendedPlayers", {
                        players: game.recommendedPlayers,
                      })}
                    </Badge>
                  )}
                  {game.useCases?.slice(0, 2).map((useCase) => (
                    <Badge key={useCase} variant="ghost">
                      {useCase}
                    </Badge>
                  ))}
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
