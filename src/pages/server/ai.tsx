import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useNavigate, useParams } from "@tanstack/react-router"
import {
  ArrowUpIcon,
  BotIcon,
  ChevronDownIcon,
  ArchiveIcon,
  ArchiveRestoreIcon,
  CopyIcon,
  EllipsisIcon,
  FileIcon,
  ImageIcon,
  HeadsetIcon,
  Maximize2Icon,
  MicIcon,
  Minimize2Icon,
  PaperclipIcon,
  PencilIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PlusIcon,
  RefreshCwIcon,
  SquareIcon,
  WrenchIcon,
  ClockIcon,
  GlobeIcon,
  MessageCircleQuestionIcon,
  NetworkIcon,
  PuzzleIcon,
  RotateCcwIcon,
  ServerIcon,
  TerminalIcon,
  Trash2Icon,
  Undo2Icon,
  XIcon,
} from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Button } from "@/components/ui/button"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Card, CardContent } from "@/components/ui/card"
import {
  CodeBlock,
  CodeBlockContent,
} from "@/components/ui/code-block"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import {
  Message,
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
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"
import { useI18n } from "@/i18n"
import {
  aiApi,
  type AIMessage,
  type AIEscalation,
  type AIToolCall,
} from "@/lib/api/ai"
import { filesApi } from "@/lib/api/files"
import { supportApi } from "@/lib/api/support"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useAiStream } from "@/hooks/use-ai-stream"
import { useServer } from "@/hooks/use-server"

const ESCALATE_PATTERN =
  /^(转人工|人工客服|人工|找人工|联系客服|talk\s*to\s*a\s*human|human\s*support|escalate(\s+to\s+human)?|support\s*ticket)\s*[!！.。]*$/i
const ESCALATE_MIN_CHARS = 30
const ESCALATE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]
const ESCALATE_IMAGE_MAX_SIZE = 2 * 1024 * 1024

function imageFromTransfer(
  items: DataTransferItemList | null | undefined
): File | null {
  if (!items) return null
  for (const item of Array.from(items)) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      const file = item.getAsFile()
      if (file) return file
    }
  }
  return null
}

function EscalationImageAttach({
  file,
  onChange,
  disabled = false,
  children,
}: {
  file: File | null
  onChange: (file: File | null) => void
  disabled?: boolean
  children: ReactNode
}) {
  const { t } = useI18n()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file])

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  function accept(picked: File) {
    if (disabled) return
    if (!ESCALATE_IMAGE_TYPES.includes(picked.type.toLowerCase())) {
      toast.add({ title: t("support.imageInvalidType"), type: "error" })
      return
    }
    if (picked.size > ESCALATE_IMAGE_MAX_SIZE) {
      toast.add({ title: t("support.imageTooLarge"), type: "error" })
      return
    }
    onChange(picked)
  }

  return (
    <div
      className={cn(
        "relative w-full rounded-lg transition-colors",
        file && "pt-12",
        dragging && "bg-[#4080ff14] shadow-[inset_0_0_0_1px_#4080ff73]"
      )}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) {
          event.preventDefault()
          setDragging(true)
        }
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        const dropped =
          imageFromTransfer(event.dataTransfer.items) ||
          event.dataTransfer.files?.[0] ||
          null
        setDragging(false)
        if (dropped) {
          event.preventDefault()
          accept(dropped)
        }
      }}
      onPaste={(event) => {
        const pasted = imageFromTransfer(event.clipboardData?.items)
        if (pasted) {
          event.preventDefault()
          accept(pasted)
        }
      }}
    >
      {children}
      {file && (
        <div className="absolute inset-x-0 top-0 z-10">
          <Attachment
            size="sm"
            className="w-full"
            data-testid="ai-escalate-attachment"
          >
            {preview && (
              <AttachmentMedia variant="image">
                <img src={preview} alt="" />
              </AttachmentMedia>
            )}
            <AttachmentContent>
              <AttachmentTitle>{file.name}</AttachmentTitle>
            </AttachmentContent>
            <AttachmentActions>
              <AttachmentAction
                type="button"
                aria-label={t("support.imageRemove")}
                data-testid="ai-escalate-attachment-remove"
                disabled={disabled}
                onClick={() => onChange(null)}
              >
                <XIcon />
              </AttachmentAction>
            </AttachmentActions>
          </Attachment>
        </div>
      )}
      <div className="mt-1 flex items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept={ESCALATE_IMAGE_TYPES.join(",")}
          className="hidden"
          data-testid="ai-escalate-image-input"
          onChange={(event) => {
            const picked = event.target.files?.[0]
            event.target.value = ""
            if (picked) accept(picked)
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          data-testid="ai-escalate-image-btn"
          onClick={() => inputRef.current?.click()}
        >
          <ImageIcon />
          {t("support.imageAttach")}
        </Button>
      </div>
    </div>
  )
}
const ESCALATION_CONFIRM_MIN_CHARS = 8
const ROLLBACK_OLD_HOURS = 24
const ROLLBACK_REASON_MAX = 255

function formatAu(value: number) {
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 1,
  }).format(value || 0)
}

function useUsage(uuid: string, enabled: boolean) {
  return useQuery({
    queryKey: ["server", uuid, "ai", "usage"],
    queryFn: () => aiApi.usage(uuid),
    enabled,
    refetchInterval: (query) => {
      const data = query.state.data
      const balance = Number(data?.accountBalanceAu ?? 0)
      const remaining = Number(data?.remainingAu ?? 0)
      return balance <= 0 && remaining <= 0 ? 5000 : 20000
    },
  })
}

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
  const items: AIMessage[] = []
  messages.forEach((message, index) => {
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
    if (text.trim()) {
      items.push({
        id: message.id ?? `agent-${index}`,
        role: message.role === "user" ? "user" : "assistant",
        text,
        createdAt: message.time ?? message.createdAt,
      })
    }
    for (const block of blocks) {
      if (block.type === "tool_use" && block.id) {
        items.push({
          id: `chat-tool-${block.id}`,
          role: "assistant",
          tool: {
            id: block.id,
            name: (() => {
              for (const key of ["name", "toolName", "tool", "tool_name", "permission"] as const) {
                const value = block[key]
                if (typeof value === "string" && value.trim()) return value.trim()
              }
              return "tool"
            })(),
            status: "running",
            message: "",
            input: block.input ?? null,
            output: "",
            error: "",
            updatedAt: message.time ?? message.createdAt ?? "",
          },
        })
      } else if (block.type === "tool_result" && block.toolUseId) {
        const target = items.find(
          (item) => item.tool?.id === block.toolUseId
        )
        if (target?.tool) {
          target.tool = {
            ...target.tool,
            status: block.isError ? "error" : "completed",
            output: block.isError
              ? ""
              : (block.content ?? block.output ?? ""),
            error: block.isError
              ? (block.content ?? block.output ?? "")
              : "",
          }
        }
      }
    }
  })
  return items
}

// Tool calls follow the shadcn Tool pattern, built from Trace and CodeBlock.
const TOOL_SUMMARY_KEYS = [
  "command",
  "cmd",
  "path",
  "filePath",
  "file_path",
  "file",
  "query",
  "url",
  "question",
  "title",
  "name",
  "description",
  "prompt",
  "message",
]

function toolInputSummary(input: unknown): string {
  if (input == null) return ""
  if (typeof input === "string") return input.replace(/\s+/g, " ").trim()
  if (typeof input !== "object") return String(input)
  const record = input as Record<string, unknown>
  const candidates = [
    ...TOOL_SUMMARY_KEYS.map((key) => record[key]),
    ...Object.values(record),
  ]
  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) {
      return value.replace(/\s+/g, " ").trim()
    }
  }
  return ""
}

function toolGlyph(name: string) {
  const tool = String(name ?? "")
  if (tool === "shell_exec" || tool.startsWith("console_")) {
    return <TerminalIcon />
  }
  if (tool.startsWith("web_")) return <GlobeIcon />
  if (tool.startsWith("server_")) return <ServerIcon />
  if (tool.startsWith("schedule_")) return <ClockIcon />
  if (tool.startsWith("plugin_")) return <PuzzleIcon />
  if (tool.startsWith("network_")) return <NetworkIcon />
  if (tool.startsWith("backup_")) return <ArchiveIcon />
  if (tool.startsWith("rollback_")) return <RotateCcwIcon />
  if (tool === "ask_user") return <MessageCircleQuestionIcon />
  if (tool.startsWith("file_") || tool === "download_file") return <FileIcon />
  return <WrenchIcon />
}

function ToolCallCard({
  call,
  label,
}: {
  call: AIToolCall
  label: (key: string, fallback?: string) => string
}) {
  const safeName = typeof call.name === "string" ? call.name : "tool"
  const title = label(`server.ai.toolNames.${safeName}`, safeName)
  const statusText = label(
    `server.ai.toolStatus.${call.status}`,
    String(call.status)
  )
  const summary = toolInputSummary(call.input) || call.message
  const heading = [statusText, title, summary].filter(Boolean).join(" ")
  const hasOutput = Boolean(call.output || call.error)
  const traceStatus =
    call.status === "error"
      ? "error"
      : call.status === "completed"
        ? undefined
        : "running"

  const line = (
    <TraceLine status={traceStatus}>
      <TraceIcon>{toolGlyph(safeName)}</TraceIcon>
      <TraceTitle>{heading}</TraceTitle>
    </TraceLine>
  )

  if (!hasOutput) {
    return line
  }

  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <CodeBlock size="sm">
          <CodeBlockContent wrap className="max-h-64">
            {call.error || call.output}
          </CodeBlockContent>
        </CodeBlock>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

export function ServerAiPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const navigate = useNavigate()
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const [sessionId, setSessionId] = useState("")
  const [input, setInput] = useState("")
  const [pendingPrompt, setPendingPrompt] = useState("")
  const [awaitingReply, setAwaitingReply] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [removingSession, setRemovingSession] = useState(false)
  const [rollbackOpen, setRollbackOpen] = useState(false)
  const [rollbackReason, setRollbackReason] = useState("")
  const [rollbackNameConfirm, setRollbackNameConfirm] = useState("")
  const [escalateOpen, setEscalateOpen] = useState(false)
  const [escalateText, setEscalateText] = useState("")
  const [escalateImage, setEscalateImage] = useState<File | null>(null)
  const [escalateError, setEscalateError] = useState("")
  const [escalationReason, setEscalationReason] = useState("")
  const [questionAnswer, setQuestionAnswer] = useState("")
  const [fullscreen, setFullscreen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [topupOpen, setTopupOpen] = useState(false)
  const [topupPackId, setTopupPackId] = useState("")
  const [renameTarget, setRenameTarget] = useState<{ id: string; title: string } | null>(null)
  const [renameValue, setRenameValue] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null)
  type PendingImage = { name: string; mediaType: string; data: string }
  type PendingFile = {
    id: string
    name: string
    stagedPath: string
    size: number
    status: "uploading" | "done" | "error"
    progress: number
  }
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([])
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([])
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const recordTimerRef = useRef<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const voiceSupported =
    typeof window !== "undefined" &&
    typeof window.MediaRecorder !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  const voiceSecureContext =
    typeof window !== "undefined" &&
    (window.isSecureContext || window.location.hostname === "localhost")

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

  const stream = useAiStream({
    uuid,
    sessionId,
    token: token.data?.token,
  })

  const usage = useUsage(uuid, Boolean(uuid))
  const server = useServer(uuid)
  const tiers = usage.data?.modelTiers ?? []
  const tierItems = tiers.map((tier) => {
    const localized = tier.key
      ? t(`server.ai.tiers.${tier.key}.label` as never, { defaultValue: "" })
      : ""
    const description = tier.key
      ? t(`server.ai.tiers.${tier.key}.description` as never, {
          defaultValue: "",
        })
      : ""
    return {
      value: tier.alias,
      label: localized || tier.label || tier.alias,
      description: description || tier.description || "",
    }
  })
  const sessionTierAlias = currentSession?.modelAlias
  const selectedTierAlias =
    tiers.find((tier) => tier.alias === sessionTierAlias)?.alias ??
    tiers.find((tier) => tier.alias === "newpanel-fast")?.alias ??
    tiers[0]?.alias ??
    ""
  const quotaPercent = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        (Number(usage.data?.remainingAu ?? 0) /
          Math.max(
            1,
            Number(usage.data?.referenceAu ?? 0) ||
              Number(usage.data?.remainingAu ?? 0) ||
              1
          )) *
          100
      )
    )
  )

  const updateTier = useMutation({
    mutationFn: (alias: string) =>
      aiApi.updateSession(uuid, sessionId, { modelAlias: alias }),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: ["server", uuid, "ai", "sessions"],
      }),
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

  const sendEscalation = useMutation({
    mutationFn: async ({
      reason,
      image,
    }: {
      reason: string
      image: File | null
    }) => {
      const short = reason.slice(0, 60)
      const recent = list
        .filter((m) => m.role && typeof m.text === "string" && m.text.trim())
        .slice(-12)
        .map((m) => ({
          role: m.role,
          text: String(m.text ?? "").slice(0, 500),
        }))
      const body = [
        t("server.ai.escalate.bodyIntro"),
        "",
        t("server.ai.escalate.bodyRequestLabel"),
        reason,
      ]
        .join("\n")
        .slice(0, 5000)
      const payload = {
        subject: (
          t("server.ai.escalate.subject", { hint: short }) ||
          t("server.ai.escalate.subjectFallback")
        ).slice(0, 200),
        category: "technical",
        body,
        serverId: uuid || null,
        source: "ai_assistant",
        metadata: {
          sessionId: currentSession?.id ?? "",
          sessionTitle: currentSession?.title ?? "",
          modelAlias: currentSession?.modelAlias ?? "",
          serverUuid: uuid || undefined,
          userRequest: reason.slice(0, 2000),
          recentMessages: recent,
        },
      }
      return supportApi.create(
        payload as Parameters<typeof supportApi.create>[0],
        image
      )
    },
    onSuccess: (ticket) => {
      closeEscalate()
      toast.add({
        title: t("server.ai.escalate.success", {
          number: ticket?.number ?? ticket?.id ?? "",
        }),
        type: "success",
      })
      void navigate({ to: "/support", search: { tab: "tickets" } })
    },
    onError: (cause) =>
      setEscalateError(
        cause instanceof Error
          ? cause.message
          : t("server.ai.escalate.failed")
      ),
  })

  const escalation = useQuery({
    queryKey: ["server", uuid, "ai", "escalation", sessionId],
    queryFn: () => aiApi.escalations(uuid, sessionId),
    enabled: Boolean(uuid && sessionId),
    refetchInterval: sessionId ? 5000 : false,
    select: (data): AIEscalation | null => {
      const item = Array.isArray(data) ? data[0] : data
      if (!item || item.status !== "pending" || !item.id) return null
      return {
        id: String(item.id),
        status: String(item.status),
        reason: String(item.reason ?? ""),
        tried: String(item.tried ?? ""),
        ticketNumber: String(item.ticketNumber ?? ""),
        createdAt: String(item.createdAt ?? ""),
      }
    },
  })
  const pendingEscalation = escalation.data ?? null

  const confirmEscalation = useMutation({
    mutationFn: (reason: string) =>
      aiApi.confirmEscalation(uuid, sessionId, pendingEscalation!.id, { reason }),
    onSuccess: (result) => {
      setEscalationReason("")
      void escalation.refetch()
      toast.add({
        title: t("server.ai.escalate.confirmCard.confirmedToast", {
          number: result?.ticketNumber ?? "",
        }),
        type: "success",
      })
      void navigate({ to: "/support", search: { tab: "tickets" } })
    },
    onError: (cause) =>
      toast.add({
        title:
          cause instanceof Error
            ? cause.message
            : t("server.ai.escalate.confirmCard.confirmFailed"),
        type: "error",
      }),
  })

  const dismissEscalation = useMutation({
    mutationFn: () =>
      aiApi.dismissEscalation(uuid, sessionId, pendingEscalation!.id),
    onSuccess: () => {
      setEscalationReason("")
      void escalation.refetch()
      toast.add({
        title: t("server.ai.escalate.confirmCard.dismissedToast"),
        type: "success",
      })
    },
    onError: (cause) =>
      toast.add({
        title:
          cause instanceof Error
            ? cause.message
            : t("server.ai.escalate.confirmCard.dismissFailed"),
        type: "error",
      }),
  })

  const topupPacks = useQuery({
    queryKey: ["ai", "topup-packs"],
    queryFn: () => aiApi.topupPacks(),
    enabled: topupOpen,
    staleTime: 60_000,
  })

  const purchaseTopup = useMutation({
    mutationFn: (packId: string) => aiApi.purchaseTopup(packId),
    onSuccess: (_result, packId) => {
      const pack = topupPacks.data?.packs?.find((item) => item.id === packId)
      setTopupOpen(false)
      setTopupPackId("")
      void usage.refetch()
      toast.add({
        title: t("server.ai.topup.success", {
          tokens: formatAu(Number(pack?.tokens ?? 0)),
        }),
        type: "success",
      })
    },
    onError: (cause) =>
      toast.add({
        title:
          cause instanceof Error ? cause.message : t("server.ai.topup.failed"),
        type: "error",
      }),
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
  const pendingQuestion = stream.pendingQuestion
  const pendingPermission = stream.pendingPermission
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
      stream.reset()
    }
  }, [awaitingReply, list])

  useEffect(
    () => () => {
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current)
      }
    },
    []
  )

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
      const images = pendingImages
      const persist = aiApi
        .sendMessage(uuid, sessionId, content, list.length + 1)
        .catch(() => undefined)
      const { token: aiToken } = await aiApi.token(uuid, sessionId)
      await aiApi.prompt(uuid, sessionId, aiToken, {
        text: content,
        model: rows.find((session) => session.id === sessionId)?.modelAlias,
        images: images.map((image) => ({
          mediaType: image.mediaType,
          data: image.data,
        })),
      })
      await persist
    },
    onSuccess: () => {
      setInput("")
      setPendingImages([])
      setPendingFiles([])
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

  const updateSessionMeta = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string
      body: { title?: string; archived?: boolean }
    }) => aiApi.updateSession(uuid, id, body),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ["server", uuid, "ai", "sessions"],
      })
      if (variables.body.title !== undefined) {
        setRenameTarget(null)
        toast.add({ title: t("server.ai.sessionMenu.renamed"), type: "success" })
      } else if (variables.body.archived !== undefined) {
        toast.add({
          title: t(
            variables.body.archived
              ? "server.ai.sessionMenu.archived"
              : "server.ai.sessionMenu.unarchived"
          ),
          type: "success",
        })
      }
    },
    onError: (cause) =>
      toast.add({
        title:
          cause instanceof Error
            ? cause.message
            : t("server.ai.sessionMenu.updateFailed"),
        type: "error",
      }),
  })

  const copySessionId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id)
      toast.add({ title: t("server.ai.sessionMenu.copied"), type: "success" })
    } catch {
      toast.add({ title: t("server.ai.sessionMenu.copyFailed"), type: "error" })
    }
  }

  const deleteSessionById = useMutation({
    mutationFn: (id: string) => aiApi.deleteSession(uuid, id),
    onSuccess: (_data, id) => {
      setDeleteTarget(null)
      if (id === sessionId) setSessionId("")
      void queryClient.invalidateQueries({
        queryKey: ["server", uuid, "ai", "sessions"],
      })
      toast.add({ title: t("server.ai.sessionMenu.deleted"), type: "success" })
    },
    onError: (cause) =>
      toast.add({
        title:
          cause instanceof Error
            ? cause.message
            : t("server.ai.sessionMenu.deleteFailed"),
        type: "error",
      }),
  })

  const rollbackSession = useMutation({
    mutationFn: (reason: string) =>
      aiApi.rollbackSession(uuid, sessionId, reason),
    onSuccess: () => {
      setError(null)
      setRollbackOpen(false)
      setRollbackReason("")
      setRollbackNameConfirm("")
      void messages.refetch()
      void queryClient.invalidateQueries({
        queryKey: ["server", uuid, "ai", "sessions"],
      })
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

  const rollbackStartedAt = currentSession?.createdAt
    ? new Date(currentSession.createdAt).getTime()
    : 0
  const rollbackIsOld =
    rollbackStartedAt > 0 &&
    Date.now() - rollbackStartedAt > ROLLBACK_OLD_HOURS * 3_600_000
  const serverName = server.data?.name?.trim() ?? ""
  const rollbackReasonTooLong =
    [...rollbackReason].length > ROLLBACK_REASON_MAX
  const rollbackNameMatched =
    !rollbackIsOld || rollbackNameConfirm.trim() === serverName
  const rollbackDisabled =
    rollbackReasonTooLong || !rollbackNameMatched || rollbackSession.isPending

  function submit() {
    const content = input.trim()
    const hasUploading = pendingFiles.some((file) => file.status === "uploading")
    const hasFailed = pendingFiles.some((file) => file.status === "error")
    if (hasUploading || hasFailed) {
      toast.add({
        title: t(
          hasUploading
            ? "server.ai.composer.transcribing"
            : "server.ai.composer.attachmentFailed"
        ),
        type: "error",
      })
      return
    }
    const attachmentContext = pendingFiles.filter((file) => file.status === "done")
    const contextHeader = attachmentContext.length
      ? `[${t("server.ai.composer.attachHint")}]\n${attachmentContext
          .map((file) => `- ${file.stagedPath}`)
          .join("\n")}`
      : ""
    const payload = contextHeader
      ? content
        ? `${content}\n\n${contextHeader}`
        : contextHeader
      : content
    const hasImages = pendingImages.length > 0
    if ((!payload && !hasImages) || !sessionId || send.isPending) {
      return
    }
    if (content && ESCALATE_PATTERN.test(content)) {
      setInput("")
      openEscalate(content)
      return
    }
    stream.reset()
    setPendingPrompt(payload)
    setAwaitingReply(true)
    send.mutate(payload)
  }

  function answerQuestion(reply: string) {
    if (!pendingQuestion || !reply.trim()) {
      return
    }
    const sent = stream.answerQuestion(pendingQuestion, reply.trim())
    if (!sent) {
      toast.add({
        title: t("server.ai.question.sendFailed"),
        type: "error",
      })
      return
    }
    setQuestionAnswer("")
  }

  function answerPermissionDecision(reply: "once" | "always" | "reject") {
    if (!pendingPermission) {
      return
    }
    const sent = stream.answerPermission(
      pendingPermission.requestId,
      reply,
      pendingPermission.sessionId
    )
    if (!sent) {
      toast.add({
        title: t("server.ai.permission.sendFailed"),
        type: "error",
      })
    }
  }

  const canAttachFiles = useMemo(() => {
    const permissions = server.data?.permissions ?? []
    if (permissions.includes("*")) return true
    const has = (permission: string) => permissions.includes(permission)
    return (
      has("files.write") ||
      has("files.delete") ||
      has("files.access") ||
      has("files.read") ||
      has("files.create")
    )
  }, [server.data?.permissions])

  function readImageAsBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        const result = String(reader.result || "")
        resolve(result.includes(",") ? result.slice(result.indexOf(",") + 1) : result)
      }
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(file)
    })
  }

  async function addAttachments(files: FileList | File[]) {
    const list = Array.from(files)
    if (!list.length) return
    const images = list.filter((file) => file.type.startsWith("image/"))
    const others = list.filter((file) => !file.type.startsWith("image/"))

    for (const image of images) {
      try {
        const data = await readImageAsBase64(image)
        setPendingImages((current) => [
          ...current,
          { name: image.name, mediaType: image.type, data },
        ])
      } catch {
        toast.add({
          title: t("server.ai.composer.attachmentFailed"),
          type: "error",
        })
      }
    }

    if (!others.length) return
    if (!canAttachFiles) {
      toast.add({
        title: t("server.ai.composer.attachPermission"),
        type: "error",
      })
      return
    }
    if (!sessionId) return

    const dir = `/${".ai-uploads"}/${(sessionId || "default").replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "") || "default"}`
    for (const file of others) {
      const id = `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
      const stagedPath = `${dir.replace(/^\//, "")}/${file.name}`
      setPendingFiles((current) => [
        ...current,
        {
          id,
          name: file.name,
          stagedPath,
          size: file.size,
          status: "uploading",
          progress: 0,
        },
      ])
      void filesApi
        .upload(uuid, dir, file)
        .then(() => {
          setPendingFiles((current) =>
            current.map((item) =>
              item.id === id ? { ...item, status: "done", progress: 100 } : item
            )
          )
        })
        .catch(() => {
          setPendingFiles((current) =>
            current.map((item) =>
              item.id === id ? { ...item, status: "error" } : item
            )
          )
        })
    }
  }

  function removePendingFile(id: string) {
    setPendingFiles((current) => current.filter((file) => file.id !== id))
  }

  async function toggleRecording() {
    if (recording) {
      mediaRecorderRef.current?.stop()
      return
    }
    if (!voiceSupported) {
      toast.add({
        title: t("server.ai.composer.voiceUnsupported"),
        type: "error",
      })
      return
    }
    if (!voiceSecureContext) {
      toast.add({
        title: t("server.ai.composer.voiceInsecure"),
        type: "error",
      })
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      audioChunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data)
      }
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop())
        setRecording(false)
        mediaRecorderRef.current = null
        if (recordTimerRef.current !== null) {
          window.clearInterval(recordTimerRef.current)
          recordTimerRef.current = null
        }
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        })
        audioChunksRef.current = []
        if (!blob.size) return
        setTranscribing(true)
        try {
          const { text } = await aiApi.transcribeAudio(uuid, blob)
          if (text?.trim()) {
            setInput((current) =>
              current.trimEnd() ? `${current.trimEnd()}\n${text.trim()}` : text.trim()
            )
          } else {
            toast.add({
              title: t("server.ai.composer.voiceNoSpeech"),
              type: "error",
            })
          }
        } catch {
          toast.add({
            title: t("server.ai.composer.voiceFailed"),
            type: "error",
          })
        } finally {
          setTranscribing(false)
        }
      }
      mediaRecorderRef.current = recorder
      recorder.start()
      setRecordingSeconds(0)
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((value) => value + 1)
      }, 1000)
      setRecording(true)
    } catch {
      toast.add({
        title: t("server.ai.composer.voiceFailed"),
        type: "error",
      })
    }
  }

  function openEscalate(reason?: string) {
    if (reason) {
      setEscalateText(reason.slice(0, 2000))
    } else {
      const lastUser = [...list]
        .reverse()
        .find(
          (message) =>
            message.role === "user" &&
            typeof message.text === "string" &&
            message.text.trim()
        )
      setEscalateText(String(lastUser?.text ?? "").slice(0, 2000))
    }
    setEscalateImage(null)
    setEscalateError("")
    setEscalateOpen(true)
  }

  function closeEscalate() {
    setEscalateOpen(false)
    setEscalateImage(null)
    setEscalateError("")
    setEscalateText("")
  }

  const escalateCharCount = [...escalateText.trim()].length
  const escalateRemaining = Math.max(0, ESCALATE_MIN_CHARS - escalateCharCount)

  return (
    <div
      className={cn(
        "flex h-[calc(100vh-10rem)] flex-col gap-4",
        fullscreen &&
          "fixed inset-0 z-50 h-screen bg-background p-4"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.ai.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.ai.description")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {sessionId && (
            <Button
              variant="outline"
              size="sm"
              aria-label={t("server.ai.escalate.button")}
              onClick={() => openEscalate()}
            >
              <HeadsetIcon />
              <span className="hidden sm:inline">
                {t("server.ai.escalate.button")}
              </span>
            </Button>
          )}
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={t(
              fullscreen
                ? "server.ai.exitFullscreen"
                : "server.ai.enterFullscreen"
            )}
            onClick={() => setFullscreen((value) => !value)}
          >
            {fullscreen ? <Minimize2Icon /> : <Maximize2Icon />}
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={t("common.refresh")}
            disabled={sessions.isFetching}
            onClick={() => void sessions.refetch()}
          >
            {sessions.isFetching ? <Spinner /> : <RefreshCwIcon />}
          </Button>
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
              size="icon-sm"
              aria-label={t("server.ai.newSession")}
              disabled={create.isPending}
              onClick={() => create.mutate()}
            >
              {create.isPending ? <Spinner /> : <PlusIcon />}
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card className="[--card-spacing:0] flex min-h-0 flex-1 overflow-hidden">
        <CardContent
          className={cn(
            "grid min-h-0 w-full flex-1 grid-cols-1 transition-[grid-template-columns] duration-200 ease-linear",
            sidebarOpen
              ? "md:grid-cols-[16rem_minmax(0,1fr)]"
              : "md:grid-cols-[0rem_minmax(0,1fr)]"
          )}
        >
        <aside
          className={cn(
            "hidden min-h-0 min-w-0 flex-col overflow-hidden md:flex",
            sidebarOpen ? "border-r" : "border-r-0"
          )}
          aria-hidden={!sidebarOpen}
        >
          <div
            className={cn(
              "flex h-full w-64 flex-col transition-opacity duration-200 ease-linear",
              sidebarOpen ? "opacity-100" : "pointer-events-none opacity-0"
            )}
          >
          <div className="p-2">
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
                    <div
                      key={session.id}
                      className={cn(
                        "group/session flex items-center rounded-lg transition-colors hover:bg-muted",
                        session.id === sessionId && "bg-muted"
                      )}
                    >
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 flex-col gap-0.5 px-2.5 py-2 text-left text-sm"
                        onClick={() => setSessionId(session.id)}
                      >
                        <span className="truncate font-medium">{label}</span>
                        {secondary && (
                          <span className="truncate text-xs text-muted-foreground">
                            {secondary}
                          </span>
                        )}
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          aria-label={t("server.ai.sessionMenu.rename")}
                          className="mr-1.5 shrink-0 rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-background/80 hover:text-foreground focus-visible:opacity-100 group-hover/session:opacity-100 data-[popup-open]:opacity-100"
                        >
                          <EllipsisIcon className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" side="right">
                          <DropdownMenuItem
                            onClick={() => {
                              setRenameTarget({ id: session.id, title: label })
                              setRenameValue(label)
                            }}
                          >
                            <PencilIcon />
                            {t("server.ai.sessionMenu.rename")}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() =>
                              updateSessionMeta.mutate({
                                id: session.id,
                                body: { archived: !session.archivedAt },
                              })
                            }
                          >
                            {session.archivedAt ? (
                              <ArchiveRestoreIcon />
                            ) : (
                              <ArchiveIcon />
                            )}
                            {t(
                              session.archivedAt
                                ? "server.ai.sessionMenu.unarchive"
                                : "server.ai.sessionMenu.archive"
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => void copySessionId(session.id)}
                          >
                            <CopyIcon />
                            {t("server.ai.sessionMenu.copyId")}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() =>
                              setDeleteTarget({ id: session.id, title: label })
                            }
                          >
                            <Trash2Icon />
                            {t("server.ai.sessionMenu.delete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          </div>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Button
                variant="ghost"
                size="icon-sm"
                className="hidden shrink-0 md:inline-flex"
                aria-label={t(
                  sidebarOpen
                    ? "server.ai.hideSessions"
                    : "server.ai.showSessions"
                )}
                title={t(
                  sidebarOpen
                    ? "server.ai.hideSessions"
                    : "server.ai.showSessions"
                )}
                onClick={() => setSidebarOpen((value) => !value)}
              >
                {sidebarOpen ? (
                  <PanelLeftCloseIcon />
                ) : (
                  <PanelLeftOpenIcon />
                )}
              </Button>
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
            </div>
            {sessionId && (
              <div className="flex shrink-0 items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  title={t("server.ai.undo.headerHint")}
                  disabled={rollbackSession.isPending}
                  onClick={() => setRollbackOpen(true)}
                >
                  <Undo2Icon />
                  <span className="hidden sm:inline">
                    {t("server.ai.undo.headerButton")}
                  </span>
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

          {usage.data && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <Progress value={quotaPercent} />
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                    <span className="font-medium tabular-nums">
                      {t("server.ai.quota.percent", { percent: quotaPercent })}
                    </span>
                    <span className="tabular-nums">
                      {t("server.ai.quota.remaining", {
                        remaining: formatAu(Number(usage.data.remainingAu ?? 0)),
                      })}
                    </span>
                    {(Number(usage.data.monthlyRemainingAu ?? 0) > 0 ||
                      Number(usage.data.permanentAu ?? 0) > 0) && (
                      <span className="tabular-nums">
                        {t("server.ai.quota.monthlyRemaining", {
                          remaining: formatAu(
                            Number(usage.data.monthlyRemainingAu ?? 0)
                          ),
                        })}
                        {" · "}
                        {t("server.ai.quota.permanent", {
                          remaining: formatAu(
                            Number(usage.data.permanentAu ?? 0)
                          ),
                        })}
                      </span>
                    )}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => setTopupOpen(true)}
                >
                  {t("server.ai.quota.buyMore")}
                </Button>
              </div>
              {(usage.data.remainingAu ?? 0) > 0 &&
                (usage.data.remainingAu ?? 0) <= 6 && (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    {(usage.data.remainingAu ?? 0) <= 2
                      ? t("server.ai.lowBalance.critical")
                      : t("server.ai.lowBalance.low")}
                  </p>
                )}
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-hidden">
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
            ) : list.length === 0 &&
               !stream.text &&
               !stream.isStreaming &&
               !stream.pendingQuestion &&
               !stream.pendingPermission &&
               stream.toolCalls.length === 0 ? (
              <Empty className="h-full border-0">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <BotIcon />
                  </EmptyMedia>
                  <EmptyTitle>{t("server.ai.emptyMessages")}</EmptyTitle>
                </EmptyHeader>
              </Empty>
            ) : (
              <MessageScrollerProvider autoScroll defaultScrollPosition="end">
                <MessageScroller>
                  <MessageScrollerViewport>
                    <MessageScrollerContent className="py-4">
                      {list.map((message, index) => {
                        const isUser = message.role === "user"
                        if (isUser) {
                          const text = messageText(message)
                          if (!text) {
                            return null
                          }
                          return (
                            <MessageScrollerItem
                              key={message.id ?? index}
                              messageId={message.id ?? String(index)}
                              scrollAnchor
                            >
                              <Message align="end">
                                <MessageContent>
                                  <Bubble align="end" variant="muted">
                                    <BubbleContent className="whitespace-pre-wrap">
                                      {text}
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
                        }
                        // One assistant turn is one Message row: its Trace
                        // lines and text are parts of the same MessageContent.
                        // Consecutive tools render as lines in one Trace.
                        if (index > 0 && list[index - 1].role !== "user") {
                          return null
                        }
                        const run: AIMessage[] = []
                        for (
                          let cursor = index;
                          cursor < list.length && list[cursor].role !== "user";
                          cursor += 1
                        ) {
                          run.push(list[cursor])
                        }
                        const parts: ReactNode[] = []
                        for (
                          let cursor = 0;
                          cursor < run.length;
                          cursor += 1
                        ) {
                          const item = run[cursor]
                          if (item.tool) {
                            const traceKey =
                              item.id ?? `trace-${index}-${cursor}`
                            const lines: ReactNode[] = []
                            for (
                              ;
                              cursor < run.length && run[cursor].tool;
                              cursor += 1
                            ) {
                              const toolItem = run[cursor]
                              lines.push(
                                <ToolCallCard
                                  key={toolItem.id ?? `${traceKey}-${cursor}`}
                                  call={toolItem.tool!}
                                  label={(key, fallback) =>
                                    t(key as never, {
                                      defaultValue: fallback ?? "",
                                    })
                                  }
                                />
                              )
                            }
                            cursor -= 1
                            parts.push(<Trace key={traceKey}>{lines}</Trace>)
                            continue
                          }
                          const text = messageText(item)
                          if (!text) {
                            continue
                          }
                          parts.push(
                            <div
                              key={
                                item.id ?? `${message.id ?? index}-${cursor}`
                              }
                              className="flex flex-col gap-3"
                            >
                              <div className="markdown gap-2 text-sm leading-6">
                                <ReactMarkdown
                                  remarkPlugins={[remarkGfm]}
                                >
                                  {text}
                                </ReactMarkdown>
                              </div>
                              {item.createdAt && (
                                <MessageFooter>
                                  {formatDateTime(item.createdAt)}
                                </MessageFooter>
                              )}
                            </div>
                          )
                        }
                        if (parts.length === 0) {
                          return null
                        }
                        return (
                          <MessageScrollerItem
                            key={message.id ?? index}
                            messageId={message.id ?? String(index)}
                          >
                            <Message align="start">
                              <MessageContent className="gap-3">
                                {parts}
                              </MessageContent>
                            </Message>
                          </MessageScrollerItem>
                        )
                      })}
                      {(() => {
                        const liveCalls = stream.toolCalls.filter(
                          (call) =>
                            !list.some(
                              (message) => message.tool?.id === call.id
                            )
                        )
                        const hasText = Boolean(
                          stream.text || stream.isStreaming
                        )
                        if (
                          liveCalls.length === 0 &&
                          !hasText &&
                          !awaitingReply
                        ) {
                          return null
                        }
                        return (
                          <MessageScrollerItem messageId="streaming-reply">
                            <Message align="start">
                              <MessageContent className="gap-3">
                                {liveCalls.length > 0 && (
                                  <Trace>
                                    {liveCalls.map((call) => (
                                      <ToolCallCard
                                        key={call.id}
                                        call={call}
                                        label={(key, fallback) =>
                                          t(key as never, {
                                            defaultValue: fallback ?? "",
                                          })
                                        }
                                      />
                                    ))}
                                  </Trace>
                                )}
                                {hasText && (
                                  <div className="text-sm leading-6">
                                    <ReactMarkdown
                                      remarkPlugins={[remarkGfm]}
                                      components={{
                                        p: ({ children }) => (
                                          <span>{children}</span>
                                        ),
                                      }}
                                    >
                                      {stream.text}
                                    </ReactMarkdown>
                                    {stream.isStreaming && (
                                      <span className="ml-0.5 inline-block animate-caret-blink">
                                        ▋
                                      </span>
                                    )}
                                  </div>
                                )}
                                {awaitingReply && !hasText && (
                                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <span className="shimmer">
                                      {t("server.ai.thinking")}
                                    </span>
                                  </p>
                                )}
                              </MessageContent>
                            </Message>
                          </MessageScrollerItem>
                        )
                      })()}
                      {pendingEscalation && (
                        <MessageScrollerItem messageId="escalation-confirm">
                          <Message align="start">
                            <MessageContent className="gap-3">
                              <div className="flex flex-col gap-2 rounded-lg border px-3 py-2.5">
                                <p className="text-sm font-medium">
                                  {t("server.ai.escalate.confirmCard.title")}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {t("server.ai.escalate.confirmCard.hint")}
                                </p>
                                {pendingEscalation.reason && (
                                  <p className="rounded-md bg-muted px-2 py-1.5 text-xs">
                                    {pendingEscalation.reason}
                                  </p>
                                )}
                                <label className="text-xs font-medium">
                                  {t("server.ai.escalate.confirmCard.reasonLabel")}
                                </label>
                                <Textarea
                                  value={escalationReason}
                                  rows={3}
                                  maxLength={2000}
                                  placeholder={t(
                                    "server.ai.escalate.requestPlaceholder"
                                  )}
                                  onChange={(event) =>
                                    setEscalationReason(event.target.value)
                                  }
                                />
                                <div className="flex flex-wrap gap-2">
                                  <Button
                                    size="sm"
                                    disabled={
                                      [...escalationReason.trim()].length <
                                        ESCALATION_CONFIRM_MIN_CHARS ||
                                      confirmEscalation.isPending
                                    }
                                    onClick={() =>
                                      confirmEscalation.mutate(
                                        escalationReason.trim()
                                      )
                                    }
                                  >
                                    {confirmEscalation.isPending && <Spinner />}
                                    {t("server.ai.escalate.confirmCard.confirm")}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={dismissEscalation.isPending}
                                    onClick={() => dismissEscalation.mutate()}
                                  >
                                    {dismissEscalation.isPending && <Spinner />}
                                    {t("server.ai.escalate.confirmCard.cancel")}
                                  </Button>
                                </div>
                              </div>
                            </MessageContent>
                          </Message>
                        </MessageScrollerItem>
                      )}
                      {pendingPermission && (
                        <MessageScrollerItem messageId="ai-permission-request">
                          <Message align="start">
                            <MessageContent className="gap-3">
                              <div className="flex flex-col gap-3 rounded-lg border border-warning/50 bg-warning/5 px-3 py-3">
                                <div className="flex flex-col gap-1">
                                  <p className="text-sm font-medium">
                                    {t("server.ai.permission.title")}
                                  </p>
                                  <span className="inline-flex w-fit rounded-md border border-warning/50 bg-warning/10 px-2 py-0.5 font-mono text-xs">
                                    {pendingPermission.permission}
                                  </span>
                                </div>
                                {pendingPermission.patterns.length > 0 && (
                                  <div className="flex flex-col gap-1">
                                    <span className="text-xs text-muted-foreground">
                                      {t("server.ai.permission.patterns")}
                                    </span>
                                    <div className="flex flex-wrap gap-1">
                                      {pendingPermission.patterns.map(
                                        (pattern) => (
                                          <code
                                            key={pattern}
                                            className="rounded bg-muted px-1.5 py-0.5 text-xs"
                                          >
                                            {pattern}
                                          </code>
                                        )
                                      )}
                                    </div>
                                  </div>
                                )}
                                <div className="flex flex-wrap gap-2">
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                      answerPermissionDecision("once")
                                    }
                                  >
                                    {t("server.ai.permission.allowOnce")}
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      answerPermissionDecision("always")
                                    }
                                  >
                                    {t("server.ai.permission.allowAlways")}
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="destructive"
                                    onClick={() =>
                                      answerPermissionDecision("reject")
                                    }
                                  >
                                    {t("server.ai.permission.reject")}
                                  </Button>
                                </div>
                              </div>
                            </MessageContent>
                          </Message>
                        </MessageScrollerItem>
                      )}
                      {pendingQuestion && (
                        <MessageScrollerItem messageId="ask-user-question">
                          <Message align="start">
                            <MessageContent className="gap-3">
                              <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 px-3 py-3">
                                <p className="text-sm font-medium">
                                  {pendingQuestion.question}
                                </p>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  {pendingQuestion.options.map((option) => (
                                    <Button
                                      key={option.label}
                                      type="button"
                                      variant="outline"
                                      className="h-auto flex-col items-start gap-1 whitespace-normal p-3 text-left"
                                      onClick={() => answerQuestion(option.label)}
                                    >
                                      <span className="text-sm font-medium">
                                        {option.label}
                                      </span>
                                      {option.description && (
                                        <span className="text-xs font-normal text-muted-foreground">
                                          {option.description}
                                        </span>
                                      )}
                                    </Button>
                                  ))}
                                </div>
                                {pendingQuestion.allowCustom && (
                                  <div className="flex items-center gap-2">
                                    <Input
                                      value={questionAnswer}
                                      placeholder={t(
                                        "server.ai.question.customPlaceholder"
                                      )}
                                      onChange={(event) =>
                                        setQuestionAnswer(event.target.value)
                                      }
                                      onKeyDown={(event) => {
                                        if (event.key === "Enter") {
                                          event.preventDefault()
                                          answerQuestion(questionAnswer)
                                        }
                                      }}
                                    />
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={!questionAnswer.trim()}
                                      onClick={() =>
                                        answerQuestion(questionAnswer)
                                      }
                                    >
                                      {t("server.ai.question.send")}
                                    </Button>
                                  </div>
                                )}
                              </div>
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
            className="flex shrink-0 flex-col"
            onSubmit={(event) => {
              event.preventDefault()
              submit()
            }}
          >
            <InputGroup>
              {(pendingImages.length > 0 || pendingFiles.length > 0) && (
                <InputGroupAddon
                  align="block-start"
                  className="flex-wrap gap-1.5 border-b px-2.5 py-2"
                >
                  {pendingImages.map((image, index) => (
                    <span
                      key={`image-${index}-${image.name}`}
                      className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs"
                    >
                      <ImageIcon className="size-3.5" />
                      <span className="max-w-32 truncate">{image.name}</span>
                      <button
                        type="button"
                        aria-label={t("server.ai.composer.attach")}
                        onClick={() =>
                          setPendingImages((current) =>
                            current.filter((_, i) => i !== index)
                          )
                        }
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    </span>
                  ))}
                  {pendingFiles.map((file) => (
                    <span
                      key={file.id}
                      className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs"
                    >
                      <FileIcon className="size-3.5" />
                      <span className="max-w-32 truncate">{file.name}</span>
                      {file.status === "uploading" && (
                        <Spinner className="size-3" />
                      )}
                      {file.status === "error" && (
                        <span className="text-destructive">!</span>
                      )}
                      <button
                        type="button"
                        aria-label={t("server.ai.composer.attach")}
                        onClick={() => removePendingFile(file.id)}
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    </span>
                  ))}
                </InputGroupAddon>
              )}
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
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(event) => {
                    if (event.target.files) void addAttachments(event.target.files)
                    event.target.value = ""
                  }}
                />
                <InputGroupButton
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t("server.ai.composer.attach")}
                  title={t("server.ai.composer.attach")}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <PaperclipIcon />
                </InputGroupButton>
                <InputGroupButton
                  type="button"
                  size={recording ? "sm" : "icon-sm"}
                  variant={recording ? "destructive" : "ghost"}
                  aria-label={t(
                    recording
                      ? "server.ai.composer.recording"
                      : "server.ai.composer.record"
                  )}
                  title={t(
                    recording
                      ? "server.ai.composer.recording"
                      : "server.ai.composer.record"
                  )}
                  disabled={transcribing || !voiceSupported || !voiceSecureContext}
                  onClick={() => void toggleRecording()}
                >
                  {transcribing ? (
                    <Spinner className="size-4" />
                  ) : recording ? (
                    <>
                      <SquareIcon />
                      <span className="tabular-nums">{recordingSeconds}s</span>
                    </>
                  ) : (
                    <MicIcon />
                  )}
                </InputGroupButton>
                {tierItems.length > 0 && (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <InputGroupButton
                          size="sm"
                          variant="outline"
                          className="ml-auto gap-1.5"
                          aria-label={t("server.ai.modelLabel")}
                        />
                      }
                    >
                      {tierItems.find(
                        (item) => item.value === selectedTierAlias
                      )?.label ?? t("server.ai.modelLabel")}
                      <ChevronDownIcon data-icon="inline-end" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-80">
                      <DropdownMenuGroup>
                        <DropdownMenuLabel>
                          {t("server.ai.modelLabel")}
                        </DropdownMenuLabel>
                        <DropdownMenuRadioGroup
                          value={selectedTierAlias}
                          onValueChange={(value) => {
                            if (
                              typeof value === "string" &&
                              value !== selectedTierAlias
                            ) {
                              updateTier.mutate(value)
                            }
                          }}
                        >
                          {tierItems.map((item) => (
                            <DropdownMenuRadioItem
                              key={item.value}
                              value={item.value}
                              closeOnClick
                              className="items-start py-1.5"
                            >
                              <span className="flex min-w-0 flex-col">
                                <span>{item.label}</span>
                                {item.description && (
                                  <span className="text-xs text-muted-foreground">
                                    {item.description}
                                  </span>
                                )}
                              </span>
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                <InputGroupButton
                  type="submit"
                  size="icon-sm"
                  variant="default"
                  className={cn(
                    "rounded-full",
                    tierItems.length === 0 && "ml-auto"
                  )}
                  aria-label={t("server.ai.send")}
                  disabled={
                    (!input.trim() &&
                      pendingImages.length === 0 &&
                      pendingFiles.length === 0) ||
                    !sessionId ||
                    send.isPending
                  }
                >
                  {send.isPending ? <Spinner /> : <ArrowUpIcon />}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </form>
        </div>
        </CardContent>
      </Card>

      <Dialog
        open={renameTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.ai.sessionMenu.renameTitle")}</DialogTitle>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!renameTarget || !renameValue.trim()) return
              updateSessionMeta.mutate({
                id: renameTarget.id,
                body: { title: renameValue.trim() },
              })
            }}
          >
            <Input
              value={renameValue}
              maxLength={255}
              placeholder={t("server.ai.sessionMenu.renamePlaceholder")}
              onChange={(event) => setRenameValue(event.target.value)}
              autoFocus
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenameTarget(null)}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                disabled={!renameValue.trim() || updateSessionMeta.isPending}
              >
                {updateSessionMeta.isPending && <Spinner />}
                {t("common.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.ai.sessionMenu.deleteTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.ai.sessionMenu.deleteHint")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={deleteSessionById.isPending}
              onClick={() => {
                if (deleteTarget) deleteSessionById.mutate(deleteTarget.id)
              }}
            >
              {deleteSessionById.isPending && <Spinner />}
              {t("server.ai.sessionMenu.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("server.ai.rollbackModal.title")}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <Alert variant="destructive">
              <AlertDescription>{t("server.ai.rollbackModal.warning")}</AlertDescription>
            </Alert>
            <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-md border p-3 text-sm">
              <span className="text-muted-foreground">{t("server.ai.rollbackModal.aiSession")}</span>
              <span className="truncate font-mono text-xs">{sessionId}</span>
              <span className="text-muted-foreground">{t("server.ai.rollbackModal.status")}</span>
              <span>
                {currentSession?.status
                  ? t(
                      `server.ai.sessionStatus.${currentSession.status}` as never,
                      { defaultValue: "" }
                    ) || currentSession.status
                  : "—"}
              </span>
              <span className="text-muted-foreground">{t("server.ai.rollbackModal.started")}</span>
              <span>{rollbackStartedAt ? formatDateTime(currentSession?.createdAt) : "—"}</span>
            </div>
            {rollbackIsOld && (
              <Alert variant="destructive">
                <AlertDescription>
                  {t("server.ai.rollbackModal.oldSessionWarning", { hours: ROLLBACK_OLD_HOURS })}
                </AlertDescription>
              </Alert>
            )}
            {rollbackIsOld && serverName && (
              <Textarea
                value={rollbackNameConfirm}
                rows={2}
                placeholder={t("server.ai.rollbackModal.nameConfirmPlaceholder", { name: serverName })}
                onChange={(event) => setRollbackNameConfirm(event.target.value)}
              />
            )}
            <div className="flex flex-col gap-1.5">
              <Textarea
                value={rollbackReason}
                rows={3}
                maxLength={ROLLBACK_REASON_MAX}
                placeholder={t("server.ai.rollbackModal.reasonPlaceholder")}
                onChange={(event) => setRollbackReason(event.target.value)}
              />
              {rollbackReasonTooLong && (
                <p className="text-xs text-destructive">{t("server.ai.rollbackModal.reasonTooLong")}</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRollbackOpen(false); setRollbackReason(""); setRollbackNameConfirm("") }}>
              {t("server.ai.rollbackModal.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={rollbackDisabled}
              onClick={() => rollbackSession.mutate(rollbackReason.trim() || t("server.ai.rollbackReason"))}
            >
              {rollbackSession.isPending && <Spinner />}
              {t("server.ai.rollbackModal.rollbackSession")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={escalateOpen}
        onOpenChange={(open) => {
          if (open) setEscalateOpen(true)
          else closeEscalate()
        }}
      >
        <DialogContent
          className="sm:max-w-[480px]"
          data-testid="ai-escalate-modal"
        >
          <DialogHeader>
            <DialogTitle>{t("server.ai.escalate.title")}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2.5">
            <DialogDescription className="text-[13px] leading-[1.55]">
              {t("server.ai.escalate.hint")}
            </DialogDescription>
            {escalateError && (
              <Alert variant="destructive" data-testid="ai-escalate-error">
                <AlertDescription>{escalateError}</AlertDescription>
              </Alert>
            )}
            <label
              htmlFor="ai-escalate-body"
              className="text-[13px] font-semibold"
            >
              {t("server.ai.escalate.requestLabel")}
            </label>
            <EscalationImageAttach
              file={escalateImage}
              onChange={setEscalateImage}
              disabled={sendEscalation.isPending}
            >
              <div className="relative">
                <Textarea
                  id="ai-escalate-body"
                  data-testid="ai-escalate-body"
                  value={escalateText}
                  rows={7}
                  maxLength={2000}
                  className="h-[196px] min-h-[196px] resize-none pb-8"
                  placeholder={t("server.ai.escalate.requestPlaceholder")}
                  onChange={(event) => setEscalateText(event.target.value)}
                />
                <span className="pointer-events-none absolute right-2.5 bottom-2 text-xs text-muted-foreground tabular-nums">
                  {escalateText.length} / 2000
                </span>
              </div>
            </EscalationImageAttach>
            <p
              data-testid="ai-escalate-count"
              className={cn(
                "text-xs leading-[1.4]",
                escalateCharCount >= ESCALATE_MIN_CHARS
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-muted-foreground"
              )}
            >
              {escalateCharCount >= ESCALATE_MIN_CHARS
                ? t("support.requestReady", { count: escalateCharCount })
                : t("support.requestMinHint", {
                    remaining: escalateRemaining,
                    min: ESCALATE_MIN_CHARS,
                  })}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={closeEscalate}>
              {t("common.cancel")}
            </Button>
            <Button
              data-testid="ai-escalate-submit"
              disabled={
                escalateCharCount < ESCALATE_MIN_CHARS ||
                sendEscalation.isPending
              }
              onClick={() =>
                sendEscalation.mutate({
                  reason: escalateText.trim(),
                  image: escalateImage,
                })
              }
            >
              {sendEscalation.isPending && <Spinner />}
              {t("server.ai.escalate.confirm")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={topupOpen} onOpenChange={setTopupOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("server.ai.topup.title")}</DialogTitle>
            <DialogDescription>
              {t("server.ai.topup.subtitle")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            {topupPacks.isLoading && (
              <div className="flex justify-center p-4">
                <Spinner />
              </div>
            )}
            {topupPacks.isError && (
              <p className="text-sm text-destructive">
                {t("server.ai.topup.failed")}
              </p>
            )}
            {topupPacks.isSuccess &&
              (topupPacks.data?.packs?.length ?? 0) === 0 && (
                <p className="text-sm text-muted-foreground">
                  {t("server.ai.topup.empty")}
                </p>
              )}
            {topupPacks.data?.packs?.map((pack) => (
              <div
                key={pack.id}
                className="flex items-center justify-between gap-3 rounded-lg border p-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {t("server.ai.topup.packTitle", {
                        amount: formatAu(Number(pack.tokens ?? 0)),
                      })}
                    </span>
                    {pack.firstPurchaseOnly && (
                      <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-xs text-destructive">
                        {t("server.ai.topup.trialTag")}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("server.ai.topup.tokens", {
                      count: formatAu(Number(pack.tokens ?? 0)),
                    })}
                    {pack.firstPurchaseOnly &&
                      ` · ${t("server.ai.topup.trialNote")}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-sm tabular-nums">
                    {t("server.ai.topup.price", { price: pack.price ?? "" })}
                  </span>
                  <Button
                    size="sm"
                    disabled={purchaseTopup.isPending}
                    onClick={() => setTopupPackId(pack.id)}
                  >
                    {t("server.ai.topup.buy")}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(topupPackId)} onOpenChange={(open) => { if (!open) setTopupPackId("") }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.ai.topup.confirmTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.ai.topup.confirmContent", {
                tokens: formatAu(
                  Number(
                    topupPacks.data?.packs?.find(
                      (item) => item.id === topupPackId
                    )?.tokens ?? 0
                  )
                ),
                price:
                  topupPacks.data?.packs?.find(
                    (item) => item.id === topupPackId
                  )?.price ?? "",
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTopupPackId("")}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={purchaseTopup.isPending}
              onClick={() => void purchaseTopup.mutate(topupPackId)}
            >
              {purchaseTopup.isPending && <Spinner />}
              {t("server.ai.topup.confirmPay")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
