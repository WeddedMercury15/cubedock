import { useQuery } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { ErrorState, LoadingState } from "@/components/page-state"
import { useI18n } from "@/i18n"
import { publicApi } from "@/lib/api/public"
import { formatDate } from "@/lib/format"

const aliases: Record<string, string> = {
  terms: "terms-of-service",
  privacy: "privacy-policy",
  refund: "refund-policy",
}

export function LegalPage() {
  const { t, language } = useI18n()
  const params = useParams({ strict: false }) as { slug?: string }
  const slug = aliases[params.slug ?? ""] ?? params.slug ?? ""
  const query = useQuery({
    queryKey: ["public", "legal", slug, language],
    queryFn: () =>
      publicApi.helpArticle(slug, language === "en-US" ? "en" : "zh-hans"),
    enabled: Boolean(slug),
    staleTime: 5 * 60_000,
  })

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {query.data?.title ?? t("legal.title")}
        </h1>
        {query.data?.updatedAt && (
          <p className="text-xs text-muted-foreground">
            {t("legal.updated")} · {formatDate(query.data.updatedAt)}
          </p>
        )}
      </div>

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <div className="mt-6">
          <ErrorState onRetry={() => void query.refetch()} />
        </div>
      ) : (
        <div className="markdown mt-6">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {query.data?.body ?? ""}
          </ReactMarkdown>
        </div>
      )}
    </div>
  )
}
