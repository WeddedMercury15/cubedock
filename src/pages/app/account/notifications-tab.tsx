import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  CheckCheckIcon,
  CheckIcon,
  MailIcon,
  PlusIcon,
  RefreshCwIcon,
  SendIcon,
  Trash2Icon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { useI18n } from "@/i18n"
import type { MessageKey } from "@/i18n"
import { accountApi, type NotificationChannel } from "@/lib/api/account"
import type { Notification, User } from "@/lib/api/types"
import {
  formatRelativeTime,
  notificationMessage,
  notificationTarget,
  notificationTitle,
  severityClass,
  severityLabel,
} from "@/lib/notifications"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 20

const CHANNEL_TYPES: Array<{ value: string; key: MessageKey }> = [
  { value: "qq_onebot", key: "account.channelTypeQqOnebot" },
  { value: "wecom", key: "account.channelTypeWecom" },
  { value: "dingtalk", key: "account.channelTypeDingtalk" },
  { value: "feishu", key: "account.channelTypeFeishu" },
  { value: "generic", key: "account.channelTypeGeneric" },
]

export function AccountNotificationsTab({ user }: { user: User }) {
  const { t, language } = useI18n()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<"messages" | "advanced">("messages")
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  const [q, setQ] = useState("")
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [severity, setSeverity] = useState("all")
  const [page, setPage] = useState(0)
  const [clearOpen, setClearOpen] = useState(false)
  const [pendingId, setPendingId] = useState("")

  const notifications = useQuery({
    queryKey: ["account", "notifications", q, unreadOnly, severity, page],
    queryFn: () =>
      accountApi.notifications({
        q: q.trim() || undefined,
        unread: unreadOnly || undefined,
        severity: severity === "all" ? undefined : severity,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      }),
  })
  const summary = useQuery({
    queryKey: ["account", "notifications-summary"],
    queryFn: accountApi.notificationsSummary,
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ["account", "notifications"],
    })
    void queryClient.invalidateQueries({
      queryKey: ["account", "notifications-summary"],
    })
    void queryClient.invalidateQueries({
      queryKey: ["account", "notifications", "count"],
    })
  }

  const onError = (cause: unknown) =>
    setError(
      cause instanceof Error
        ? cause.message
        : t("account.notificationUpdateFailed")
    )

  const markRead = useMutation({
    mutationFn: (id: string) => {
      setPendingId(id)
      return accountApi.updateNotification(id, { isRead: true })
    },
    onSuccess: () => {
      setPendingId("")
      setError("")
      invalidate()
    },
    onError: (cause) => {
      setPendingId("")
      onError(cause)
    },
  })
  const markUnread = useMutation({
    mutationFn: (id: string) =>
      accountApi.updateNotification(id, { isRead: false }),
    onSuccess: () => {
      setError("")
      invalidate()
    },
    onError,
  })
  const markAll = useMutation({
    mutationFn: accountApi.markAllNotificationsRead,
    onSuccess: () => {
      setError("")
      invalidate()
    },
    onError,
  })
  const remove = useMutation({
    mutationFn: accountApi.deleteNotification,
    onSuccess: () => {
      setError("")
      invalidate()
    },
    onError,
  })
  const clear = useMutation({
    mutationFn: accountApi.clearNotifications,
    onSuccess: () => {
      setClearOpen(false)
      setError("")
      invalidate()
    },
    onError,
  })

  const rows = notifications.data?.results ?? []
  const total = notifications.data?.count ?? rows.length
  const unreadCount = summary.data?.unreadCount ?? summary.data?.unread ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const smsEnabled = user.smsNotificationsEnabled !== false
  const updateSms = useMutation({
    mutationFn: (enabled: boolean) =>
      accountApi.update({ smsNotificationsEnabled: enabled }),
    onSuccess: (_data, enabled) => {
      setError("")
      setMessage(
        enabled ? t("account.smsPrefSaved") : t("account.smsPrefSaved")
      )
      void queryClient.invalidateQueries({ queryKey: ["account"] })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : t("account.smsPrefSaveFailed")
      ),
  })

  const channels = useQuery({
    queryKey: ["account", "notification-channels"],
    queryFn: accountApi.notificationChannels,
    retry: false,
  })
  const [channelOpen, setChannelOpen] = useState(false)
  const [editing, setEditing] = useState<NotificationChannel | null>(null)
  const [channelForm, setChannelForm] = useState({
    name: "",
    type: "wecom",
    endpoint: "",
    secret: "",
    onebotTargetType: "group",
    onebotTargetId: "",
  })

  const saveChannel = useMutation({
    mutationFn: () => {
      const payload = {
        name: channelForm.name.trim(),
        type: channelForm.type,
        endpoint: channelForm.endpoint.trim(),
        secret: channelForm.secret.trim() || undefined,
        onebotTargetType:
          channelForm.type === "qq_onebot"
            ? channelForm.onebotTargetType
            : undefined,
        onebotTargetId:
          channelForm.type === "qq_onebot"
            ? channelForm.onebotTargetId.trim()
            : undefined,
      }
      return editing
        ? accountApi.updateNotificationChannel(editing.id, payload)
        : accountApi.createNotificationChannel(payload)
    },
    onSuccess: () => {
      setChannelOpen(false)
      setEditing(null)
      setError("")
      setMessage(t("account.channelCreated"))
      void queryClient.invalidateQueries({
        queryKey: ["account", "notification-channels"],
      })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error
          ? cause.message
          : t("account.channelCreateFailed")
      ),
  })

  const toggleChannel = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      accountApi.updateNotificationChannel(id, { enabled }),
    onSuccess: () => {
      setError("")
      void queryClient.invalidateQueries({
        queryKey: ["account", "notification-channels"],
      })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error
          ? cause.message
          : t("account.channelUpdateFailed")
      ),
  })

  const testChannel = useMutation({
    mutationFn: (id: string) => accountApi.testNotificationChannel(id),
    onSuccess: () => {
      setError("")
      setMessage(t("account.channelTestOk"))
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : t("account.channelTestFailed")
      ),
  })

  const [deleting, setDeleting] = useState<NotificationChannel | null>(null)
  const deleteChannel = useMutation({
    mutationFn: (id: string) => accountApi.deleteNotificationChannel(id),
    onSuccess: () => {
      setDeleting(null)
      setError("")
      setMessage(t("account.channelDeleted"))
      void queryClient.invalidateQueries({
        queryKey: ["account", "notification-channels"],
      })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error
          ? cause.message
          : t("account.channelDeleteFailed")
      ),
  })

  return (
    <div className="flex flex-col gap-4">
      {(error || message) && (
        <Alert variant={error ? "destructive" : "default"}>
          <AlertDescription>{error || message}</AlertDescription>
        </Alert>
      )}

      <div className="flex items-center gap-1 border-b">
        {(
          [
            { key: "messages", label: t("account.notificationsTab") },
            { key: "advanced", label: t("account.advancedTab") },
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
          </button>
        ))}
      </div>

      {tab === "messages" ? (
        <>
          <div className="flex flex-wrap items-end gap-2">
            <Input
              className="max-w-64"
              value={q}
              placeholder={t("account.searchNotifications")}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(0)
              }}
            />
            <select
              className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none dark:bg-input/30"
              value={severity}
              onChange={(event) => {
                setSeverity(event.target.value)
                setPage(0)
              }}
            >
              <option value="all">{t("account.placeholderSeverity")}</option>
              <option value="info">{t("account.severityInfo")}</option>
              <option value="success">{t("account.severitySuccess")}</option>
              <option value="warning">{t("account.severityWarning")}</option>
              <option value="error">{t("account.severityError")}</option>
            </select>
            <label className="flex items-center gap-2 text-sm">
              <Switch
                size="sm"
                checked={unreadOnly}
                onCheckedChange={(checked) => {
                  setUnreadOnly(Boolean(checked))
                  setPage(0)
                }}
              />
              {t("account.filterUnreadOnly")}
            </label>
            <span className="text-xs text-muted-foreground">
              {t("account.countUnread", { count: unreadCount })}
            </span>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={notifications.isFetching}
                onClick={() => void notifications.refetch()}
              >
                {notifications.isFetching ? <Spinner /> : <RefreshCwIcon />}
                {t("common.refresh")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={markAll.isPending || unreadCount === 0}
                onClick={() => markAll.mutate()}
              >
                {markAll.isPending ? <Spinner /> : <CheckCheckIcon />}
                {t("account.notificationPanel.markAll")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={clear.isPending || rows.length === 0}
                onClick={() => setClearOpen(true)}
              >
                <Trash2Icon />
                {t("account.notificationPanel.clearAll")}
              </Button>
            </div>
          </div>

          {notifications.isLoading ? (
            <Spinner />
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {q || unreadOnly || severity !== "all"
                ? t("account.emptyNotificationsFiltered")
                : t("account.emptyNotifications")}
            </p>
          ) : (
            <div className="divide-y rounded-lg border">
              {rows.map((item: Notification) => {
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
                              {t("account.unread")}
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
                          <span>
                            {formatRelativeTime(item.createdAt, language)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 sm:pl-4">
                      {target && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("account.btnOpenServer")}
                          onClick={() => {
                            window.location.href = target
                          }}
                        >
                          <SendIcon />
                        </Button>
                      )}
                      {unread ? (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("account.btnMarkRead")}
                          disabled={pendingId === item.id}
                          onClick={() => markRead.mutate(item.id)}
                        >
                          {pendingId === item.id ? <Spinner /> : <CheckIcon />}
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("account.btnMarkUnread")}
                          onClick={() => markUnread.mutate(item.id)}
                        >
                          <MailIcon />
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

          {pages > 1 && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {t("account.pageSummary", {
                  first: page * PAGE_SIZE + 1,
                  last: Math.min((page + 1) * PAGE_SIZE, total),
                  total,
                })}
              </span>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page === 0}
                  onClick={() => setPage((value) => Math.max(0, value - 1))}
                >
                  ‹
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= pages - 1}
                  onClick={() =>
                    setPage((value) => Math.min(pages - 1, value + 1))
                  }
                >
                  ›
                </Button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("account.smsPrefTitle")}</CardTitle>
              <CardDescription>{t("account.smsPrefHint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-3">
              {!user.phone ? (
                <p className="text-sm text-muted-foreground">
                  {t("account.smsPrefNoPhone")}
                </p>
              ) : (
                <span className="text-sm">{user.phone}</span>
              )}
              <Switch
                checked={smsEnabled}
                disabled={!user.phone || updateSms.isPending}
                onCheckedChange={(checked) =>
                  updateSms.mutate(Boolean(checked))
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("account.channelTitle")}</CardTitle>
              <CardDescription>{t("account.channelHint")}</CardDescription>
              <Button
                size="sm"
                className="mt-2 w-fit"
                onClick={() => {
                  setEditing(null)
                  setChannelForm({
                    name: "",
                    type: "wecom",
                    endpoint: "",
                    secret: "",
                    onebotTargetType: "group",
                    onebotTargetId: "",
                  })
                  setChannelOpen(true)
                }}
              >
                <PlusIcon />
                {t("account.channelAdd")}
              </Button>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {channels.isLoading ? (
                <Spinner />
              ) : (channels.data?.results ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("account.channelEmpty")}
                </p>
              ) : (
                (channels.data?.results ?? []).map((channel) => (
                  <div
                    key={channel.id}
                    className="flex flex-wrap items-center gap-3 rounded-lg border p-3"
                  >
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center gap-2 text-sm font-medium">
                        {channel.name || channel.id}
                        {channel.enabled === false && (
                          <Badge variant="outline">
                            {t("account.channelDisabled")}
                          </Badge>
                        )}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {channel.type} · {channel.endpoint}
                      </span>
                    </div>
                    <Switch
                      size="sm"
                      checked={channel.enabled !== false}
                      disabled={toggleChannel.isPending}
                      onCheckedChange={(checked) =>
                        toggleChannel.mutate({
                          id: channel.id,
                          enabled: Boolean(checked),
                        })
                      }
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={testChannel.isPending}
                      onClick={() => testChannel.mutate(channel.id)}
                    >
                      {testChannel.isPending ? <Spinner /> : <SendIcon />}
                      {t("account.channelTest")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleting(channel)}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <Dialog open={channelOpen} onOpenChange={setChannelOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? t("account.channelUpdated") : t("account.channelAdd")}
            </DialogTitle>
            <DialogDescription>{t("account.channelHint")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-sm">
              {t("account.channelName")}
              <Input
                value={channelForm.name}
                placeholder={t("account.channelNamePlaceholder")}
                onChange={(event) =>
                  setChannelForm((value) => ({
                    ...value,
                    name: event.target.value,
                  }))
                }
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              {t("account.channelType")}
              <select
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none dark:bg-input/30"
                value={channelForm.type}
                onChange={(event) =>
                  setChannelForm((value) => ({
                    ...value,
                    type: event.target.value,
                  }))
                }
              >
                {CHANNEL_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {t(type.key)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              {t("account.channelEndpoint")}
              <Input
                value={channelForm.endpoint}
                placeholder={t("account.channelEndpointPlaceholder")}
                onChange={(event) =>
                  setChannelForm((value) => ({
                    ...value,
                    endpoint: event.target.value,
                  }))
                }
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              {t("account.channelSecret")} ·{" "}
              {t("account.channelSecretOptional")}
              <Input
                value={channelForm.secret}
                onChange={(event) =>
                  setChannelForm((value) => ({
                    ...value,
                    secret: event.target.value,
                  }))
                }
              />
            </label>
            {channelForm.type === "qq_onebot" && (
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  {t("account.channelOnebotTargetType")}
                  <select
                    className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none dark:bg-input/30"
                    value={channelForm.onebotTargetType}
                    onChange={(event) =>
                      setChannelForm((value) => ({
                        ...value,
                        onebotTargetType: event.target.value,
                      }))
                    }
                  >
                    <option value="group">
                      {t("account.channelOnebotGroup")}
                    </option>
                    <option value="private">
                      {t("account.channelOnebotPrivate")}
                    </option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  {t("account.channelOnebotTargetId")}
                  <Input
                    value={channelForm.onebotTargetId}
                    placeholder={t("account.channelOnebotTargetIdPlaceholder")}
                    onChange={(event) =>
                      setChannelForm((value) => ({
                        ...value,
                        onebotTargetId: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setChannelOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                disabled={
                  saveChannel.isPending ||
                  !channelForm.name.trim() ||
                  !/^https?:\/\//i.test(channelForm.endpoint.trim())
                }
                onClick={() => saveChannel.mutate()}
              >
                {saveChannel.isPending && <Spinner />}
                {t("common.save")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("account.clearNotificationsTitle")}</DialogTitle>
            <DialogDescription>
              {t("account.clearNotificationsWarning")}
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

      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("account.channelDeleteTitle")}</DialogTitle>
            <DialogDescription>
              {t("account.channelDeleteConfirm", {
                name: deleting?.name ?? "",
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={deleteChannel.isPending}
              onClick={() => deleting && deleteChannel.mutate(deleting.id)}
            >
              {deleteChannel.isPending && <Spinner />}
              {t("common.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
