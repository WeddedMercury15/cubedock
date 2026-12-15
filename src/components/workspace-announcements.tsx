import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MegaphoneIcon,
  XIcon,
} from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { cn } from "cn"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n"
import {
  announcementsApi,
  type AnnouncementListResponse,
} from "@/lib/api/announcements"

const AUTOPLAY_MS = 5000
const UNREAD_QUERY_KEY = ["account", "announcements", "unread"] as const
const ANNOUNCEMENTS_QUERY_KEY = ["account", "announcements"] as const

/** Turn single line breaks into Markdown hard breaks, like the legacy `breaks: true`. */
function withHardBreaks(source: string) {
  let inFence = false
  return source
    .split("\n")
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        inFence = !inFence
        return line
      }
      if (
        inFence ||
        !line.trim() ||
        line.endsWith("  ") ||
        line.endsWith("\\")
      ) {
        return line
      }
      return `${line}  `
    })
    .join("\n")
}

export function WorkspaceAnnouncements() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  const query = useQuery({
    queryKey: UNREAD_QUERY_KEY,
    queryFn: () => announcementsApi.list(true),
    retry: false,
    refetchInterval: 120_000,
  })

  const items = query.data?.results ?? []
  const count = items.length
  const current = count > 0 ? Math.min(index, count - 1) : 0
  const active = items[current]

  useEffect(() => {
    if (count <= 1 || paused) return
    const timer = window.setTimeout(() => {
      setIndex((current + 1) % count)
    }, AUTOPLAY_MS)
    return () => window.clearTimeout(timer)
  }, [count, current, paused])

  const dismissOne = useMutation({
    mutationFn: (id: string) => announcementsApi.markRead(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: UNREAD_QUERY_KEY })
      const previous = queryClient.getQueryData<AnnouncementListResponse>(
        UNREAD_QUERY_KEY
      )
      queryClient.setQueryData<AnnouncementListResponse>(
        UNREAD_QUERY_KEY,
        (old) => {
          if (!old) return old
          return {
            ...old,
            results: old.results.filter((item) => item.id !== id),
            unreadCount:
              old.unreadCount !== undefined
                ? Math.max(0, old.unreadCount - 1)
                : old.unreadCount,
          }
        }
      )
      return { previous }
    },
    onError: (_error, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(UNREAD_QUERY_KEY, context.previous)
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ANNOUNCEMENTS_QUERY_KEY,
      })
    },
  })

  const dismissAll = useMutation({
    mutationFn: () => announcementsApi.markRead(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: UNREAD_QUERY_KEY })
      const previous = queryClient.getQueryData<AnnouncementListResponse>(
        UNREAD_QUERY_KEY
      )
      queryClient.setQueryData<AnnouncementListResponse>(
        UNREAD_QUERY_KEY,
        (old) => (old ? { ...old, results: [], unreadCount: 0 } : old)
      )
      return { previous }
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(UNREAD_QUERY_KEY, context.previous)
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ANNOUNCEMENTS_QUERY_KEY,
      })
    },
  })

  if (!active) {
    return null
  }

  return (
    <section
      aria-label={t("servers.announcementsTitle")}
      className="flex min-w-0 flex-col gap-2"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="relative">
        <article
          key={active.id}
          className="flex min-w-0 animate-in items-start gap-3 rounded-xl border border-primary/20 bg-primary/[0.04] p-3 pr-11 shadow-xs duration-200 fade-in motion-reduce:animate-none"
        >
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <MegaphoneIcon className="size-4.5" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <strong className="text-sm leading-snug font-semibold break-words">
                {active.title}
              </strong>
              {active.pinned ? (
                <Badge>{t("servers.announcementPinned")}</Badge>
              ) : (
                <Badge className="border-primary/15 bg-primary/10 text-primary">
                  {t("servers.announcementNew")}
                </Badge>
              )}
            </div>
            {active.body && (
              <div className="markdown min-w-0 gap-1 text-[13px] leading-6 text-muted-foreground">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {withHardBreaks(active.body)}
                </ReactMarkdown>
              </div>
            )}
          </div>
        </article>
        <Button
          variant="ghost"
          size="icon-xs"
          className="absolute top-2 right-2 text-muted-foreground"
          aria-label={t("servers.announcementDismiss")}
          title={t("servers.announcementDismiss")}
          disabled={dismissOne.isPending}
          onClick={() => dismissOne.mutate(active.id)}
        >
          <XIcon />
        </Button>
        {count > 1 && (
          <div className="flex items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-1.5">
              {items.map((item, dotIndex) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={t("servers.announcementGoTo", {
                    index: dotIndex + 1,
                  })}
                  aria-current={dotIndex === current ? "true" : undefined}
                  onClick={() => setIndex(dotIndex)}
                  className={cn(
                    "h-1.5 cursor-pointer rounded-full transition-all duration-200",
                    dotIndex === current
                      ? "w-4 bg-primary"
                      : "w-1.5 bg-primary/20 hover:bg-primary/40"
                  )}
                />
              ))}
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-xs"
                className="text-muted-foreground"
                aria-label={t("servers.announcementPrev")}
                title={t("servers.announcementPrev")}
                onClick={() => setIndex((current - 1 + count) % count)}
              >
                <ChevronLeftIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                className="text-muted-foreground"
                aria-label={t("servers.announcementNext")}
                title={t("servers.announcementNext")}
                onClick={() => setIndex((current + 1) % count)}
              >
                <ChevronRightIcon />
              </Button>
              <Button
                variant="ghost"
                size="xs"
                className="text-muted-foreground"
                disabled={dismissAll.isPending}
                onClick={() => dismissAll.mutate()}
              >
                {t("servers.announcementsDismissAll")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
