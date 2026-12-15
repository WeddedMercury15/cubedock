import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ChevronRightIcon, MegaphoneIcon } from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { cn } from "cn"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n"
import {
  announcementsApi,
  type ClientAnnouncement,
} from "@/lib/api/announcements"
import { formatDateTime } from "@/lib/format"
import { withHardBreaks } from "@/lib/markdown"
import { formatRelativeTime } from "@/lib/notifications"

const ANNOUNCEMENTS_QUERY_KEY = ["account", "announcements"] as const
const UNREAD_ANNOUNCEMENTS_QUERY_KEY = [
  "account",
  "announcements",
  "unread",
] as const

export function AnnouncementBell() {
  const { t, language } = useI18n()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [detail, setDetail] = useState<ClientAnnouncement | null>(null)

  const summary = useQuery({
    queryKey: ANNOUNCEMENTS_QUERY_KEY,
    queryFn: () => announcementsApi.list(),
    retry: false,
    refetchInterval: 120_000,
  })

  const unread = useQuery({
    queryKey: UNREAD_ANNOUNCEMENTS_QUERY_KEY,
    queryFn: () => announcementsApi.list(true),
    retry: false,
    enabled: open,
  })

  const markAll = useMutation({
    mutationFn: () => announcementsApi.markRead(),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_QUERY_KEY }),
  })

  const unreadCount = summary.data?.unreadCount ?? 0
  const rows = [...(unread.data?.results ?? [])].sort(
    (a, b) =>
      Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
      (b.priority ?? 0) - (a.priority ?? 0)
  )

  return (
    <>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (next) void unread.refetch()
        }}
      >
        <PopoverTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="relative"
              aria-label={t("announcements.title")}
              title={t("announcements.title")}
            />
          }
        >
          <MegaphoneIcon />
          {unreadCount > 0 && (
            <Badge className="absolute -top-1 -right-1 h-3.5 min-w-3.5 rounded-full px-[3px] text-[9px] leading-none ring-2 ring-background">
              {unreadCount > 99 ? "99+" : unreadCount}
            </Badge>
          )}
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-[min(360px,calc(100vw-2rem))] gap-0 p-0"
        >
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <strong className="text-sm font-medium">
              {t("announcements.title")}
            </strong>
            <Button
              variant="ghost"
              size="xs"
              className="text-muted-foreground"
              disabled={markAll.isPending || unreadCount === 0}
              onClick={() => markAll.mutate()}
            >
              {t("announcements.markAllRead")}
            </Button>
          </div>
          <div className="max-h-[min(420px,60vh)] overflow-y-auto border-t">
            {unread.isLoading ? (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            ) : rows.length === 0 ? (
              <p className="px-3.5 py-8 text-center text-xs text-muted-foreground">
                {t("announcements.empty")}
              </p>
            ) : (
              rows.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="flex w-full cursor-pointer items-start gap-2.5 border-b px-3.5 py-2.5 text-left transition-colors last:border-b-0 hover:bg-muted/50"
                  onClick={() => {
                    setOpen(false)
                    setDetail(item)
                  }}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      item.pinned ? "bg-sky-500" : "bg-muted-foreground/50"
                    )}
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-baseline gap-2">
                      <strong className="min-w-0 flex-1 truncate text-sm font-medium">
                        {item.title}
                      </strong>
                      <time className="shrink-0 text-xs text-muted-foreground">
                        {formatRelativeTime(item.createdAt, language)}
                      </time>
                    </span>
                    {item.pinned && (
                      <span className="text-xs text-muted-foreground">
                        {t("announcements.pinned")}
                      </span>
                    )}
                  </span>
                  <ChevronRightIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground/70" />
                </button>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>
      <Dialog
        open={detail !== null}
        onOpenChange={(next) => {
          if (!next) setDetail(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {detail?.title || t("announcements.detail")}
            </DialogTitle>
            {detail?.createdAt && (
              <DialogDescription>
                {formatDateTime(detail.createdAt)}
              </DialogDescription>
            )}
          </DialogHeader>
          {detail?.body && (
            <div className="markdown max-h-[60vh] overflow-y-auto">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {withHardBreaks(detail.body)}
              </ReactMarkdown>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDetail(null)}
            >
              {t("common.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
