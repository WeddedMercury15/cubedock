import { Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams, useSearch } from "@tanstack/react-router"
import type { TFunction } from "i18next"
import {
  ArchiveIcon as ArchivePh,
  ChartLineUpIcon as ChartLineUpPh,
  ChartPieSliceIcon as ChartPieSlicePh,
  CoffeeIcon as CoffeePh,
  CubeIcon as CubePh,
  FileCodeIcon as FileCodePh,
  FileIcon as FilePh,
  FileTextIcon as FileTextPh,
  FolderIcon as FolderPh,
  GearSixIcon as GearSixPh,
  HeartbeatIcon as HeartbeatPh,
  ImageIcon as ImagePh,
  LinkSimpleIcon as LinkSimplePh,
  PackageIcon as PackagePh,
  PlayCircleIcon as PlayCirclePh,
  ScrollIcon as ScrollPh,
  TerminalWindowIcon as TerminalWindowPh,
  type Icon as PhosphorIcon,
} from "@phosphor-icons/react"
import { FolderIcon } from "lucide-react"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronsUpDownIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  FilePlusIcon,
  FolderPlusIcon,
  HardDriveIcon,
  LayoutGridIcon,
  ListCollapseIcon,
  ListIcon,
  MoreHorizontalIcon,
  PencilIcon,
  RefreshCwIcon,
  SearchIcon,
  Settings2Icon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from "lucide-react"

import { CodeEditor } from "@/components/code-editor"
import { EditorSettingsDialog } from "@/components/editor-settings-dialog"
import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { useTheme } from "@/components/theme-provider"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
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
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Spinner } from "@/components/ui/spinner"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { toast } from "@/components/ui/toast"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useI18n } from "@/i18n"
import {
  filesApi,
  joinPath,
  parentPath,
  type RemoteFile,
} from "@/lib/api/files"
import { formatBytes, formatDate, formatDateTime } from "@/lib/format"
import { useEditorSettings } from "@/lib/editor-settings"
import { getFileOpenPolicy } from "@/lib/file-open-policy"
import { cn } from "@/lib/utils"

const MonacoEditor = lazy(() =>
  import("@/components/monaco-editor").then((m) => ({ default: m.MonacoEditor }))
)

type ViewMode = "list" | "list-compact" | "grid-lg" | "grid-md" | "grid-sm"
type SortKey = "name" | "size" | "modified"

// Shared box for current and clickable crumbs keeps width stable across navigation.
// Matches Button size="sm" (h-7 px-2.5 text-[0.8rem]) so header controls align.
const CRUMB_BOX =
  "inline-flex h-7 items-center gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem]"

type PromptState =
  | { kind: "mkdir" }
  | { kind: "newfile" }
  | { kind: "rename"; entry: RemoteFile }
  | { kind: "move"; entry: RemoteFile }
  | { kind: "copy"; entry: RemoteFile }
  | { kind: "duplicate"; entry: RemoteFile }
  | { kind: "delete"; entries: RemoteFile[] }
  | null

const VIEW_STORAGE_KEY = "cubedock:files:view"

const VIEW_MODES: ViewMode[] = [
  "list",
  "list-compact",
  "grid-lg",
  "grid-md",
  "grid-sm",
]

function isViewMode(value: string | null): value is ViewMode {
  return value !== null && (VIEW_MODES as string[]).includes(value)
}

const VIEW_MODE_META: Record<
  ViewMode,
  { icon: "list" | "list-compact" | "grid"; labelKey: string }
> = {
  list: { icon: "list", labelKey: "server.files.listView" },
  "list-compact": {
    icon: "list-compact",
    labelKey: "server.files.listCompactView",
  },
  "grid-lg": { icon: "grid", labelKey: "server.files.gridViewLarge" },
  "grid-md": { icon: "grid", labelKey: "server.files.gridViewMedium" },
  "grid-sm": { icon: "grid", labelKey: "server.files.gridViewSmall" },
}

const GRID_CLASSES: Record<Exclude<ViewMode, "list" | "list-compact">, string> = {
  "grid-lg": "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8",
  "grid-md": "grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 xl:grid-cols-9 2xl:grid-cols-11",
  "grid-sm":
    "grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 xl:grid-cols-12 2xl:grid-cols-16 gap-2 sm:gap-3 p-2 sm:p-4",
}

function copyName(name: string) {
  const dot = name.lastIndexOf(".")
  if (dot <= 0) return `${name} (copy)`
  return `${name.slice(0, dot)} (copy)${name.slice(dot)}`
}

type FileIconSpec = { Icon: PhosphorIcon; className: string }

// Mirrors Simpfun FilesTab.vue getFileIcon(): Phosphor duotone icons and colors.
function fileIconFor(entry: RemoteFile): FileIconSpec {
  if (entry.isDir) return { Icon: FolderPh, className: "text-blue-400" }

  const name = entry.name.toLowerCase()
  const lastDot = name.lastIndexOf(".")
  const ext =
    lastDot > 0 && lastDot < name.length - 1 ? name.slice(lastDot + 1) : ""

  const NAME_MAP: Record<string, FileIconSpec> = {
    "start.sh": { Icon: PlayCirclePh, className: "text-emerald-500" },
    "eula.txt": { Icon: ScrollPh, className: "text-blue-400" },
    "server.properties": { Icon: GearSixPh, className: "text-slate-400" },
    "server-release.jar": { Icon: CubePh, className: "text-emerald-500" },
    "package.json": { Icon: PackagePh, className: "text-emerald-400" },
    "pnpm-lock.yaml": { Icon: LinkSimplePh, className: "text-emerald-500" },
    dockerfile: { Icon: CubePh, className: "text-blue-500" },
  }
  if (NAME_MAP[name]) return NAME_MAP[name]

  const EXT_MAP: Record<string, FileIconSpec> = {
    sparkprofile: { Icon: ChartLineUpPh, className: "text-amber-500" },
    sparkheap: { Icon: ChartPieSlicePh, className: "text-purple-500" },
    sparkhealth: { Icon: HeartbeatPh, className: "text-emerald-500" },
    json: { Icon: FileCodePh, className: "text-amber-400" },
    js: { Icon: FileCodePh, className: "text-yellow-400" },
    ts: { Icon: FileCodePh, className: "text-blue-500" },
    vue: { Icon: FileCodePh, className: "text-emerald-500" },
    py: { Icon: FileCodePh, className: "text-blue-400" },
    java: { Icon: CoffeePh, className: "text-orange-500" },
    jar: { Icon: CoffeePh, className: "text-orange-400" },
    sh: { Icon: TerminalWindowPh, className: "text-emerald-400" },
    bat: { Icon: TerminalWindowPh, className: "text-emerald-400" },
    ps1: { Icon: TerminalWindowPh, className: "text-sky-400" },
    csh: { Icon: TerminalWindowPh, className: "text-sky-400" },
    zsh: { Icon: TerminalWindowPh, className: "text-sky-400" },
    md: { Icon: FileTextPh, className: "text-slate-300" },
    txt: { Icon: FileTextPh, className: "text-slate-400" },
    log: { Icon: ScrollPh, className: "text-slate-500" },
    zip: { Icon: ArchivePh, className: "text-amber-500" },
    "7z": { Icon: ArchivePh, className: "text-amber-500" },
    rar: { Icon: ArchivePh, className: "text-amber-500" },
    gz: { Icon: ArchivePh, className: "text-amber-500" },
    tar: { Icon: ArchivePh, className: "text-amber-500" },
    mcworld: { Icon: ArchivePh, className: "text-amber-500" },
    png: { Icon: ImagePh, className: "text-purple-400" },
    jpg: { Icon: ImagePh, className: "text-purple-400" },
    jpeg: { Icon: ImagePh, className: "text-purple-400" },
    svg: { Icon: ImagePh, className: "text-pink-400" },
    yml: { Icon: FileCodePh, className: "text-rose-400" },
    yaml: { Icon: FileCodePh, className: "text-rose-400" },
    ini: { Icon: FileCodePh, className: "text-rose-400" },
    conf: { Icon: FileCodePh, className: "text-rose-400" },
    toml: { Icon: FileCodePh, className: "text-cyan-400" },
    cfg: { Icon: FileCodePh, className: "text-rose-400" },
    properties: { Icon: GearSixPh, className: "text-slate-400" },
    bin: { Icon: FileCodePh, className: "text-slate-400" },
    exe: { Icon: TerminalWindowPh, className: "text-blue-500" },
    msi: { Icon: TerminalWindowPh, className: "text-blue-400" },
    cmd: { Icon: TerminalWindowPh, className: "text-emerald-400" },
    com: { Icon: TerminalWindowPh, className: "text-blue-500" },
  }
  return EXT_MAP[ext] ?? { Icon: FilePh, className: "text-slate-500" }
}

function FileTypeIcon({
  entry,
  className,
}: {
  entry: RemoteFile
  className?: string
}) {
  const { Icon, className: tone } = fileIconFor(entry)
  return <Icon weight="duotone" className={cn(tone, className)} />
}

export function ServerFilesPage() {
  const { t } = useI18n()
  const { theme } = useTheme()
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
  const params = useParams({ strict: false }) as { uuid?: string }
  const search = useSearch({ strict: false }) as {
    path?: string
    open?: string
  }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const uploadInputRef = useRef<HTMLInputElement>(null)
  const breadcrumbRef = useRef<HTMLElement>(null)
  const openedFromQuery = useRef(false)
  const dragDepth = useRef(0)

  const [path, setPath] = useState(() => search.path || "/")
  useEffect(() => {
    const el = breadcrumbRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [path])
  const [prompt, setPrompt] = useState<PromptState>(null)
  const [promptValue, setPromptValue] = useState("")
  const [editing, setEditing] = useState<{
    entry: RemoteFile
    path: string
  } | null>(null)
  const [blockedPreview, setBlockedPreview] = useState<{
    entry: RemoteFile
    path: string
  } | null>(null)
  // Kept separate from the payload so the text survives the close animation.
  const [blockedPreviewOpen, setBlockedPreviewOpen] = useState(false)
  const [draft, setDraft] = useState("")
  const [loadedPath, setLoadedPath] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const editorSettings = useEditorSettings()
  const [uploading, setUploading] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [view, setView] = useState<ViewMode>(() => {
    const saved = window.localStorage.getItem(VIEW_STORAGE_KEY)
    return isViewMode(saved) ? saved : "list"
  })
  const [query, setQuery] = useState("")
  const [sorting, setSorting] = useState<{
    key: SortKey
    direction: "asc" | "desc"
  } | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [contextEntry, setContextEntry] = useState<RemoteFile | null>(null)
  const [dragging, setDragging] = useState(false)

  const files = useQuery({
    queryKey: ["server", uuid, "files", path],
    queryFn: () => filesApi.list(uuid, path),
    enabled: Boolean(uuid),
  })

  const content = useQuery({
    queryKey: ["server", uuid, "file", editing?.path],
    queryFn: () => filesApi.read(uuid, editing?.path ?? "/"),
    enabled: Boolean(uuid && editing),
    staleTime: 0,
  })

  useEffect(() => {
    if (openedFromQuery.current || !search.open || !uuid) {
      return
    }
    // Wait for the directory listing so the size-based policy uses the real entry.
    if (files.isLoading) {
      return
    }
    openedFromQuery.current = true
    const filePath = joinPath(search.path || "/", search.open)
    const entry =
      (files.data ?? []).find(
        (item) => !item.isDir && joinPath(path, item.name) === filePath
      ) ??
      {
        name: search.open,
        path: filePath,
        isDir: false,
        size: 0,
      }
    if (getFileOpenPolicy(entry).kind === "edit") {
      // Same one-shot deep-link open the page always had; the listing load
      // only delays it so the size policy can see the real entry.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEditing({ entry, path: filePath })
    } else {
      setBlockedPreview({ entry, path: filePath })
      setBlockedPreviewOpen(true)
    }
  }, [search.open, search.path, uuid, files.isLoading, files.data, path])

  useEffect(() => {
    if (editing && content.data !== undefined) {
      setDraft(content.data)
      setDirty(false)
      setLoadedPath(editing.path)
    }
  }, [content.data, editing])

  useEffect(() => {
    if (!editing) setLoadedPath(null)
  }, [editing])

  useEffect(() => {
    setSelected(new Set())
    setQuery("")
  }, [path])

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["server", uuid, "files"] })

  const action = useMutation({
    mutationFn: async (
      payload:
        | { kind: "mkdir"; path: string }
        | { kind: "newfile"; path: string }
        | { kind: "rename"; from: string; to: string }
        | { kind: "copy"; from: string; to: string }
        | { kind: "delete"; paths: string[] }
    ) => {
      if (payload.kind === "mkdir") {
        return filesApi.mkdir(uuid, payload.path)
      }
      if (payload.kind === "newfile") {
        return filesApi.save(uuid, payload.path, "")
      }
      if (payload.kind === "rename") {
        return filesApi.rename(uuid, payload.from, payload.to)
      }
      if (payload.kind === "copy") {
        return filesApi.copy(uuid, payload.from, payload.to)
      }
      return filesApi.trash(uuid, payload.paths)
    },
    onSuccess: () => {
      setPrompt(null)
      setSelected(new Set())
      setActionError(null)
      void invalidate()
    },
    onError: (cause) =>
      setActionError(
        cause instanceof Error ? cause.message : t("error.generic")
      ),
  })

  const save = useMutation({
    mutationFn: () => {
      if (!editing) {
        throw new Error(t("error.generic"))
      }
      return filesApi.save(uuid, editing.path, draft)
    },
    onSuccess: () => {
      setDirty(false)
      setActionError(null)
      void invalidate()
      if (!editorSettings.keepOpenAfterSave) {
        setEditing(null)
      }
    },
    onError: (cause) =>
      setActionError(
        cause instanceof Error ? cause.message : t("error.generic")
      ),
  })

  async function uploadFiles(list: FileList | File[] | null) {
    const filesToUpload = list ? Array.from(list) : []
    if (!filesToUpload.length) {
      return
    }

    setUploading(true)
    setActionError(null)
    try {
      for (const file of filesToUpload) {
        await filesApi.upload(uuid, path, file)
      }
      await invalidate()
    } catch (cause) {
      setActionError(
        cause instanceof Error ? cause.message : t("error.generic")
      )
    } finally {
      setUploading(false)
      if (uploadInputRef.current) {
        uploadInputRef.current.value = ""
      }
    }
  }

  const segments = path.split("/").filter(Boolean)

  const fullPath = (entry: RemoteFile) =>
    entry.path?.startsWith("/") ? entry.path : joinPath(path, entry.name)

  const entries = useMemo(() => {
    const term = query.trim().toLowerCase()
    const filtered = (files.data ?? []).filter(
      (entry) => !term || entry.name.toLowerCase().includes(term)
    )
    if (!sorting) return filtered
    const direction = sorting.direction === "asc" ? 1 : -1
    return [...filtered].sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1
      if (sorting.key === "size") return (a.size - b.size) * direction
      if (sorting.key === "modified") {
        return (
          (a.modified ?? "").localeCompare(b.modified ?? "") * direction
        )
      }
      return a.name.localeCompare(b.name) * direction
    })
  }, [files.data, query, sorting])

  const selectedEntries = entries.filter((entry) =>
    selected.has(fullPath(entry))
  )
  const allSelected =
    entries.length > 0 && entries.every((entry) => selected.has(fullPath(entry)))
  const someSelected =
    !allSelected && entries.some((entry) => selected.has(fullPath(entry)))

  function changeView(next: ViewMode) {
    setView(next)
    window.localStorage.setItem(VIEW_STORAGE_KEY, next)
  }

  const isCompact = view === "list-compact"
  const isGrid = view.startsWith("grid")
  const rowPad = isCompact ? "py-1.5" : "py-2 sm:py-3"

  function toggleSort(key: SortKey) {
    if (sorting?.key === key) {
      if (sorting.direction === "asc") {
        setSorting({ key, direction: "desc" })
      } else {
        setSorting(null)
      }
    } else {
      setSorting({ key, direction: "asc" })
    }
  }

  function sortIcon(key: SortKey) {
    if (sorting?.key !== key) {
      return <ChevronsUpDownIcon className="size-4 opacity-30" />
    }
    return sorting.direction === "asc" ? (
      <ArrowUpIcon className="size-4 text-primary" />
    ) : (
      <ArrowDownIcon className="size-4 text-primary" />
    )
  }

  function toggleSelected(entry: RemoteFile) {
    const key = fullPath(entry)
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  // Simpfun updates the right-clicked row on mousedown.right, before the
  // contextmenu event fires, so the menu already knows which entry/selection
  // it applies to. Base UI forwards this handler onto the trigger element.
  function handleAreaContextMenu(event: React.MouseEvent) {
    if (event.button !== 2) return
    const target = event.target as HTMLElement
    const pathElement = target.closest("[data-file-path]")
    const key = pathElement?.getAttribute("data-file-path")
    const entry = key ? entries.find((item) => fullPath(item) === key) : undefined
    if (!entry) {
      setContextEntry(null)
      return
    }
    // Keep an existing multi-selection when right-clicking a selected row;
    // otherwise select just that row (mirrors handleAreaContextMenu in Simpfun).
    setSelected((current) =>
      current.has(fullPath(entry)) ? current : new Set([fullPath(entry)])
    )
    setContextEntry(entry)
  }

  const contextEntries = contextEntry
    ? selected.has(fullPath(contextEntry))
      ? entries.filter((entry) => selected.has(fullPath(entry)))
      : [contextEntry]
    : []

  function menuActionsFor(entry: RemoteFile) {
    return {
      onOpen: () => openEntry(entry),
      onEdit: () => editEntry(entry),
      onDownload: () => downloadOne(entry),
      onRename: () => openPrompt({ kind: "rename", entry }),
      onDuplicate: () => openPrompt({ kind: "duplicate", entry }),
      onMove: () => openPrompt({ kind: "move", entry }),
      onCopy: () => openPrompt({ kind: "copy", entry }),
      onDelete: () => openPrompt({ kind: "delete", entries: [entry] }),
    }
  }

  function toggleAll() {
    setSelected(() => {
      if (allSelected) return new Set()
      return new Set(entries.map(fullPath))
    })
  }

  function openPrompt(next: PromptState) {
    setPrompt(next)
    setPromptValue(
      next?.kind === "rename"
        ? next.entry.name
        : next?.kind === "duplicate"
          ? copyName(next.entry.name)
          : next?.kind === "move" || next?.kind === "copy"
            ? path
            : ""
    )
  }

  function submitPrompt() {
    if (!prompt) {
      return
    }

    if (prompt.kind === "mkdir" || prompt.kind === "newfile") {
      const name = promptValue.trim()
      if (!name) {
        return
      }
      action.mutate({
        kind: prompt.kind,
        path: joinPath(path, name),
      })
      return
    }

    if (prompt.kind === "rename") {
      const name = promptValue.trim()
      if (!name) {
        return
      }
      const from = fullPath(prompt.entry)
      action.mutate({
        kind: "rename",
        from,
        to: joinPath(parentPath(from), name),
      })
      return
    }

    if (prompt.kind === "duplicate") {
      const name = promptValue.trim()
      if (!name) {
        return
      }
      const from = fullPath(prompt.entry)
      action.mutate({
        kind: "copy",
        from,
        to: joinPath(parentPath(from), name),
      })
      return
    }

    if (prompt.kind === "move" || prompt.kind === "copy") {
      const destination = promptValue.trim() || "/"
      const targetDir = destination.startsWith("/")
        ? destination
        : `/${destination}`
      const from = fullPath(prompt.entry)
      const to = joinPath(targetDir, prompt.entry.name)
      if (from === to) {
        return
      }
      action.mutate({
        kind: prompt.kind === "copy" ? "copy" : "rename",
        from,
        to,
      })
      return
    }

    action.mutate({ kind: "delete", paths: prompt.entries.map(fullPath) })
  }

  function editEntry(entry: RemoteFile) {
    const key = fullPath(entry)
    if (getFileOpenPolicy(entry).kind !== "edit") {
      setBlockedPreview({ entry, path: key })
      setBlockedPreviewOpen(true)
      return
    }
    setEditing({ entry, path: key })
    setDraft("")
    setDirty(false)
  }

  function openEntry(entry: RemoteFile) {
    if (entry.isDir) {
      setPath(fullPath(entry))
    } else {
      editEntry(entry)
    }
  }

  function downloadFailed(cause: unknown) {
    toast.add({
      title: t("server.files.downloadFailed"),
      description: cause instanceof Error ? cause.message : undefined,
      type: "error",
    })
  }

  function downloadOne(entry: RemoteFile) {
    const key = fullPath(entry)
    void filesApi.download(uuid, key, entry.name).catch(downloadFailed)
  }

  async function downloadEntries(entriesToDownload: RemoteFile[]) {
    if (!entriesToDownload.length) return
    try {
      if (entriesToDownload.length === 1) {
        const only = entriesToDownload[0]
        await filesApi.download(uuid, fullPath(only), only.name)
        return
      }
      const name = `files-${entriesToDownload.length}.zip`
      await filesApi.downloadZip(
        uuid,
        entriesToDownload.map(fullPath),
        name
      )
    } catch (cause) {
      downloadFailed(cause)
    }
  }

  function handleDragEnter(event: React.DragEvent) {
    event.preventDefault()
    if (!event.dataTransfer.types.includes("Files")) return
    dragDepth.current += 1
    setDragging(true)
  }

  function handleDragLeave(event: React.DragEvent) {
    event.preventDefault()
    dragDepth.current -= 1
    if (dragDepth.current <= 0) {
      dragDepth.current = 0
      setDragging(false)
    }
  }

  function handleDrop(event: React.DragEvent) {
    event.preventDefault()
    dragDepth.current = 0
    setDragging(false)
    void uploadFiles(event.dataTransfer.files)
  }

  const promptTitle =
    prompt?.kind === "mkdir"
      ? t("server.files.newFolderTitle")
      : prompt?.kind === "newfile"
        ? t("server.files.newFileTitle")
        : prompt?.kind === "rename"
          ? t("server.files.renameTitle")
          : prompt?.kind === "move"
            ? t("server.files.moveTitle")
            : prompt?.kind === "copy"
              ? t("server.files.copyTitle")
              : prompt?.kind === "duplicate"
                ? t("server.files.duplicateTitle")
                : prompt?.kind === "delete"
                  ? t("server.files.deleteTitle")
                  : ""

  const promptDescription =
    prompt?.kind === "mkdir"
      ? t("server.files.newFolderDescription")
      : prompt?.kind === "newfile"
        ? t("server.files.newFileDescription")
        : prompt?.kind === "rename"
          ? t("server.files.renameDescription", { name: prompt.entry.name })
          : prompt?.kind === "move"
            ? t("server.files.moveDescription", { name: prompt.entry.name })
            : prompt?.kind === "copy"
              ? t("server.files.copyDescription", { name: prompt.entry.name })
              : prompt?.kind === "duplicate"
                ? t("server.files.duplicateDescription", {
                    name: prompt.entry.name,
                  })
                : prompt?.kind === "delete"
                  ? prompt.entries.length === 1
                    ? t("server.files.deleteDescription", {
                        name: prompt.entries[0]?.name ?? "",
                      })
                    : t("server.files.deleteSelectedDescription", {
                        count: prompt.entries.length,
                      })
                  : ""

  return (
    <div className="flex h-full min-h-[28rem] flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold tracking-tight">
          {t("server.files.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("server.files.description")}
        </p>
      </div>

      {actionError && (
        <Alert variant="destructive">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      )}

      <div
        className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-background ring-1 ring-foreground/10"
        onDragEnter={handleDragEnter}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="flex items-center justify-between gap-2 border-b bg-muted/20 p-2">
          <div className="flex min-w-0 items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              title={t("server.files.up")}
              aria-label={t("server.files.up")}
              disabled={path === "/"}
              onClick={() => setPath(parentPath(path))}
            >
              <ArrowUpIcon />
            </Button>
            <Breadcrumb
              ref={breadcrumbRef}
              className="min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <BreadcrumbList className="w-max flex-nowrap items-center gap-1 whitespace-nowrap">
                <BreadcrumbItem className="shrink-0">
                  {segments.length === 0 ? (
                    <BreadcrumbPage className={CRUMB_BOX}>
                      <HardDriveIcon className="size-3.5" />
                    </BreadcrumbPage>
                   ) : (
                       <BreadcrumbLink
                         render={
                           <Button
                             variant="ghost"
                             size="sm"
                             onClick={() => setPath("/")}
                           />
                         }
                       >
                        <HardDriveIcon className="size-3.5" />
                      </BreadcrumbLink>
                    )}
                </BreadcrumbItem>
                {segments.map((segment, index) => {
                  const segmentPath = "/" + segments.slice(0, index + 1).join("/")
                  const isLast = index === segments.length - 1
                  return (
                    <Fragment key={segmentPath}>
                      <BreadcrumbSeparator className="shrink-0">
                        <ChevronRightIcon />
                      </BreadcrumbSeparator>
                      <BreadcrumbItem className="shrink-0">
                        {isLast ? (
                         <BreadcrumbPage className={CRUMB_BOX}>
                           {segment}
                         </BreadcrumbPage>
                        ) : (
                          <BreadcrumbLink
                            render={
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setPath(segmentPath)}
                              />
                            }
                          >
                            {segment}
                          </BreadcrumbLink>
                        )}
                      </BreadcrumbItem>
                    </Fragment>
                  )
                })}
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <div className="relative hidden sm:block">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("server.files.search")}
                className="h-8 w-40 pr-8 pl-8 lg:w-56"
              />
               {query && (
                 <Button
                   variant="ghost"
                   size="icon-xs"
                   aria-label={t("common.cancel")}
                   className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground"
                   onClick={() => setQuery("")}
                 >
                   <XIcon className="size-3.5" />
                 </Button>
               )}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title={t("server.files.view")}
                    aria-label={t("server.files.view")}
                  />
                }
              >
                {VIEW_MODE_META[view].icon === "list" ? (
                  <ListIcon />
                ) : VIEW_MODE_META[view].icon === "list-compact" ? (
                  <ListCollapseIcon />
                ) : (
                  <LayoutGridIcon />
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-auto whitespace-nowrap">
                <DropdownMenuRadioGroup
                  value={view}
                  onValueChange={(value) => changeView(value as ViewMode)}
                >
                  {VIEW_MODES.map((mode) => (
                    <DropdownMenuRadioItem key={mode} value={mode}>
                      {VIEW_MODE_META[mode].icon === "list" ? (
                        <ListIcon />
                      ) : VIEW_MODE_META[mode].icon === "list-compact" ? (
                        <ListCollapseIcon />
                      ) : (
                        <LayoutGridIcon />
                      )}
                      {t(VIEW_MODE_META[mode].labelKey as any)}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
             <Separator
               orientation="vertical"
               className="mx-1 hidden h-6 sm:block"
             />
            <Button
              variant="ghost"
              size="icon-sm"
              title={t("server.files.refresh")}
              aria-label={t("server.files.refresh")}
              disabled={files.isFetching}
              onClick={() => void files.refetch()}
            >
              <RefreshCwIcon className={cn(files.isFetching && "animate-spin")} />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              title={t("server.files.newFolder")}
              aria-label={t("server.files.newFolder")}
              onClick={() => openPrompt({ kind: "mkdir" })}
            >
              <FolderPlusIcon />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              title={t("server.files.newFile")}
              aria-label={t("server.files.newFile")}
              onClick={() => openPrompt({ kind: "newfile" })}
            >
              <FilePlusIcon />
            </Button>
            <Button
              size="icon-sm"
              className="sm:hidden"
              title={uploading ? t("server.files.uploading") : t("server.files.upload")}
              aria-label={uploading ? t("server.files.uploading") : t("server.files.upload")}
              disabled={uploading}
              onClick={() => uploadInputRef.current?.click()}
            >
              {uploading ? <Spinner /> : <UploadIcon />}
            </Button>
            <Button
              size="sm"
              className="hidden sm:inline-flex"
              disabled={uploading}
              onClick={() => uploadInputRef.current?.click()}
            >
              {uploading ? <Spinner /> : <UploadIcon />}
              {uploading ? t("server.files.uploading") : t("server.files.upload")}
            </Button>
            <input
              ref={uploadInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(event) => void uploadFiles(event.target.files)}
            />
          </div>
        </div>

        <ContextMenu>
          <ContextMenuTrigger
            className="min-h-0 flex-1 overflow-auto"
            onMouseDown={handleAreaContextMenu}
          >
            {files.isLoading ? (
              <LoadingState />
            ) : files.isError ? (
              <ErrorState
                message={
                  files.error instanceof Error ? files.error.message : undefined
                }
                onRetry={() => void files.refetch()}
              />
            ) : entries.length === 0 ? (
              <EmptyState
                className="h-full border-0"
                title={query ? t("server.files.searchEmpty") : t("server.files.empty")}
              />
            ) : !isGrid ? (
              <Table className="min-w-max">
              <TableHeader className="sticky top-0 z-10 bg-muted/40 text-sm font-semibold text-foreground">
                <TableRow className="hover:bg-transparent">
                  <TableHead className={cn("w-10", rowPad)}>
                    <Checkbox
                      aria-label={t("server.files.selectAll")}
                      checked={allSelected}
                      indeterminate={someSelected}
                      onCheckedChange={toggleAll}
                    />
                  </TableHead>
                  <TableHead className={cn("min-w-0", rowPad)}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-1.5 gap-1 text-sm font-semibold"
                      onClick={() => toggleSort("name")}
                    >
                      {t("server.files.name")}
                      {sortIcon("name")}
                    </Button>
                  </TableHead>
                  <TableHead className={cn("w-24 text-right", rowPad)}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-auto flex gap-1 text-sm font-semibold"
                      onClick={() => toggleSort("size")}
                    >
                      {t("server.files.size")}
                      {sortIcon("size")}
                    </Button>
                  </TableHead>
                  <TableHead className={cn("hidden w-44 sm:table-cell", rowPad)}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-1.5 gap-1 text-sm font-semibold"
                      onClick={() => toggleSort("modified")}
                    >
                      {t("server.files.modified")}
                      {sortIcon("modified")}
                    </Button>
                  </TableHead>
                  <TableHead className={cn("w-10", rowPad)} />
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry) => {
                  const key = fullPath(entry)
                  const isSelected = selected.has(key)
                  return (
                    <TableRow
                      key={key}
                      data-file-path={key}
                      data-state={isSelected ? "selected" : undefined}
                      className="group text-sm"
                    >
                      <TableCell className={cn("w-10", rowPad)}>
                        <Checkbox
                          aria-label={t("server.files.select")}
                          checked={isSelected}
                          onCheckedChange={() => toggleSelected(entry)}
                        />
                      </TableCell>
                      <TableCell className={cn("min-w-0", rowPad)}>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="grid h-auto w-full grid-cols-[auto_1fr] items-center gap-3 justify-start text-left font-normal"
                          onClick={() => openEntry(entry)}
                        >
                          <span className="flex w-6 shrink-0 items-center justify-center">
                            <FileTypeIcon
                              entry={entry}
                              className={isCompact ? "size-5" : "size-5 sm:size-6"}
                            />
                          </span>
                          <span className="truncate font-medium text-sm group-hover:text-primary sm:text-base">
                            {entry.name}
                          </span>
                        </Button>
                      </TableCell>
                      <TableCell className={cn("w-24 text-right text-xs text-muted-foreground", rowPad)}>
                        {entry.isDir ? "—" : formatBytes(entry.size)}
                      </TableCell>
                      <TableCell className={cn("hidden w-44 text-xs text-muted-foreground sm:table-cell", rowPad)}>
                        {formatDateTime(entry.modified)}
                      </TableCell>
                      <TableCell className={cn("w-10", rowPad)}>
                        <div className="flex justify-center">
                          <RowActions
                            entry={entry}
                            t={t}
                            onEdit={() => editEntry(entry)}
                            onDownload={() => downloadOne(entry)}
                            onRename={() => openPrompt({ kind: "rename", entry })}
                            onDuplicate={() =>
                              openPrompt({ kind: "duplicate", entry })
                            }
                            onMove={() => openPrompt({ kind: "move", entry })}
                            onCopy={() => openPrompt({ kind: "copy", entry })}
                            onDelete={() => openPrompt({ kind: "delete", entries: [entry] })}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          ) : (
            <div
              className={cn(
                "grid gap-4 p-4 content-start",
                GRID_CLASSES[view as Exclude<ViewMode, "list" | "list-compact">]
              )}
            >
              {entries.map((entry) => {
                const key = fullPath(entry)
                const isSelected = selected.has(key)
                const gridSm = view === "grid-sm"
                return (
                  <Card
                    key={key}
                    data-file-path={key}
                    className={cn(
                      "group relative aspect-square cursor-pointer items-center justify-center gap-0 shadow-sm transition-all hover:ring-primary/50 hover:shadow-md",
                      gridSm ? "p-2 sm:p-3" : "p-3 sm:p-4",
                      isSelected && "bg-primary/5 ring-2 ring-primary"
                    )}
                    onClick={() => openEntry(entry)}
                  >
                    <div
                      className="absolute top-2 left-2 opacity-60 group-hover:opacity-100"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <Checkbox
                        aria-label={t("server.files.select")}
                        checked={isSelected}
                        onCheckedChange={() => toggleSelected(entry)}
                      />
                    </div>
                    <div
                      className="absolute top-1 right-1"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <RowActions
                        entry={entry}
                        t={t}
                        onEdit={() => editEntry(entry)}
                        onDownload={() => downloadOne(entry)}
                        onRename={() => openPrompt({ kind: "rename", entry })}
                        onDuplicate={() =>
                          openPrompt({ kind: "duplicate", entry })
                        }
                        onMove={() => openPrompt({ kind: "move", entry })}
                        onCopy={() => openPrompt({ kind: "copy", entry })}
                        onDelete={() => openPrompt({ kind: "delete", entries: [entry] })}
                      />
                    </div>
                    <FileTypeIcon
                      entry={entry}
                      className={cn(
                        "shrink-0 transition-transform group-hover:scale-110",
                        gridSm
                          ? "mb-1 size-8 sm:mb-2 sm:size-10"
                          : "mb-2 size-10 sm:mb-3 sm:size-12"
                      )}
                    />
                    <div className="w-full min-w-0 px-1 text-center">
                      <span
                        className={cn(
                          "block w-full truncate font-medium",
                          gridSm ? "text-[10px] sm:text-xs" : "text-xs sm:text-sm"
                        )}
                      >
                        {entry.name}
                      </span>
                      {!gridSm && (
                        <span className="mt-1 flex min-h-8 flex-col items-center justify-center gap-0.5 text-[10px] text-muted-foreground sm:text-[11px]">
                          {!entry.isDir && (
                            <span className="flex items-center gap-1">
                              <HardDriveIcon className="size-3 shrink-0" />
                              {formatBytes(entry.size)}
                            </span>
                          )}
                          <span>{formatDate(entry.modified)}</span>
                        </span>
                      )}
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
          </ContextMenuTrigger>
          <ContextMenuContent>
            {contextEntries.length > 0 ? (
              <>
                <ContextMenuItem
                  disabled={contextEntries.length !== 1}
                  onSelect={() => menuActionsFor(contextEntries[0]!).onOpen()}
                >
                  {contextEntry?.isDir ? <FolderIcon /> : <PencilIcon />}
                  {contextEntry?.isDir
                    ? t("server.files.open")
                    : t("server.files.edit")}
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem
                  disabled={contextEntries.length !== 1}
                  onSelect={() => menuActionsFor(contextEntry!).onDuplicate()}
                >
                  <CopyIcon />
                  {t("server.files.duplicate")}
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={contextEntries.length !== 1}
                  onSelect={() => menuActionsFor(contextEntry!).onRename()}
                >
                  <PencilIcon />
                  {t("server.files.rename")}
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={contextEntries.length !== 1}
                  onSelect={() => menuActionsFor(contextEntry!).onMove()}
                >
                  <FolderIcon />
                  {t("server.files.move")}
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={contextEntries.length !== 1}
                  onSelect={() => menuActionsFor(contextEntry!).onCopy()}
                >
                  <CopyIcon />
                  {t("server.files.copy")}
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem
                  disabled={contextEntries.length !== 1 || !!contextEntry?.isDir}
                  onSelect={() => menuActionsFor(contextEntry!).onDownload()}
                >
                  <DownloadIcon />
                  {t("server.files.download")}
                </ContextMenuItem>
                <ContextMenuItem
                  variant="destructive"
                  onSelect={() =>
                    openPrompt({ kind: "delete", entries: contextEntries })
                  }
                >
                  <Trash2Icon />
                  {contextEntries.length > 1
                    ? `${t("server.files.delete")} (${contextEntries.length})`
                    : t("server.files.delete")}
                </ContextMenuItem>
              </>
            ) : (
              <>
                <ContextMenuItem onSelect={() => openPrompt({ kind: "newfile" })}>
                  <FilePlusIcon />
                  {t("server.files.newFile")}
                </ContextMenuItem>
                <ContextMenuItem onSelect={() => openPrompt({ kind: "mkdir" })}>
                  <FolderPlusIcon />
                  {t("server.files.newFolder")}
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem
                  onSelect={() => uploadInputRef.current?.click()}
                >
                  <UploadIcon />
                  {t("server.files.upload")}
                </ContextMenuItem>
                <ContextMenuItem onSelect={() => void files.refetch()}>
                  <RefreshCwIcon />
                  {t("server.files.refresh")}
                </ContextMenuItem>
              </>
            )}
          </ContextMenuContent>
        </ContextMenu>

        {dragging && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-background/70 backdrop-blur-[2px]">
            <Card className="flex items-center gap-4 rounded-3xl border-2 border-dashed border-primary p-8 shadow-2xl">
              <div className="flex size-16 items-center justify-center rounded-full bg-primary/10">
                <UploadIcon className="size-8 animate-bounce text-primary" />
              </div>
              <p className="font-medium">{t("server.files.dropToUpload")}</p>
            </Card>
          </div>
        )}

        {selectedEntries.length > 0 &&
          createPortal(
            <div
              className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-2xl bg-background/95 px-3 py-2 shadow-xl ring-1 ring-foreground/10 backdrop-blur"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
            >
              <Badge variant="secondary" className="mr-1">
                {t("server.files.selectedCount", { count: selectedEntries.length })}
              </Badge>
              <Separator orientation="vertical" className="mx-1 h-6" />
              <Button
                variant="ghost"
                size="icon-sm"
                title={t("server.files.download")}
                onClick={() => void downloadEntries(selectedEntries)}
              >
                <DownloadIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                title={t("server.files.rename")}
                onClick={() =>
                  openPrompt({ kind: "rename", entry: selectedEntries[0]! })
                }
                disabled={selectedEntries.length !== 1}
              >
                <PencilIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                title={t("server.files.delete")}
                className="text-destructive"
                onClick={() => openPrompt({ kind: "delete", entries: selectedEntries })}
              >
                <Trash2Icon />
              </Button>
              <Separator orientation="vertical" className="mx-1 h-6" />
              <Button
                variant="ghost"
                size="icon-sm"
                title={t("server.files.clearSelection")}
                onClick={() => setSelected(new Set())}
              >
                <XIcon />
              </Button>
            </div>,
            document.body
          )}
      </div>

      <Dialog
        open={prompt !== null}
        onOpenChange={(open) => !open && setPrompt(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{promptTitle}</DialogTitle>
            <DialogDescription>{promptDescription}</DialogDescription>
          </DialogHeader>
          {prompt?.kind !== "delete" && (
            <Input
              autoFocus
              value={promptValue}
              placeholder={
                prompt?.kind === "move" || prompt?.kind === "copy"
                  ? t("server.files.destinationPlaceholder")
                  : t("server.files.namePlaceholder")
              }
              onChange={(event) => setPromptValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  submitPrompt()
                }
              }}
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPrompt(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant={prompt?.kind === "delete" ? "destructive" : "default"}
              disabled={
                action.isPending ||
                (prompt?.kind !== "delete" && !promptValue.trim())
              }
              onClick={submitPrompt}
            >
              {action.isPending && <Spinner />}
              {prompt?.kind === "delete"
                ? t("server.files.delete")
                : t("common.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={blockedPreviewOpen} onOpenChange={setBlockedPreviewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.files.noPreviewTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.files.noPreviewBody", {
                name: blockedPreview?.entry.name ?? "",
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBlockedPreviewOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={() => {
                if (!blockedPreview) return
                const entry = blockedPreview.entry
                setBlockedPreviewOpen(false)
                downloadOne(entry)
              }}
            >
              <DownloadIcon />
              {t("server.files.download")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Drawer
        open={editing !== null}
        swipeDirection="right"
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null)
            setDirty(false)
          }
        }}
      >
        <DrawerContent className="data-[swipe-axis=x]:w-full! data-[swipe-axis=x]:sm:w-3xl! data-[swipe-direction=right]:rounded-none! data-[swipe-direction=right]:border-l! rounded-none border-0">
          <DrawerHeader className="shrink-0 gap-2 border-b p-3 md:p-4">
            <div className="flex items-center justify-between gap-2">
              <DrawerTitle className="flex min-w-0 items-center gap-2">
                <span className="truncate">{editing?.entry.name}</span>
                {dirty && (
                  <Badge variant="secondary">{t("server.files.unsaved")}</Badge>
                )}
              </DrawerTitle>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("common.close")}
                onClick={() => {
                  setEditing(null)
                  setDirty(false)
                }}
              >
                <XIcon />
              </Button>
            </div>
            <DrawerDescription className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center md:justify-between">
              <span className="truncate font-mono text-xs">{editing?.path}</span>
              <div className="flex items-center gap-2">
                <ToggleGroup
                  variant="outline"
                  size="sm"
                  spacing={0}
                  value={[editorSettings.activeEditor]}
                  onValueChange={(next) => {
                    if (next[0]) {
                      editorSettings.setActiveEditor(
                        next[0] as typeof editorSettings.activeEditor
                      )
                    }
                  }}
                >
                  <ToggleGroupItem value="codemirror" className="text-xs">
                    CodeMirror
                  </ToggleGroupItem>
                  <ToggleGroupItem value="monaco" className="text-xs">
                    Monaco
                  </ToggleGroupItem>
                </ToggleGroup>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        onClick={() => setSettingsOpen(true)}
                      />
                    }
                  >
                    <Settings2Icon className="size-3.5" />
                    <span className="sr-only">
                      {t("server.files.editorSettings.title")}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    {t("server.files.editorSettings.title")}
                  </TooltipContent>
                </Tooltip>
              </div>
            </DrawerDescription>
          </DrawerHeader>

          <div
            data-base-ui-swipe-ignore
            className="min-h-0 flex-1 overflow-hidden"
          >
            {content.isLoading || (editing && loadedPath !== editing.path) ? (
              <LoadingState />
            ) : content.isError ? (
              <div className="p-4">
                <ErrorState
                  message={
                    content.error instanceof Error
                      ? content.error.message
                      : undefined
                  }
                  onRetry={() => void content.refetch()}
                />
              </div>
            ) : (
              editing &&
              content.isSuccess &&
              loadedPath === editing.path && (
                editorSettings.activeEditor === "monaco" ? (
                  <Suspense fallback={<LoadingState />}>
                    <MonacoEditor
                      key={editing.path}
                      value={draft}
                      fileName={editing.entry.name}
                      isDark={isDark}
                      settings={editorSettings.monaco}
                      onChange={(value) => {
                        setDraft(value)
                        setDirty(true)
                      }}
                    />
                  </Suspense>
                ) : (
                  <CodeEditor
                    key={editing.path}
                    value={draft}
                    fileName={editing.entry.name}
                    isDark={isDark}
                    settings={editorSettings.codemirror}
                    onChange={(value) => {
                      setDraft(value)
                      setDirty(true)
                    }}
                  />
                )
              )
            )}
          </div>

          <DrawerFooter className="flex-row items-center justify-end gap-2 border-t p-3 md:p-4">
            <Button
              variant="outline"
              onClick={() => {
                setEditing(null)
                setDirty(false)
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!dirty || save.isPending || content.isLoading}
              onClick={() => save.mutate()}
            >
              {save.isPending && <Spinner />}
              {t("common.save")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <EditorSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
      />
    </div>
  )
}

function RowActions({
  entry,
  t,
  onEdit,
  onDownload,
  onRename,
  onDuplicate,
  onMove,
  onCopy,
  onDelete,
}: {
  entry: RemoteFile
  t: TFunction<"translation">
  onEdit: () => void
  onDownload: () => void
  onRename: () => void
  onDuplicate: () => void
  onMove: () => void
  onCopy: () => void
  onDelete: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-sm" />}
      >
        <MoreHorizontalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {!entry.isDir && (
          <>
            <DropdownMenuItem onClick={onEdit}>
              <PencilIcon />
              {t("server.files.edit")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onDownload}>
              <DownloadIcon />
              {t("server.files.download")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem onClick={onRename}>
          <PencilIcon />
          {t("server.files.rename")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onDuplicate}>
          <CopyIcon />
          {t("server.files.duplicate")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onMove}>
          <FolderIcon />
          {t("server.files.move")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onCopy}>
          <CopyIcon />
          {t("server.files.copy")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          <Trash2Icon />
          {t("server.files.delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
