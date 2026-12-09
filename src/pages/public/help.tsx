import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { SearchIcon } from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { useI18n } from "@/i18n"
import type { MessageKey } from "@/i18n/messages"
import { publicApi } from "@/lib/api/public"
import { formatDate } from "@/lib/format"

const categoryOrder = [
  "getting_started",
  "server",
  "billing",
  "faq",
  "legal",
] as const

export function HelpPage() {
  const { t, language } = useI18n()
  const [search, setSearch] = useState("")
  const query = useQuery({
    queryKey: ["public", "help", language],
    queryFn: () => publicApi.helpArticles(language === "en-US" ? "en" : "zh-hans"),
    staleTime: 5 * 60_000,
  })

  const keyword = search.trim().toLowerCase()
  const articles =
    query.data?.filter(
      (article) => !keyword || article.title.toLowerCase().includes(keyword)
    ) ?? []

  const categories = Array.from(
    new Set([...categoryOrder, ...articles.map((article) => article.category)])
  ).filter((category) =>
    articles.some((article) => article.category === category)
  )

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {t("help.title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("help.description")}</p>
      </div>

      <div className="relative mt-6 max-w-sm">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("help.searchPlaceholder")}
          className="pl-8"
        />
      </div>

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : articles.length === 0 ? (
        <div className="mt-8">
          <EmptyState title={t("help.empty")} />
        </div>
      ) : (
        <div className="mt-8 flex flex-col gap-8">
          {categories.map((category) => {
            const items = articles.filter(
              (article) => article.category === category
            )
            if (items.length === 0) {
              return null
            }

            return (
              <section key={category} className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <h2 className="font-heading text-lg font-semibold">
                    {t(`help.category.${category}` as MessageKey)}
                  </h2>
                  <Badge variant="secondary">{items.length}</Badge>
                </div>
                <div className="divide-y rounded-lg border">
                  {items.map((article) => (
                    <Link
                      key={article.id}
                      to="/help/$slug"
                      params={{ slug: article.slug }}
                      className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-muted"
                    >
                      <span className="text-sm font-medium">{article.title}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatDate(article.updatedAt)}
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
