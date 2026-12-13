import { useEffect, useMemo, useState } from "react"
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  ArrowUpIcon,
  BotIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  Undo2Icon,
  UserIcon,
} from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
} from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n"
import { aiApi, type AIMessage } from "@/lib/api/ai"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

function messageText(message: AIMessage) {
  if (typeof message.content === "string") {
    return message.content
  }
  if (Array.isArray(message.blocks)) {
    return message.blocks
      .map((block) => block.text ?? block.output ?? block.message ?? "")
      .filter(Boolean)
      .join("\n")
  }
  if (Array.isArray(message.content)) {
    return message.content
      .map((item) =>
        typeof item === "string"
          ? item
          : typeof (item as { text?: string })?.text === "string"
            ? (item as { text: string }).text
            : ""
      )
      .filter(Boolean)
      .join("\n")
  }
  return message.text ?? ""
}

function agentMessagesToChat(messages: AIMessage[]) {
  return messages.flatMap((message, index) => {
    const blocks = Array.isArray(message.blocks)
      ? message.blocks
      : Array.isArray(message.parts)
        ? message.parts
        : []
    const text =
      blocks
        .filter((block) => block.type === "text" && block.text)
        .map((block) => block.text)
        .join("\n") ||
      (typeof message.content === "string"
        ? message.content
        : (message.text ?? ""))
    if (!text.trim()) {
      return []
    }
    return [
      {
        id: message.id ?? `agent-${index}`,
        role: message.role === "user" ? "user" : "assistant",
        text,
        createdAt: message.time ?? message.createdAt,
      } satisfies AIMessage,
    ]
  })
}

export function ServerAiPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const [sessionId, setSessionId] = useState("")
  const [input, setInput] = useState("")
  const [pendingPrompt, setPendingPrompt] = useState("")
  const [awaitingReply, setAwaitingReply] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [removingSession, setRemovingSession] = useState(false)
  const [rollbackOpen, setRollbackOpen] = useState(false)

  const sessions = useQuery({
    queryKey: ["server", uuid, "ai", "sessions"],
    queryFn: () => aiApi.sessions(uuid),
    enabled: Boolean(uuid),
  })

  const rows = sessions.data?.results ?? []
  const labelForSession = (session: (typeof rows)[number]) =>
    session.title?.trim() ||
    session.summary?.trim() ||
    t("server.ai.defaultSessionName")
  const sessionItems = rows.map((session) => ({
    value: session.id,
    label: labelForSession(session),
  }))
  const currentSession = rows.find((session) => session.id === sessionId)
  const currentLabel = currentSession ? labelForSession(currentSession) : ""

  useEffect(() => {
    if (!sessionId && rows.length > 0) {
      setSessionId(rows[0].id)
    }
  }, [rows, sessionId])

  const messages = useQuery({
    queryKey: ["server", uuid, "ai", "messages", sessionId],
    queryFn: () => aiApi.messages(uuid, sessionId),
    enabled: Boolean(uuid && sessionId),
    refetchInterval: sessionId ? 4000 : false,
  })

  const token = useQuery({
    queryKey: ["server", uuid, "ai", "token", sessionId],
    queryFn: () => aiApi.token(uuid, sessionId),
    enabled: Boolean(uuid && sessionId),
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: false,
  })

  const agentMessages = useQuery({
    queryKey: [
      "server",
      uuid,
      "ai",
      "agent-messages",
      sessionId,
      token.data?.token,
    ],
    queryFn: () => aiApi.agentMessages(uuid, sessionId, token.data!.token),
    enabled: Boolean(uuid && sessionId && token.data?.token),
    refetchInterval: sessionId ? 3000 : false,
    retry: 1,
    placeholderData: keepPreviousData,
  })

  const clientList = useMemo(() => messages.data ?? [], [messages.data])
  const agentList = useMemo(
    () => agentMessagesToChat(agentMessages.data ?? []),
    [agentMessages.data]
  )
  const baseList = agentList.length > 0 ? agentList : clientList
  const pendingVisible =
    pendingPrompt.trim() !== "" &&
    !baseList.some(
      (message) =>
        message.role === "user" &&
        messageText(message).trim() === pendingPrompt.trim()
    )
  const list = pendingVisible
    ? [
        ...baseList,
        {
          id: "pending-prompt",
          role: "user",
          text: pendingPrompt,
        } satisfies AIMessage,
      ]
    : baseList

  useEffect(() => {
    setPendingPrompt("")
    setAwaitingReply(false)
  }, [sessionId])

  useEffect(() => {
    if (!pendingPrompt) {
      return
    }
    const source = agentList.length > 0 ? agentList : clientList
    const found = source.some(
      (message) =>
        message.role === "user" &&
        messageText(message).trim() === pendingPrompt.trim()
    )
    if (found) {
      setPendingPrompt("")
    }
  }, [agentList, clientList, pendingPrompt])

  useEffect(() => {
    if (!awaitingReply) {
      return
    }
    const last = list[list.length - 1]
    if (last?.role === "assistant") {
      setAwaitingReply(false)
    }
  }, [awaitingReply, list])

  const create = useMutation({
    mutationFn: () => aiApi.createSession(uuid),
    onSuccess: (data) => {
      const created =
        (data as { session?: { id?: string } }).session?.id ??
        (data as { id?: string }).id
      setError(null)
      void queryClient.invalidateQueries({
        queryKey: ["server", uuid, "ai", "sessions"],
      })
      if (created) {
        setSessionId(created)
      }
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

  const send = useMutation({
    mutationFn: async (content: string) => {
      const persist = aiApi
        .sendMessage(uuid, sessionId, content, list.length + 1)
        .catch(() => undefined)
      const { token: aiToken } = await aiApi.token(uuid, sessionId)
      await aiApi.prompt(uuid, sessionId, aiToken, {
        text: content,
        model: rows.find((session) => session.id === sessionId)?.modelAlias,
      })
      await persist
    },
    onSuccess: () => {
      setInput("")
      setError(null)
      void messages.refetch()
      void agentMessages.refetch()
      void queryClient.invalidateQueries({
        queryKey: ["server", uuid, "ai", "sessions"],
      })
    },
    onError: (cause) => {
      setPendingPrompt("")
      setAwaitingReply(false)
      setError(cause instanceof Error ? cause.message : t("error.generic"))
    },
  })

  const removeSession = useMutation({
    mutationFn: () => aiApi.deleteSession(uuid, sessionId),
    onSuccess: () => {
      setRemovingSession(false)
      setError(null)
      setSessionId("")
      void queryClient.invalidateQueries({
        queryKey: ["server", uuid, "ai", "sessions"],
      })
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

  const rollbackSession = useMutation({
    mutationFn: () =>
      aiApi.rollbackSession(uuid, sessionId, t("server.ai.rollbackReason")),
    onSuccess: () => {
      setError(null)
      void messages.refetch()
      void queryClient.invalidateQueries({
        queryKey: ["server", uuid, "ai", "sessions"],
      })
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

  function submit() {
    const content = input.trim()
    if (!content || !sessionId || send.isPending) {
      return
    }
    setPendingPrompt(content)
    setAwaitingReply(true)
    send.mutate(content)
  }

  return (
    <div className="flex h-[calc(100vh-10rem)] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.ai.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.ai.description")}
          </p>
        </div>
        <div className="flex items-center gap-2 md:hidden">
          {rows.length > 0 && (
            <Select
              value={sessionId}
              items={sessionItems}
              onValueChange={(value) => setSessionId(value ?? "")}
            >
              <SelectTrigger
                size="sm"
                className="w-40"
                aria-label={t("server.ai.selectSession")}
              >
                <SelectValue placeholder={t("server.ai.selectSession")} />
              </SelectTrigger>
              <SelectContent>
                {sessionItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={t("common.refresh")}
            disabled={sessions.isFetching}
            onClick={() => void sessions.refetch()}
          >
            {sessions.isFetching ? <Spinner /> : <RefreshCwIcon />}
          </Button>
          <Button
            size="icon-sm"
            aria-label={t("server.ai.newSession")}
            disabled={create.isPending}
            onClick={() => create.mutate()}
          >
            {create.isPending ? <Spinner /> : <PlusIcon />}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex min-h-0 flex-1 gap-4">
        <aside className="hidden w-64 shrink-0 flex-col overflow-hidden rounded-lg border md:flex">
          <div className="border-b p-2">
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-start"
              disabled={create.isPending}
              onClick={() => create.mutate()}
            >
              {create.isPending ? <Spinner /> : <PlusIcon />}
              {t("server.ai.newSession")}
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            <p className="px-1.5 pb-1 text-xs font-medium text-muted-foreground">
              {t("server.ai.sessions")}
            </p>
            {rows.length === 0 ? (
              <p className="px-1.5 py-2 text-xs text-muted-foreground">
                {t("server.ai.empty")}
              </p>
            ) : (
              <div className="flex flex-col gap-0.5">
                {rows.map((session) => {
                  const label = labelForSession(session)
                  const secondary =
                    session.summary?.trim() && session.summary.trim() !== label
                      ? session.summary
                      : session.updatedAt
                        ? formatDateTime(session.updatedAt)
                        : ""
                  return (
                    <button
                      key={session.id}
                      type="button"
                      className={cn(
                        "flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted",
                        session.id === sessionId && "bg-muted"
                      )}
                      onClick={() => setSessionId(session.id)}
                    >
                      <span className="truncate font-medium">{label}</span>
                      {secondary && (
                        <span className="truncate text-xs text-muted-foreground">
                          {secondary}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
          <div className="border-t p-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start"
              disabled={sessions.isFetching}
              onClick={() => void sessions.refetch()}
            >
              {sessions.isFetching ? <Spinner /> : <RefreshCwIcon />}
              {t("common.refresh")}
            </Button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium">
                {currentSession ? currentLabel : t("server.ai.title")}
              </span>
              {currentSession?.summary &&
                currentSession.summary.trim() !== currentLabel && (
                  <span className="truncate text-xs text-muted-foreground">
                    {currentSession.summary}
                  </span>
                )}
            </div>
            {sessionId && (
              <div className="flex shrink-0 items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={rollbackSession.isPending}
                  onClick={() => setRollbackOpen(true)}
                >
                  <Undo2Icon />
                  {t("server.ai.rollback")}
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("server.ai.deleteSession")}
                  onClick={() => setRemovingSession(true)}
                >
                  <Trash2Icon />
                </Button>
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-hidden rounded-lg border">
            {sessions.isLoading || (sessionId && messages.isLoading) ? (
              <div className="flex h-full items-center justify-center p-4">
                <LoadingState />
              </div>
            ) : !sessionId ? (
              <div className="flex h-full items-center justify-center p-4">
                <EmptyState title={t("server.ai.empty")} />
              </div>
            ) : messages.isError && agentList.length === 0 ? (
              <div className="flex h-full items-center justify-center p-4">
                <ErrorState
                  message={
                    messages.error instanceof Error
                      ? messages.error.message
                      : undefined
                  }
                  onRetry={() => void messages.refetch()}
                />
              </div>
            ) : list.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-muted">
                  <BotIcon className="size-5 text-muted-foreground" />
                </span>
                <p className="text-sm text-muted-foreground">
                  {t("server.ai.emptyMessages")}
                </p>
              </div>
            ) : (
              <MessageScrollerProvider autoScroll defaultScrollPosition="end">
                <MessageScroller>
                  <MessageScrollerViewport>
                    <MessageScrollerContent className="p-4">
                      {list.map((message, index) => {
                        const isUser = message.role === "user"
                        const text = messageText(message)
                        if (!text) {
                          return null
                        }
                        return (
                          <MessageScrollerItem
                            key={message.id ?? index}
                            messageId={message.id ?? String(index)}
                            scrollAnchor={isUser}
                          >
                            <Message align={isUser ? "end" : "start"}>
                              <MessageAvatar>
                                {isUser ? (
                                  <UserIcon className="size-4" />
                                ) : (
                                  <BotIcon className="size-4" />
                                )}
                              </MessageAvatar>
                              <MessageContent>
                                <Bubble
                                  align={isUser ? "end" : "start"}
                                  variant={isUser ? "default" : "ghost"}
                                >
                                  <BubbleContent
                                    className={
                                      isUser ? "whitespace-pre-wrap" : ""
                                    }
                                  >
                                    {isUser ? (
                                      text
                                    ) : (
                                      <div className="markdown gap-2 text-sm leading-6">
                                        <ReactMarkdown
                                          remarkPlugins={[remarkGfm]}
                                        >
                                          {text}
                                        </ReactMarkdown>
                                      </div>
                                    )}
                                  </BubbleContent>
                                </Bubble>
                                {message.createdAt && (
                                  <MessageFooter>
                                    {formatDateTime(message.createdAt)}
                                  </MessageFooter>
                                )}
                              </MessageContent>
                            </Message>
                          </MessageScrollerItem>
                        )
                      })}
                      {awaitingReply && (
                        <MessageScrollerItem messageId="awaiting-reply">
                          <Message align="start">
                            <MessageAvatar>
                              <BotIcon className="size-4" />
                            </MessageAvatar>
                            <MessageContent>
                              <Bubble align="start" variant="muted">
                                <BubbleContent className="flex items-center gap-2 text-muted-foreground">
                                  <Spinner />
                                  {t("server.ai.thinking")}
                                </BubbleContent>
                              </Bubble>
                            </MessageContent>
                          </Message>
                        </MessageScrollerItem>
                      )}
                    </MessageScrollerContent>
                  </MessageScrollerViewport>
                  <MessageScrollerButton />
                </MessageScroller>
              </MessageScrollerProvider>
            )}
          </div>

          <form
            className="flex flex-col gap-1.5"
            onSubmit={(event) => {
              event.preventDefault()
              submit()
            }}
          >
            <InputGroup>
              <InputGroupTextarea
                value={input}
                rows={1}
                placeholder={t("server.ai.placeholder")}
                className="max-h-40 px-3 py-2.5"
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault()
                    submit()
                  }
                }}
              />
              <InputGroupAddon align="block-end" className="pb-2">
                <InputGroupButton
                  type="submit"
                  size="icon-sm"
                  variant="default"
                  className="ml-auto rounded-full"
                  aria-label={t("server.ai.send")}
                  disabled={!input.trim() || !sessionId || send.isPending}
                >
                  {send.isPending ? <Spinner /> : <ArrowUpIcon />}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            <p className="text-xs text-muted-foreground">
              {t("server.ai.inputHint")}
            </p>
          </form>
        </div>
      </div>

      <Dialog open={removingSession} onOpenChange={setRemovingSession}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.ai.deleteTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.ai.deleteDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemovingSession(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={removeSession.isPending}
              onClick={() => removeSession.mutate()}
            >
              {removeSession.isPending && <Spinner />}
              {t("server.ai.deleteSession")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rollbackOpen} onOpenChange={setRollbackOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.ai.rollbackTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.ai.rollbackDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRollbackOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={rollbackSession.isPending}
              onClick={() => {
                rollbackSession.mutate(undefined, {
                  onSuccess: () => setRollbackOpen(false),
                })
              }}
            >
              {rollbackSession.isPending && <Spinner />}
              {t("server.ai.rollback")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
