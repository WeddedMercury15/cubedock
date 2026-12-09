import { useQuery } from "@tanstack/react-query"
import { Link, useParams } from "@tanstack/react-router"
import { ArrowLeftIcon } from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { ErrorState, LoadingState } from "@/components/page-state"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n"
import { publicApi } from "@/lib/api/public"

export function HelpArticlePage() {
  const { t, language } = useI18n()
  const params = useParams({ strict: false }) as { slug?: string }
  const slug = params.slug ?? ""
  const query = useQuery({
    queryKey: ["public", "help", "article", slug, language],
    queryFn: () =>
      publicApi.helpArticle(slug, language === "en-US" ? "en" : "zh-hans"),
    enabled: Boolean(slug),
    staleTime: 5 * 60_000,
  })

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12">
      <Button variant="ghost" size="sm" render={<Link to="/help" />}>
        <ArrowLeftIcon data-icon="inline-start" />
        {t("help.backToList")}
      </Button>
      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <div className="mt-6">
          <ErrorState onRetry={() => void query.refetch()} />
        </div>
      ) : (
        <article className="mt-6 flex flex-col gap-4">
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            {query.data?.title}
          </h1>
          <div className="markdown">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {query.data?.body ?? ""}
            </ReactMarkdown>
          </div>
        </article>
      )}
    </div>
  )
}
