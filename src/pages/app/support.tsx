import { useEffect, useMemo, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate, useSearch } from "@tanstack/react-router"
import {
  ArrowLeftIcon,
  BookOpenIcon,
  ChevronRightIcon,
  ImageIcon,
  LifeBuoyIcon,
  PlusIcon,
  SendIcon,
  XIcon,
} from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n, type MessageKey } from "@/i18n"
import { publicApi } from "@/lib/api/public"
import { serversApi } from "@/lib/api/servers"
import { supportApi, type Ticket } from "@/lib/api/support"
import { formatDate, formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

const CATEGORY_ORDER = [
  "getting_started",
  "server",
  "billing",
  "faq",
  "legal",
] as const

const TICKET_CATEGORIES = ["technical", "billing", "account", "other"] as const

const ACTIVE_STATUSES = new Set(["open", "replied"])
const HISTORY_STATUSES = new Set(["resolved", "closed"])

const STATUS_CLASS: Record<string, string> = {
  open: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  replied: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  resolved: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  closed: "bg-muted text-muted-foreground",
}

export function SupportPage() {
  const { t, language } = useI18n()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const search = useSearch({ strict: false }) as { tab?: string }
  const [tab, setTab] = useState("help")
  const activeTab = search.tab === "tickets" ? "tickets" : tab
  const [articleSlug, setArticleSlug] = useState("")
  const [selectedTicket, setSelectedTicket] = useState<string>("")
  const [composeOpen, setComposeOpen] = useState(false)
  const [success, setSuccess] = useState("")

  const articles = useQuery({
    queryKey: ["public", "help", "list", language],
    queryFn: () =>
      publicApi.helpArticles(language === "en-US" ? "en" : "zh-hans"),
    staleTime: 5 * 60_000,
  })

  const article = useQuery({
    queryKey: ["public", "help", "article", articleSlug, language],
    queryFn: () =>
      publicApi.helpArticle(
        articleSlug,
        language === "en-US" ? "en" : "zh-hans"
      ),
    enabled: Boolean(articleSlug),
  })

  const tickets = useQuery({
    queryKey: ["support", "tickets"],
    queryFn: () => supportApi.list({ limit: 100 }),
    enabled: activeTab === "tickets",
  })

  const groups = useMemo(() => {
    const rows = articles.data ?? []
    const map = new Map<string, typeof rows>()
    for (const entry of rows) {
      const list = map.get(entry.category) ?? []
      list.push(entry)
      map.set(entry.category, list)
    }
    return CATEGORY_ORDER.filter((category) => map.has(category)).map(
      (category) => ({
        category,
        articles: (map.get(category) ?? []).sort(
          (a, b) => a.sortOrder - b.sortOrder
        ),
      })
    )
  }, [articles.data])

  const active = (tickets.data?.results ?? [])
    .filter((ticket) => ACTIVE_STATUSES.has(ticket.status ?? "open"))
    .sort((a, b) => timeValue(b) - timeValue(a))
  const history = (tickets.data?.results ?? [])
    .filter((ticket) => HISTORY_STATUSES.has(ticket.status ?? ""))
    .sort((a, b) => timeValue(b) - timeValue(a))
  const unread = active.filter((ticket) => ticket.hasUnreadReply).length

  function statusLabel(status?: string) {
    return t(`support.ticketStatus.${status || "open"}` as MessageKey, {
      defaultValue: status || "",
    })
  }

  function categoryLabel(category?: string) {
    return t(`support.ticketCategory.${category || "other"}` as MessageKey, {
      defaultValue: category || "",
    })
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold tracking-tight">
          {t("support.title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("support.subtitle")}</p>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          setTab(value ?? "help")
          void navigate({
            to: "/support",
            search: value === "tickets" ? { tab: "tickets" } : {},
            replace: true,
          })
        }}
      >
        <TabsList>
          <TabsTrigger value="help">{t("support.helpTab")}</TabsTrigger>
          <TabsTrigger value="tickets">{t("support.ticketsTab")}</TabsTrigger>
        </TabsList>

        <TabsContent value="help" className="mt-4">
          {articleSlug ? (
            <div className="flex flex-col gap-4">
              <Button
                variant="ghost"
                size="sm"
                className="w-fit"
                onClick={() => setArticleSlug("")}
              >
                <ArrowLeftIcon />
                {t("support.backToList")}
              </Button>
              {article.isLoading ? (
                <LoadingState />
              ) : article.isError ? (
                <ErrorState onRetry={() => void article.refetch()} />
              ) : (
                <article className="flex flex-col gap-4 rounded-xl border p-5">
                  <div className="flex flex-col gap-1">
                    <h2 className="font-heading text-xl font-semibold">
                      {article.data?.title}
                    </h2>
                    {article.data?.updatedAt && (
                      <p className="text-xs text-muted-foreground">
                        {t("support.updatedAt", {
                          date: formatDate(article.data.updatedAt),
                        })}
                      </p>
                    )}
                  </div>
                  <div className="markdown">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {article.data?.body ?? ""}
                    </ReactMarkdown>
                  </div>
                </article>
              )}
            </div>
          ) : articles.isLoading ? (
            <LoadingState />
          ) : articles.isError ? (
            <ErrorState onRetry={() => void articles.refetch()} />
          ) : groups.length === 0 ? (
            <EmptyState title={t("support.noArticles")} />
          ) : (
            <div className="flex flex-col gap-5">
              {groups.map((group) => (
                <section key={group.category} className="flex flex-col gap-2">
                  <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {t(`support.helpCategory.${group.category}` as MessageKey, {
                      defaultValue: group.category,
                    })}
                  </h2>
                  <div className="flex flex-col overflow-hidden rounded-lg border">
                    {group.articles.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        className="flex items-center gap-3 border-b p-3 text-left transition-colors last:border-b-0 hover:bg-muted/50"
                        onClick={() => setArticleSlug(entry.slug)}
                      >
                        <BookOpenIcon className="size-4 shrink-0 text-muted-foreground" />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-medium">
                            {entry.title}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {t("support.updatedAt", {
                              date: formatDate(entry.updatedAt),
                            })}
                          </span>
                        </span>
                        <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="tickets" className="mt-4">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">
                  {t("support.ticketsActive")}
                </span>
                <span className="text-xs text-muted-foreground">
                  {unread > 0
                    ? t("support.activeSummaryUnread", {
                        active: active.length,
                        unread,
                      })
                    : t("support.activeSummary", { active: active.length })}
                </span>
              </div>
              <Button size="sm" onClick={() => setComposeOpen(true)}>
                <PlusIcon />
                {t("support.newTicket")}
              </Button>
            </div>

            {success && (
              <Alert>
                <AlertDescription>{success}</AlertDescription>
              </Alert>
            )}

            {tickets.isLoading ? (
              <LoadingState />
            ) : tickets.isError ? (
              <ErrorState onRetry={() => void tickets.refetch()} />
            ) : (
              <div className="flex flex-col gap-5">
                <TicketGroup
                  tickets={active}
                  empty={t("support.noActiveTickets")}
                  statusLabel={statusLabel}
                  categoryLabel={categoryLabel}
                  onOpen={setSelectedTicket}
                />
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">
                    {t("support.ticketsHistory")}
                  </span>
                  <TicketGroup
                    tickets={history}
                    empty={t("support.noHistoryTickets")}
                    statusLabel={statusLabel}
                    categoryLabel={categoryLabel}
                    onOpen={setSelectedTicket}
                  />
                </div>
              </div>
            )}

            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <LifeBuoyIcon className="size-3.5" />
              {t("support.statusBeforeTicket")}
              <Link to="/status" className="underline-offset-4 hover:underline">
                {t("common.status")}
              </Link>
            </p>
          </div>
        </TabsContent>
      </Tabs>

      <ComposeTicketDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
        onCreated={(ticket) => {
          setComposeOpen(false)
          setSuccess(
            t("support.createSuccess", {
              number: ticket?.number ?? ticket?.id ?? "-",
            })
          )
          void queryClient.invalidateQueries({
            queryKey: ["support", "tickets"],
          })
          if (ticket?.id) {
            setSelectedTicket(ticket.id)
          }
        }}
      />

      <TicketDetailDialog
        ticketId={selectedTicket}
        onClose={() => setSelectedTicket("")}
        statusLabel={statusLabel}
        categoryLabel={categoryLabel}
      />
    </div>
  )
}

function TicketGroup({
  tickets,
  empty,
  statusLabel,
  categoryLabel,
  onOpen,
}: {
  tickets: Ticket[]
  empty: string
  statusLabel: (status?: string) => string
  categoryLabel: (category?: string) => string
  onOpen: (id: string) => void
}) {
  const { t } = useI18n()

  if (tickets.length === 0) {
    return <EmptyState title={empty} />
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-lg border">
      {tickets.map((ticket) => (
        <button
          key={ticket.id}
          type="button"
          className="flex items-center gap-3 border-b p-3 text-left transition-colors last:border-b-0 hover:bg-muted/50"
          onClick={() => onOpen(ticket.id)}
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex items-center gap-2">
              <span className="truncate text-sm font-medium">
                {ticket.subject}
              </span>
              {ticket.hasUnreadReply && (
                <span className="size-2 shrink-0 rounded-full bg-sky-500" />
              )}
            </span>
            <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <span>#{ticket.number ?? ticket.id}</span>
              <span>{categoryLabel(ticket.category)}</span>
              <span>
                {formatDateTime(ticket.lastReplyAt || ticket.createdAt)}
              </span>
              {ticket.hasUnreadReply && <span>{t("support.unreadReply")}</span>}
            </span>
          </span>
          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
              STATUS_CLASS[ticket.status ?? "open"] ?? STATUS_CLASS.open
            )}
          >
            {statusLabel(ticket.status)}
          </span>
          <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
        </button>
      ))}
    </div>
  )
}

function ComposeTicketDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (ticket: Ticket) => void
}) {
  const { t } = useI18n()
  const [subject, setSubject] = useState("")
  const [category, setCategory] = useState<string>("technical")
  const [body, setBody] = useState("")
  const [serverId, setServerId] = useState("none")
  const [image, setImage] = useState<File | null>(null)
  const [error, setError] = useState("")

  const servers = useQuery({
    queryKey: ["servers"],
    queryFn: () => serversApi.list(),
    enabled: open,
  })

  const categoryItems = Object.fromEntries(
    TICKET_CATEGORIES.map((item) => [
      item,
      t(`support.ticketCategory.${item}` as MessageKey),
    ])
  )
  const serverItems = {
    none: t("support.serverNone"),
    ...Object.fromEntries(
      (servers.data?.results ?? []).map((server) => [server.uuid, server.name])
    ),
  }

  const create = useMutation({
    mutationFn: () =>
      supportApi.create(
        {
          subject: subject.trim(),
          category,
          body: body.trim(),
          source: "manual",
          serverId: serverId === "none" ? null : serverId,
        },
        image
      ),
    onSuccess: (ticket) => {
      setSubject("")
      setBody("")
      setCategory("technical")
      setServerId("none")
      setImage(null)
      setError("")
      onCreated(ticket)
    },
    onError: (cause) => {
      setError(
        cause instanceof Error ? cause.message : t("support.createFailed")
      )
    },
  })

  function submit() {
    if (!subject.trim() || !body.trim()) {
      setError(t("support.createRequired"))
      return
    }
    setError("")
    create.mutate()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("support.newTicket")}</DialogTitle>
          <DialogDescription>{t("support.quickTicketIntro")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">{t("support.subjectLabel")}</span>
            <Input
              value={subject}
              maxLength={200}
              placeholder={t("support.subjectPlaceholder")}
              onChange={(event) => setSubject(event.target.value)}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">{t("support.categoryLabel")}</span>
              <Select
                items={categoryItems}
                value={category}
                onValueChange={(value) => setCategory(value ?? "technical")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {TICKET_CATEGORIES.map((item) => (
                      <SelectItem key={item} value={item}>
                        {t(`support.ticketCategory.${item}` as MessageKey)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">{t("support.serverLabel")}</span>
              <Select
                items={serverItems}
                value={serverId}
                onValueChange={(value) => setServerId(value ?? "none")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="none">
                      {t("support.serverNone")}
                    </SelectItem>
                    {(servers.data?.results ?? []).map((server) => (
                      <SelectItem key={server.uuid} value={server.uuid}>
                        {server.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">{t("support.bodyLabel")}</span>
            <textarea
              value={body}
              rows={6}
              maxLength={5000}
              placeholder={t("support.bodyPlaceholder")}
              className="w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
              onChange={(event) => setBody(event.target.value)}
            />
          </label>
          <TicketImagePicker file={image} onChange={setImage} />
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button disabled={create.isPending} onClick={submit}>
              {create.isPending && <Spinner />}
              {t("support.submitTicket")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function TicketDetailDialog({
  ticketId,
  onClose,
  statusLabel,
  categoryLabel,
}: {
  ticketId: string
  onClose: () => void
  statusLabel: (status?: string) => string
  categoryLabel: (category?: string) => string
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [reply, setReply] = useState("")
  const [replyImage, setReplyImage] = useState<File | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    setReply("")
    setReplyImage(null)
    setError("")
  }, [ticketId])

  const ticket = useQuery({
    queryKey: ["support", "ticket", ticketId],
    queryFn: () => supportApi.get(ticketId),
    enabled: Boolean(ticketId),
  })

  const send = useMutation({
    mutationFn: () => supportApi.reply(ticketId, reply.trim(), replyImage),
    onSuccess: () => {
      setReply("")
      setReplyImage(null)
      setError("")
      void queryClient.invalidateQueries({
        queryKey: ["support", "ticket", ticketId],
      })
      void queryClient.invalidateQueries({ queryKey: ["support", "tickets"] })
    },
    onError: (cause) => {
      setError(
        cause instanceof Error ? cause.message : t("support.replyFailed")
      )
    },
  })

  const close = useMutation({
    mutationFn: () => supportApi.close(ticketId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["support", "ticket", ticketId],
      })
      void queryClient.invalidateQueries({ queryKey: ["support", "tickets"] })
    },
    onError: (cause) => {
      setError(
        cause instanceof Error ? cause.message : t("support.closeFailed")
      )
    },
  })

  const data = ticket.data
  const closed = data?.status === "closed"

  return (
    <Dialog
      open={Boolean(ticketId)}
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{data?.subject ?? t("support.ticketsTab")}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-2">
            {data && (
              <>
                <span>#{data.number ?? data.id}</span>
                <span>{categoryLabel(data.category)}</span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-medium",
                    STATUS_CLASS[data.status ?? "open"] ?? STATUS_CLASS.open
                  )}
                >
                  {statusLabel(data.status)}
                </span>
                {data.serverId && (
                  <Link
                    to="/servers/$uuid/ai"
                    params={{ uuid: data.serverId }}
                    className="underline-offset-4 hover:underline"
                  >
                    {t("support.openServer")}
                  </Link>
                )}
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {ticket.isLoading ? (
          <LoadingState />
        ) : ticket.isError ? (
          <ErrorState onRetry={() => void ticket.refetch()} />
        ) : (
          <div className="flex max-h-[65vh] flex-col gap-4 overflow-y-auto">
            <div className="flex flex-col gap-2">
              {(data?.messages ?? []).map((message) => {
                const staff = message.authorType === "staff"
                const system = message.authorType === "system"
                return (
                  <div
                    key={message.id}
                    className={cn(
                      "flex flex-col gap-1 rounded-lg border p-3 text-sm",
                      staff && "border-primary/30 bg-primary/5",
                      system && "bg-muted/50"
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {message.authorName ||
                          (staff
                            ? t("support.staffBadge")
                            : system
                              ? t("support.systemBadge")
                              : t("common.account"))}
                      </span>
                      {staff && (
                        <Badge variant="secondary">
                          {t("support.staffBadge")}
                        </Badge>
                      )}
                      <span>{formatDateTime(message.createdAt)}</span>
                    </div>
                    <p className="whitespace-pre-wrap">{message.body}</p>
                    {message.hasImage && (
                      <TicketMessageImage
                        ticketId={ticketId}
                        messageId={message.id}
                      />
                    )}
                  </div>
                )
              })}
            </div>

            {closed ? (
              <p className="text-sm text-muted-foreground">
                {t("support.closedHint")}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                <textarea
                  value={reply}
                  rows={4}
                  placeholder={t("support.replyPlaceholder")}
                  className="w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                  onChange={(event) => setReply(event.target.value)}
                />
                <TicketImagePicker file={replyImage} onChange={setReplyImage} />
                {error && <p className="text-xs text-destructive">{error}</p>}
                <div className="flex flex-wrap justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={close.isPending}
                    onClick={() => close.mutate()}
                  >
                    {close.isPending && <Spinner />}
                    {t("support.closeTicket")}
                  </Button>
                  <Button
                    size="sm"
                    disabled={!reply.trim() || send.isPending}
                    onClick={() => send.mutate()}
                  >
                    {send.isPending ? <Spinner /> : <SendIcon />}
                    {t("support.sendReply")}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function timeValue(ticket: Ticket) {
  const raw = ticket.lastReplyAt || ticket.createdAt
  const value = raw ? new Date(raw).getTime() : 0
  return Number.isNaN(value) ? 0 : value
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]
const IMAGE_MAX_SIZE = 2 * 1024 * 1024

function TicketImagePicker({
  file,
  onChange,
}: {
  file: File | null
  onChange: (file: File | null) => void
}) {
  const { t } = useI18n()
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState("")
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file])

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview)
      }
    }
  }, [preview])

  function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0]
    event.target.value = ""
    if (!picked) {
      return
    }
    if (!IMAGE_TYPES.includes(picked.type)) {
      setError(t("support.imageInvalidType"))
      return
    }
    if (picked.size > IMAGE_MAX_SIZE) {
      setError(t("support.imageTooLarge"))
      return
    }
    setError("")
    onChange(picked)
  }

  return (
    <div className="flex flex-col gap-1">
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        className="hidden"
        onChange={handleFile}
      />
      {file && preview ? (
        <div className="flex items-center gap-2">
          <img
            src={preview}
            alt=""
            className="max-h-24 w-fit rounded-lg border object-contain"
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setError("")
              onChange(null)
            }}
          >
            <XIcon />
            {t("support.imageRemove")}
          </Button>
        </div>
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() => inputRef.current?.click()}
        >
          <ImageIcon />
          {t("support.imageAttach")}
        </Button>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

function TicketMessageImage({
  ticketId,
  messageId,
}: {
  ticketId: string
  messageId: string
}) {
  const image = useQuery({
    queryKey: ["support", "image", ticketId, messageId],
    queryFn: () => supportApi.messageImage(ticketId, messageId),
    staleTime: 5 * 60_000,
    retry: false,
  })

  useEffect(() => {
    return () => {
      if (image.data) {
        URL.revokeObjectURL(image.data)
      }
    }
  }, [image.data])

  if (image.isLoading) {
    return <Spinner />
  }

  if (!image.data) {
    return null
  }

  return (
    <img
      src={image.data}
      alt=""
      className="max-h-64 w-fit rounded-lg border object-contain"
    />
  )
}
