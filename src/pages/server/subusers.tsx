import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import { MoreHorizontalIcon, RefreshCwIcon, Trash2Icon, UserPlusIcon } from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import type { MessageKey } from "@/i18n/messages"
import { serversApi } from "@/lib/api/servers"
import type { Subuser } from "@/lib/api/types"
import { formatDate } from "@/lib/format"

const PRESETS: Record<string, string[]> = {
  viewer: [
    "server.view",
    "console.read",
    "files.read",
    "schedule.read",
    "snapshot.read",
  ],
  operator: [
    "server.view",
    "server.power",
    "console.read",
    "console.write",
    "files.read",
    "schedule.read",
    "snapshot.read",
  ],
  maintainer: [
    "server.view",
    "server.power",
    "console.read",
    "console.write",
    "files.read",
    "files.write",
    "files.delete",
    "schedule.read",
    "schedule.write",
    "snapshot.read",
    "snapshot.create",
  ],
}

const PERMISSIONS: { key: string; labelKey: MessageKey }[] = [
  { key: "server.view", labelKey: "server.subusers.perm.view" },
  { key: "server.power", labelKey: "server.subusers.perm.power" },
  { key: "console.read", labelKey: "server.subusers.perm.consoleRead" },
  { key: "console.write", labelKey: "server.subusers.perm.consoleWrite" },
  { key: "files.read", labelKey: "server.subusers.perm.filesRead" },
  { key: "files.write", labelKey: "server.subusers.perm.filesWrite" },
  { key: "files.delete", labelKey: "server.subusers.perm.filesDelete" },
  { key: "schedule.read", labelKey: "server.subusers.perm.scheduleRead" },
  { key: "schedule.write", labelKey: "server.subusers.perm.scheduleWrite" },
  { key: "database.read", labelKey: "server.subusers.perm.databaseRead" },
  { key: "database.write", labelKey: "server.subusers.perm.databaseWrite" },
  { key: "ai.access", labelKey: "server.subusers.perm.ai" },
  { key: "snapshot.read", labelKey: "server.subusers.perm.snapshotRead" },
  { key: "snapshot.create", labelKey: "server.subusers.perm.snapshotCreate" },
  { key: "server.config", labelKey: "server.subusers.perm.config" },
  { key: "server.network", labelKey: "server.subusers.perm.network" },
  { key: "server.subusers", labelKey: "server.subusers.perm.subusers" },
]

function presetOf(permissions: string[]) {
  for (const [key, preset] of Object.entries(PRESETS)) {
    if (
      preset.length === permissions.length &&
      preset.every((permission) => permissions.includes(permission))
    ) {
      return key
    }
  }
  return "custom"
}

type Editor = { mode: "add" } | { mode: "edit"; subuser: Subuser } | null

export function ServerSubusersPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const [editor, setEditor] = useState<Editor>(null)
  const [username, setUsername] = useState("")
  const [permissions, setPermissions] = useState<string[]>(PRESETS.viewer)
  const [removing, setRemoving] = useState<Subuser | null>(null)
  const [error, setError] = useState<string | null>(null)

  const subusers = useQuery({
    queryKey: ["server", uuid, "subusers"],
    queryFn: () => serversApi.subusers(uuid),
    enabled: Boolean(uuid),
  })

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["server", uuid, "subusers"] })

  const onError = (cause: unknown) =>
    setError(cause instanceof Error ? cause.message : t("error.generic"))

  const add = useMutation({
    mutationFn: () =>
      serversApi.addSubuser(uuid, username.trim(), permissions),
    onSuccess: () => {
      setEditor(null)
      setError(null)
      void invalidate()
    },
    onError,
  })

  const update = useMutation({
    mutationFn: ({ id }: { id: string }) =>
      serversApi.updateSubuser(uuid, id, permissions),
    onSuccess: () => {
      setEditor(null)
      setError(null)
      void invalidate()
    },
    onError,
  })

  const remove = useMutation({
    mutationFn: (id: string) => serversApi.removeSubuser(uuid, id),
    onSuccess: () => {
      setRemoving(null)
      setError(null)
      void invalidate()
    },
    onError,
  })

  function openAdd() {
    setUsername("")
    setPermissions(PRESETS.viewer)
    setError(null)
    setEditor({ mode: "add" })
  }

  function openEdit(subuser: Subuser) {
    setUsername(subuser.username)
    setPermissions(subuser.permissions ?? [])
    setError(null)
    setEditor({ mode: "edit", subuser })
  }

  function togglePermission(key: string, checked: boolean) {
    setPermissions((current) =>
      checked
        ? [...new Set([...current, key])]
        : current.filter((permission) => permission !== key)
    )
  }

  function submit() {
    if (!editor) {
      return
    }
    if (editor.mode === "add") {
      if (!username.trim() || permissions.length === 0) {
        return
      }
      add.mutate()
    } else {
      update.mutate({ id: editor.subuser.id })
    }
  }

  const rows = subusers.data?.results ?? []
  const pending = add.isPending || update.isPending

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.subusers.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.subusers.description")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={subusers.isFetching}
            onClick={() => void subusers.refetch()}
          >
            {subusers.isFetching ? <Spinner /> : <RefreshCwIcon />}
            {t("common.refresh")}
          </Button>
          <Button size="sm" onClick={openAdd}>
            <UserPlusIcon />
            {t("server.subusers.add")}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {subusers.isLoading ? (
        <LoadingState />
      ) : subusers.isError ? (
        <ErrorState
          message={
            subusers.error instanceof Error ? subusers.error.message : undefined
          }
          onRetry={() => void subusers.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState title={t("server.subusers.empty")} />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("server.subusers.username")}</TableHead>
                <TableHead className="w-32">{t("server.subusers.roleLabel")}</TableHead>
                <TableHead className="hidden w-36 sm:table-cell">
                  {t("server.subusers.joined")}
                </TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((subuser) => (
                <TableRow key={subuser.id}>
                  <TableCell className="font-medium">{subuser.username}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {t(`server.subusers.role.${presetOf(subuser.permissions ?? [])}` as MessageKey)}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">
                    {formatDate(subuser.createdAt)}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={<Button variant="ghost" size="icon-sm" />}
                      >
                        <MoreHorizontalIcon />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(subuser)}>
                          {t("server.subusers.edit")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setRemoving(subuser)}
                        >
                          <Trash2Icon />
                          {t("server.subusers.remove")}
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
        open={editor !== null}
        onOpenChange={(open) => !open && setEditor(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editor?.mode === "add"
                ? t("server.subusers.addTitle")
                : t("server.subusers.editTitle")}
            </DialogTitle>
            <DialogDescription>
              {t("server.subusers.dialogHint")}
            </DialogDescription>
          </DialogHeader>

          {editor?.mode === "add" && (
            <Input
              autoFocus
              value={username}
              placeholder={t("server.subusers.usernamePlaceholder")}
              onChange={(event) => setUsername(event.target.value)}
            />
          )}

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">
              {t("server.subusers.roleLabel")}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(["viewer", "operator", "maintainer"] as const).map((preset) => (
                <Button
                  key={preset}
                  size="sm"
                  variant={
                    presetOf(permissions) === preset ? "default" : "outline"
                  }
                  onClick={() => setPermissions(PRESETS[preset])}
                >
                  {t(`server.subusers.role.${preset}`)}
                </Button>
              ))}
              <Badge variant="secondary" className="self-center">
                {t(
                  `server.subusers.role.${presetOf(permissions)}` as MessageKey
                )}
              </Badge>
            </div>
          </div>

          <div className="grid max-h-60 grid-cols-1 gap-2 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
            {PERMISSIONS.map((permission) => (
              <label
                key={permission.key}
                className="flex items-center gap-2 text-sm"
              >
                <Checkbox
                  checked={permissions.includes(permission.key)}
                  onCheckedChange={(checked) =>
                    togglePermission(permission.key, checked === true)
                  }
                />
                {t(permission.labelKey)}
              </label>
            ))}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditor(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={
                pending ||
                permissions.length === 0 ||
                (editor?.mode === "add" && !username.trim())
              }
              onClick={submit}
            >
              {pending && <Spinner />}
              {t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.subusers.removeTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.subusers.removeDescription", {
                name: removing?.username ?? "",
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoving(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => removing && remove.mutate(removing.id)}
            >
              {remove.isPending && <Spinner />}
              {t("server.subusers.remove")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
