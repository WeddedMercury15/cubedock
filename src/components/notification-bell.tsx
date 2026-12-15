import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useRouter } from "@tanstack/react-router"
import { BellIcon, ChevronRightIcon } from "lucide-react"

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
import { accountApi } from "@/lib/api/account"
import type { Notification } from "@/lib/api/types"
import {
  formatRelativeTime,
  notificationMessage,
  notificationTarget,
  notificationTitle,
  severityClass,
} from "@/lib/notifications"

const NOTIFICATIONS_QUERY_KEY = ["account", "notifications"] as const
const UNREAD_NOTIFICATIONS_QUERY_KEY = [
  "account",
  "notifications",
  "unread",
] as const

export function NotificationBell() {
  const { t, language } = useI18n()
  const queryClient = useQueryClient()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)

  const summary = useQuery({
    queryKey: ["account", "notifications", "summary"],
    queryFn: accountApi.notificationsSummary,
    retry: false,
    refetchInterval: 60_000,
  })

  const unread = useQuery({
    queryKey: UNREAD_NOTIFICATIONS_QUERY_KEY,
    queryFn: () => accountApi.notifications({ unread: true, limit: 20 }),
    retry: false,
    enabled: open,
  })

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY })

  const markAll = useMutation({
    mutationFn: () => accountApi.markAllNotificationsRead(),
    onSuccess: () => void invalidate(),
  })

  const clear = useMutation({
    mutationFn: () => accountApi.clearNotifications(),
    onSuccess: () => {
      setClearOpen(false)
      void invalidate()
    },
  })

  const openItem = useMutation({
    mutationFn: async (item: Notification) => {
      if (!item.isRead) {
        await accountApi.markNotificationRead(item.id)
      }
      return notificationTarget(item)
    },
    onSuccess: (target) => {
      void invalidate()
      setOpen(false)
      if (target) {
        void router.history.push(target)
      }
    },
  })

  const count = summary.data?.unreadCount ?? summary.data?.unread ?? 0
  const rows = unread.data?.results ?? []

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
              aria-label={t("account.notifications.title")}
              title={t("account.notifications.title")}
            />
          }
        >
          <BellIcon />
          {count > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-1 -right-1 h-3.5 min-w-3.5 rounded-full px-[3px] text-[9px] leading-none ring-2 ring-background"
            >
              {count > 99 ? "99+" : count}
            </Badge>
          )}
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-[min(380px,calc(100vw-2rem))] gap-0 p-0"
        >
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <strong className="shrink-0 text-sm font-medium">
                {t("account.notifications.title")}
              </strong>
              {count > 0 && (
                <span className="truncate text-xs text-muted-foreground">
                  {t("account.notifications.unreadCount", { count })}
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <Button
                variant="ghost"
                size="xs"
                className="text-muted-foreground"
                disabled={markAll.isPending || count === 0}
                onClick={() => markAll.mutate()}
              >
                {t("account.notifications.markAll")}
              </Button>
              <Button
                variant="ghost"
                size="xs"
                className="text-muted-foreground hover:text-destructive"
                disabled={clear.isPending || rows.length === 0}
                onClick={() => {
                  setOpen(false)
                  setClearOpen(true)
                }}
              >
                {t("account.notifications.clear")}
              </Button>
            </div>
          </div>
          <div className="max-h-[min(420px,60vh)] overflow-y-auto border-t">
            {unread.isLoading ? (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            ) : rows.length === 0 ? (
              <p className="px-3.5 py-8 text-center text-xs text-muted-foreground">
                {t("account.notifications.empty")}
              </p>
            ) : (
              rows.map((item) => {
                const target = notificationTarget(item)
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!target || openItem.isPending}
                    onClick={() => openItem.mutate(item)}
                    className={cn(
                      "flex w-full items-start gap-2.5 border-b px-3.5 py-2.5 text-left transition-colors last:border-b-0",
                      target && "cursor-pointer hover:bg-muted/50"
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-1.5 size-2 shrink-0 rounded-full",
                        severityClass(item.severity)
                      )}
                    />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-baseline gap-2">
                        <strong className="min-w-0 flex-1 truncate text-sm font-medium">
                          {notificationTitle(t, item)}
                        </strong>
                        <time className="shrink-0 text-xs text-muted-foreground">
                          {formatRelativeTime(item.createdAt, language)}
                        </time>
                      </span>
                      <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {notificationMessage(t, item)}
                      </span>
                    </span>
                    {target && (
                      <ChevronRightIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground/70" />
                    )}
                  </button>
                )
              })
            )}
          </div>
          <div className="border-t p-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-center text-muted-foreground"
              render={<Link to="/account/notifications" />}
              onClick={() => setOpen(false)}
            >
              {t("account.notifications.viewAll")}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("account.notifications.clearTitle")}</DialogTitle>
            <DialogDescription>
              {t("account.notifications.clearDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClearOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={clear.isPending}
              onClick={() => clear.mutate()}
            >
              {clear.isPending && <Spinner />}
              {t("account.notificationPanel.clearAll")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
