import { Fragment, useEffect, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams, useSearch } from "@tanstack/react-router"
import {
  ChevronRightIcon,
  DownloadIcon,
  FileIcon,
  FolderIcon,
  FolderPlusIcon,
  MoreHorizontalIcon,
  PencilIcon,
  RefreshCwIcon,
  Trash2Icon,
  UploadIcon,
  ArrowUpIcon,
} from "lucide-react"

import { CodeEditor } from "@/components/code-editor"
import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { useTheme } from "@/components/theme-provider"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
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
import { formatBytes, formatDateTime } from "@/lib/format"

type PromptState =
  | { kind: "mkdir" }
  | { kind: "rename"; entry: RemoteFile }
  | { kind: "move"; entry: RemoteFile }
  | { kind: "copy"; entry: RemoteFile }
  | { kind: "delete"; entry: RemoteFile }
  | null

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
  const openedFromQuery = useRef(false)

  const [path, setPath] = useState(() => search.path || "/")
  const [prompt, setPrompt] = useState<PromptState>(null)
  const [promptValue, setPromptValue] = useState("")
  const [editing, setEditing] = useState<{
    entry: RemoteFile
    path: string
  } | null>(null)
  const [draft, setDraft] = useState("")
  const [dirty, setDirty] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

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
    openedFromQuery.current = true
    const filePath = joinPath(search.path || "/", search.open)
    setEditing({
      entry: {
        name: search.open,
        path: filePath,
        isDir: false,
        size: 0,
      },
      path: filePath,
    })
  }, [search.open, search.path, uuid])

  useEffect(() => {
    if (editing && content.data !== undefined) {
      setDraft(content.data)
      setDirty(false)
    }
  }, [content.data, editing])

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["server", uuid, "files"] })

  const action = useMutation({
    mutationFn: async (
      payload:
        | { kind: "mkdir"; path: string }
        | { kind: "rename"; from: string; to: string }
        | { kind: "copy"; from: string; to: string }
        | { kind: "delete"; paths: string[] }
    ) => {
      if (payload.kind === "mkdir") {
        return filesApi.mkdir(uuid, payload.path)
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
    },
    onError: (cause) =>
      setActionError(
        cause instanceof Error ? cause.message : t("error.generic")
      ),
  })

  async function uploadFiles(list: FileList | null) {
    if (!list?.length) {
      return
    }

    setUploading(true)
    setActionError(null)
    try {
      for (const file of Array.from(list)) {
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
  const entries = [...(files.data ?? [])].sort((a, b) =>
    a.isDir === b.isDir ? a.name.localeCompare(b.name) : a.isDir ? -1 : 1
  )

  const fullPath = (entry: RemoteFile) =>
    entry.path?.startsWith("/") ? entry.path : joinPath(path, entry.name)

  function openPrompt(next: PromptState) {
    setPrompt(next)
    setPromptValue(
      next?.kind === "rename"
        ? next.entry.name
        : next?.kind === "move" || next?.kind === "copy"
          ? path
          : ""
    )
  }

  function submitPrompt() {
    if (!prompt) {
      return
    }

    if (prompt.kind === "mkdir") {
      const name = promptValue.trim()
      if (!name) {
        return
      }
      action.mutate({ kind: "mkdir", path: joinPath(path, name) })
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

    action.mutate({ kind: "delete", paths: [fullPath(prompt.entry)] })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold tracking-tight">
          {t("server.files.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("server.files.description")}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setPath(parentPath(path))}
          disabled={path === "/"}
        >
          <ArrowUpIcon />
          {t("server.files.up")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void files.refetch()}
        >
          <RefreshCwIcon />
          {t("server.files.refresh")}
        </Button>
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => openPrompt({ kind: "mkdir" })}
          >
            <FolderPlusIcon />
            {t("server.files.newFolder")}
          </Button>
          <Button
            size="sm"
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

      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            {segments.length === 0 ? (
              <BreadcrumbPage>/</BreadcrumbPage>
            ) : (
              <button
                type="button"
                className="transition-colors hover:text-foreground"
                onClick={() => setPath("/")}
              >
                /
              </button>
            )}
          </BreadcrumbItem>
          {segments.map((segment, index) => {
            const segmentPath = "/" + segments.slice(0, index + 1).join("/")
            const isLast = index === segments.length - 1
            return (
              <Fragment key={segmentPath}>
                <BreadcrumbSeparator>
                  <ChevronRightIcon />
                </BreadcrumbSeparator>
                <BreadcrumbItem>
                  {isLast ? (
                    <BreadcrumbPage>{segment}</BreadcrumbPage>
                  ) : (
                    <button
                      type="button"
                      className="transition-colors hover:text-foreground"
                      onClick={() => setPath(segmentPath)}
                    >
                      {segment}
                    </button>
                  )}
                </BreadcrumbItem>
              </Fragment>
            )
          })}
        </BreadcrumbList>
      </Breadcrumb>

      {actionError && (
        <Alert variant="destructive">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      )}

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
        <EmptyState title={t("server.files.empty")} />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("server.files.name")}</TableHead>
                <TableHead className="w-24">{t("server.files.size")}</TableHead>
                <TableHead className="hidden w-44 sm:table-cell">
                  {t("server.files.modified")}
                </TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => (
                <TableRow key={entry.name}>
                  <TableCell className="max-w-0">
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 truncate text-left hover:underline"
                      onClick={() => {
                        if (entry.isDir) {
                          setPath(fullPath(entry))
                        } else {
                          setEditing({ entry, path: fullPath(entry) })
                          setDraft("")
                          setDirty(false)
                        }
                      }}
                    >
                      {entry.isDir ? (
                        <FolderIcon className="size-4 shrink-0 text-primary" />
                      ) : (
                        <FileIcon className="size-4 shrink-0 text-muted-foreground" />
                      )}
                      <span className="truncate">{entry.name}</span>
                    </button>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {entry.isDir ? "—" : formatBytes(entry.size)}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">
                    {formatDateTime(entry.modified)}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={<Button variant="ghost" size="icon-sm" />}
                      >
                        <MoreHorizontalIcon />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {!entry.isDir && (
                          <>
                            <DropdownMenuItem
                              onClick={() =>
                                setEditing({ entry, path: fullPath(entry) })
                              }
                            >
                              <PencilIcon />
                              {t("server.files.edit")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                void filesApi.download(
                                  uuid,
                                  fullPath(entry),
                                  entry.name
                                )
                              }
                            >
                              <DownloadIcon />
                              {t("server.files.download")}
                            </DropdownMenuItem>
                          </>
                        )}
                        <DropdownMenuItem
                          onClick={() => openPrompt({ kind: "rename", entry })}
                        >
                          <PencilIcon />
                          {t("server.files.rename")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => openPrompt({ kind: "move", entry })}
                        >
                          <FolderIcon />
                          {t("server.files.move")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => openPrompt({ kind: "copy", entry })}
                        >
                          <DownloadIcon />
                          {t("server.files.copy")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => openPrompt({ kind: "delete", entry })}
                        >
                          <Trash2Icon />
                          {t("server.files.delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog
        open={prompt !== null}
        onOpenChange={(open) => !open && setPrompt(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {prompt?.kind === "mkdir"
                ? t("server.files.newFolderTitle")
                : prompt?.kind === "rename"
                  ? t("server.files.renameTitle")
                  : prompt?.kind === "move"
                    ? t("server.files.moveTitle")
                    : prompt?.kind === "copy"
                      ? t("server.files.copyTitle")
                      : t("server.files.deleteTitle")}
            </DialogTitle>
            <DialogDescription>
              {prompt?.kind === "mkdir"
                ? t("server.files.newFolderDescription")
                : prompt?.kind === "rename"
                  ? t("server.files.renameDescription", {
                      name: prompt.entry.name,
                    })
                  : prompt?.kind === "move"
                    ? t("server.files.moveDescription", {
                        name: prompt.entry.name,
                      })
                    : prompt?.kind === "copy"
                      ? t("server.files.copyDescription", {
                          name: prompt.entry.name,
                        })
                      : t("server.files.deleteDescription", {
                          name:
                            prompt?.kind === "delete" ? prompt.entry.name : "",
                        })}
            </DialogDescription>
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

      <Sheet
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null)
            setDirty(false)
          }
        }}
      >
        <SheetContent className="w-full sm:max-w-3xl!">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 pr-8">
              <span className="truncate">{editing?.entry.name}</span>
              {dirty && (
                <Badge variant="secondary">{t("server.files.unsaved")}</Badge>
              )}
            </SheetTitle>
            <SheetDescription className="truncate font-mono text-xs">
              {editing?.path}
            </SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 overflow-hidden border-y">
            {content.isLoading ? (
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
              content.isSuccess && (
                <CodeEditor
                  key={editing.path}
                  value={draft}
                  fileName={editing.entry.name}
                  isDark={isDark}
                  onChange={(value) => {
                    setDraft(value)
                    setDirty(true)
                  }}
                />
              )
            )}
          </div>

          <SheetFooter className="flex-row justify-end">
            <Button variant="outline" onClick={() => setEditing(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!dirty || save.isPending || content.isLoading}
              onClick={() => save.mutate()}
            >
              {save.isPending && <Spinner />}
              {t("common.save")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
