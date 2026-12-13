import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowUpRightIcon,
  CheckCheckIcon,
  CheckIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n"
import { accountApi } from "@/lib/api/account"
import {
  formatRelativeTime,
  isReminder,
  notificationMessage,
  notificationTarget,
  notificationTitle,
  severityClass,
  severityLabel,
} from "@/lib/notifications"
import { cn } from "@/lib/utils"

type Tab = "tasks" | "alerts"

export function AccountNotificationsPage() {
  const { t, language } = useI18n()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<Tab>("tasks")
  const [clearOpen, setClearOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)

  const notifications = useQuery({
    queryKey: ["account", "notifications"],
    queryFn: () => accountApi.notifications({ limit: 100 }),
  })

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["account", "notifications"] })

  const onError = (cause: unknown) =>
    setError(cause instanceof Error ? cause.message : t("error.generic"))

  const markRead = useMutation({
    mutationFn: (id: string) => {
      setPendingId(id)
      return accountApi.markNotificationRead(id)
    },
    onSuccess: () => {
      setPendingId(null)
      setError(null)
      void invalidate()
    },
    onError: (cause) => {
      setPendingId(null)
      onError(cause)
    },
  })

  const markAll = useMutation({
    mutationFn: () => accountApi.markAllNotificationsRead(),
    onSuccess: () => {
      setError(null)
      void invalidate()
    },
    onError,
  })

  const clear = useMutation({
    mutationFn: () => accountApi.clearNotifications(),
    onSuccess: () => {
      setClearOpen(false)
      setError(null)
      void invalidate()
    },
    onError,
  })

  const remove = useMutation({
    mutationFn: (id: string) => accountApi.deleteNotification(id),
    onSuccess: () => {
      setError(null)
      void invalidate()
    },
    onError,
  })

  const rows = notifications.data?.results ?? []
  const taskRows = rows.filter((item) => !isReminder(item))
  const alertRows = rows.filter((item) => isReminder(item))
  const visible = tab === "tasks" ? taskRows : alertRows
  const unreadCount = rows.filter((item) => !item.isRead).length

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("account.notifications.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("account.notifications.description")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <Badge variant="secondary">
              {t("account.notificationPanel.unreadCount", {
                count: unreadCount,
              })}
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={notifications.isFetching}
            onClick={() => void notifications.refetch()}
          >
            {notifications.isFetching ? <Spinner /> : <RefreshCwIcon />}
            {t("common.refresh")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={markAll.isPending || unreadCount === 0}
            onClick={() => markAll.mutate()}
          >
            {markAll.isPending ? <Spinner /> : <CheckCheckIcon />}
            {t("account.notificationPanel.markAll")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={clear.isPending || rows.length === 0}
            onClick={() => setClearOpen(true)}
          >
            <Trash2Icon />
            {t("account.notificationPanel.clearAll")}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex items-center gap-1 border-b">
        {(
          [
            { key: "tasks", label: t("account.notificationPanel.tasks"), count: taskRows.length },
            { key: "alerts", label: t("account.notificationPanel.alerts"), count: alertRows.length },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm transition-colors",
              tab === item.key
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
            onClick={() => setTab(item.key)}
          >
            {item.label}
            <span className="ml-1.5 text-xs text-muted-foreground">
              {item.count}
            </span>
          </button>
        ))}
      </div>

      {notifications.isLoading ? (
        <LoadingState />
      ) : notifications.isError ? (
        <ErrorState
          message={
            notifications.error instanceof Error
              ? notifications.error.message
              : undefined
          }
          onRetry={() => void notifications.refetch()}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title={
            tab === "tasks"
              ? t("account.notificationPanel.emptyTasks")
              : t("account.notificationPanel.emptyAlerts")
          }
        />
      ) : (
        <div className="divide-y rounded-lg border">
          {visible.map((item) => {
            const unread = !item.isRead
            const target = notificationTarget(item)
            return (
              <div
                key={item.id}
                className={cn(
                  "flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between",
                  unread && "bg-muted/40"
                )}
              >
                <div className="flex min-w-0 gap-3">
                  <span
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      severityClass(item.severity)
                    )}
                  />
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">
                        {notificationTitle(t, item)}
                      </span>
                      {unread && (
                        <Badge variant="secondary">
                          {t("account.notifications.unread")}
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {severityLabel(t, item.severity)}
                      </span>
                    </div>
                    <p className="text-sm whitespace-pre-line text-muted-foreground">
                      {notificationMessage(t, item)}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {(item.serverName || item.serverShortId) && (
                        <span>{item.serverName ?? item.serverShortId}</span>
                      )}
                      <span>{formatRelativeTime(item.createdAt, language)}</span>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1 sm:pl-4">
                  {target && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("account.notificationPanel.open")}
                      onClick={() => {
                        window.location.href = target
                      }}
                    >
                      <ArrowUpRightIcon />
                    </Button>
                  )}
                  {unread && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("account.notifications.markRead")}
                      disabled={pendingId === item.id}
                      onClick={() => markRead.mutate(item.id)}
                    >
                      {pendingId === item.id ? <Spinner /> : <CheckIcon />}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("account.notifications.delete")}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(item.id)}
                  >
                    <Trash2Icon />
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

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
    </div>
  )
}
