import { useEffect, useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  ChevronRightIcon,
  CircleAlertIcon,
  EyeIcon,
  InfoIcon,
  KeyIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
  WrenchIcon,
} from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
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
import { toast } from "@/components/ui/toast"
import { useI18n, type MessageKey } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type { Subuser } from "@/lib/api/types"
import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"

type PermDef = { key: string; group: string; labelKey: MessageKey }

// Permission keys match the backend/server-detail contract.
const PERMISSION_DEFS: PermDef[] = [
  { key: "server.view", group: "Server", labelKey: "server.subusers.perm.view" },
  { key: "server.power", group: "Server", labelKey: "server.subusers.perm.power" },
  { key: "server.network", group: "Management", labelKey: "server.subusers.perm.network" },
  { key: "server.update", group: "Management", labelKey: "server.subusers.perm.update" },
  { key: "console.read", group: "Console", labelKey: "server.subusers.perm.consoleRead" },
  { key: "console.write", group: "Console", labelKey: "server.subusers.perm.consoleWrite" },
  { key: "terminal.access", group: "Console", labelKey: "server.subusers.perm.terminalAccess" },
  { key: "files.read", group: "Files", labelKey: "server.subusers.perm.filesRead" },
  { key: "files.write", group: "Files", labelKey: "server.subusers.perm.filesWrite" },
  { key: "files.delete", group: "Files", labelKey: "server.subusers.perm.filesDelete" },
  { key: "schedule.read", group: "Schedules", labelKey: "server.subusers.perm.scheduleRead" },
  { key: "schedule.write", group: "Schedules", labelKey: "server.subusers.perm.scheduleWrite" },
  { key: "database.read", group: "Database", labelKey: "server.subusers.perm.databaseRead" },
  { key: "database.write", group: "Database", labelKey: "server.subusers.perm.databaseWrite" },
  { key: "ai.use", group: "AI", labelKey: "server.subusers.perm.aiUse" },
  { key: "ai.approve", group: "AI", labelKey: "server.subusers.perm.aiApprove" },
  { key: "snapshot.read", group: "Snapshots", labelKey: "server.subusers.perm.snapshotRead" },
  { key: "snapshot.create", group: "Snapshots", labelKey: "server.subusers.perm.snapshotCreate" },
]

const PERMISSION_ORDER = new Map(PERMISSION_DEFS.map((def, index) => [def.key, index]))
const GROUP_ORDER = [
  "Server",
  "Management",
  "Console",
  "Files",
  "Schedules",
  "Database",
  "AI",
  "Snapshots",
]

// Write/delete permissions imply their read counterpart.
const PERMISSION_DEPS: Record<string, string[]> = {
  "console.write": ["console.read"],
  "files.write": ["files.read"],
  "files.delete": ["files.read"],
  "schedule.write": ["schedule.read"],
  "database.write": ["database.read"],
  "ai.approve": ["ai.use"],
  "snapshot.create": ["snapshot.read"],
  "snapshot.rollback": ["snapshot.read"],
}

const HIGH_RISK = new Set([
  "server.update",
  "files.write",
  "files.delete",
  "schedule.write",
  "database.write",
  "ai.approve",
])

const PRESETS: Record<string, string[]> = {
  viewer: ["server.view", "console.read", "files.read", "schedule.read", "snapshot.read"],
  operator: ["server.view", "server.power", "console.read", "console.write"],
  maintainer: [
    "server.view",
    "server.power",
    "console.read",
    "console.write",
    "files.read",
    "files.write",
    "schedule.read",
    "schedule.write",
    "snapshot.read",
    "snapshot.create",
  ],
}

const ROLE_KEYS = ["viewer", "operator", "maintainer", "custom"] as const
const ROLE_ICONS: Record<string, typeof EyeIcon> = {
  viewer: EyeIcon,
  operator: WrenchIcon,
  maintainer: ShieldCheckIcon,
  custom: KeyIcon,
}

type Editor = { mode: "add" } | { mode: "edit"; subuser: Subuser } | null
type RiskFilter = "all" | "high" | "low"

function readExpertMode() {
  try {
    const stored = localStorage.getItem("ui")
    return Boolean(stored ? JSON.parse(stored)?.expertMode : false)
  } catch {
    return false
  }
}

function cap(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function sortPerms(keys: string[]) {
  return [...keys].sort((a, b) => {
    const ia = PERMISSION_ORDER.get(a) ?? Number.MAX_SAFE_INTEGER
    const ib = PERMISSION_ORDER.get(b) ?? Number.MAX_SAFE_INTEGER
    return ia !== ib ? ia - ib : a.localeCompare(b)
  })
}

function presetOf(permissions: string[]) {
  const set = new Set(permissions)
  for (const [key, preset] of Object.entries(PRESETS)) {
    if (preset.length === set.size && preset.every((permission) => set.has(permission))) {
      return key
    }
  }
  return "custom"
}

function countHigh(permissions: string[]) {
  return permissions.filter((permission) => HIGH_RISK.has(permission)).length
}

function avatarStyle(username: string) {
  const hues = [210, 160, 280, 20, 330, 100, 250, 45]
  let hash = 0
  for (let index = 0; index < username.length; index += 1) {
    hash = (hash * 31 + username.charCodeAt(index)) % 997
  }
  const hue = hues[hash % hues.length]
  return {
    background: `hsla(${hue}, 70%, 55%, 0.16)`,
    color: `hsl(${hue}, 65%, 58%)`,
  }
}

function initial(username: string) {
  return (username || "?").slice(0, 1).toUpperCase()
}

export function ServerSubusersPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()

  const [editor, setEditor] = useState<Editor>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [username, setUsername] = useState("")
  const [permissions, setPermissions] = useState<string[]>(PRESETS.viewer)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [detail, setDetail] = useState<Subuser | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [removing, setRemoving] = useState<Subuser | null>(null)
  const [removingOpen, setRemovingOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("all")
  const [permFilter, setPermFilter] = useState("all")
  const [expertMode, setExpertMode] = useState(readExpertMode)

  useEffect(() => {
    const onExpertMode = (event: Event) => {
      setExpertMode((event as CustomEvent<boolean>).detail === true)
    }
    window.addEventListener("cubedock:expert-mode", onExpertMode)
    return () => window.removeEventListener("cubedock:expert-mode", onExpertMode)
  }, [])

  const subusers = useQuery({
    queryKey: ["server", uuid, "subusers"],
    queryFn: () => serversApi.subusers(uuid),
    enabled: Boolean(uuid),
  })

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["server", uuid, "subusers"] })

  const errorMessage = (cause: unknown, fallback: MessageKey) =>
    cause instanceof Error && cause.message ? cause.message : t(fallback)

  const add = useMutation({
    mutationFn: () => serversApi.addSubuser(uuid, username.trim(), permissions),
    onSuccess: () => {
      toast.add({ title: t("server.subusersPage.memberAdded"), type: "success" })
      setEditorOpen(false)
      setConfirmOpen(false)
      void invalidate()
    },
    onError: (cause) => toast.add({ title: errorMessage(cause, "server.subusersPage.saveFailed"), type: "error" }),
  })

  const update = useMutation({
    mutationFn: ({ id }: { id: string }) => serversApi.updateSubuser(uuid, id, permissions),
    onSuccess: () => {
      toast.add({ title: t("server.subusersPage.memberUpdated"), type: "success" })
      setEditorOpen(false)
      setConfirmOpen(false)
      void invalidate()
    },
    onError: (cause) => toast.add({ title: errorMessage(cause, "server.subusersPage.saveFailed"), type: "error" }),
  })

  const remove = useMutation({
    mutationFn: (id: string) => serversApi.removeSubuser(uuid, id),
    onSuccess: () => {
      toast.add({ title: t("server.subusersPage.memberRemoved"), type: "success" })
      setRemovingOpen(false)
      setDetailOpen(false)
      void invalidate()
    },
    onError: (cause) => toast.add({ title: errorMessage(cause, "server.subusersPage.removeFailed"), type: "error" }),
  })

  const rows = subusers.data?.results ?? []
  const pending = add.isPending || update.isPending

  const filteredRows = useMemo(
    () =>
      rows.filter((row) => {
        if (search && !row.username.toLowerCase().includes(search.toLowerCase())) return false
        const high = countHigh(row.permissions ?? [])
        if (riskFilter === "high" && high === 0) return false
        if (riskFilter === "low" && high > 0) return false
        if (permFilter !== "all" && !(row.permissions ?? []).includes(permFilter)) return false
        return true
      }),
    [rows, search, riskFilter, permFilter]
  )

  const highRiskCount = rows.filter((row) => countHigh(row.permissions ?? []) > 0).length
  const groupedPermissions = useMemo(() => {
    const groups: Record<string, PermDef[]> = {}
    for (const def of PERMISSION_DEFS) {
      ;(groups[def.group] ||= []).push(def)
    }
    return GROUP_ORDER.filter((group) => groups[group]).map((group) => ({
      group,
      defs: groups[group],
    }))
  }, [])

  const roleLabel = (key: string) => t(`server.subusersPage.role${cap(key)}` as MessageKey)
  const roleDesc = (key: string) => t(`server.subusersPage.role${cap(key)}Desc` as MessageKey)
  const groupLabel = (group: string) => t(`server.permissionGroups.${group}` as MessageKey)
  const permissionLabel = (key: string) => {
    const def = PERMISSION_DEFS.find((item) => item.key === key)
    return def ? t(def.labelKey) : key
  }
  const originalPermissions = editor?.mode === "edit" ? editor.subuser.permissions ?? [] : []
  const addedPermissions = permissions.filter((key) => !originalPermissions.includes(key))
  const removedPermissions = originalPermissions.filter((key) => !permissions.includes(key))
  const highRiskPermissions = permissions.filter((key) => HIGH_RISK.has(key))
  const currentRole = presetOf(permissions)

  const confirmFacts: {
    icon: typeof EyeIcon
    primary?: string
    secondary: string
    tone?: "warning"
    wide?: boolean
    keys?: string[]
  }[] = [
    {
      icon: ShieldCheckIcon,
      primary: roleLabel(currentRole),
      secondary: t("server.subusersPage.role"),
    },
    {
      icon: PencilIcon,
      primary: editor?.mode === "edit"
        ? t("server.subusersPage.modeEdit")
        : t("server.subusersPage.modeAdd"),
      secondary: t("server.subusersPage.action"),
    },
    {
      icon: KeyIcon,
      primary: String(permissions.length),
      secondary: t("server.subusersPage.permissionCount"),
    },
    {
      icon: CircleAlertIcon,
      primary: String(highRiskPermissions.length),
      secondary: t("server.subusersPage.highRiskPermissions"),
      tone: highRiskPermissions.length ? "warning" : undefined,
    },
    ...(highRiskPermissions.length
      ? [{
          icon: CircleAlertIcon,
          keys: sortPerms(highRiskPermissions),
          secondary: t("server.subusersPage.highRiskList"),
          tone: "warning" as const,
          wide: true,
        }]
      : []),
    ...(addedPermissions.length
      ? [{
          icon: PlusIcon,
          keys: sortPerms(addedPermissions),
          secondary: t("server.subusersPage.addedPermissions"),
          wide: true,
        }]
      : []),
    ...(removedPermissions.length
      ? [{
          icon: Trash2Icon,
          keys: sortPerms(removedPermissions),
          secondary: t("server.subusersPage.removedPermissions"),
          wide: true,
        }]
      : []),
  ]

  function openAdd() {
    setUsername("")
    setPermissions(sortPerms(PRESETS.viewer))
    setConfirmOpen(false)
    setEditor({ mode: "add" })
    setEditorOpen(true)
  }

  function openEdit(subuser: Subuser) {
    setUsername(subuser.username)
    setPermissions(sortPerms(subuser.permissions ?? []))
    setConfirmOpen(false)
    setDetailOpen(false)
    setEditor({ mode: "edit", subuser })
    setEditorOpen(true)
  }

  function applyPreset(keys: string[]) {
    setPermissions(sortPerms(keys))
  }

  function setPermission(key: string, checked: boolean) {
    setPermissions((current) => {
      const next = new Set(current)
      if (checked) {
        next.add(key)
        for (const dependency of PERMISSION_DEPS[key] ?? []) next.add(dependency)
      } else {
        next.delete(key)
        for (const [dependent, deps] of Object.entries(PERMISSION_DEPS)) {
          if (deps.includes(key)) next.delete(dependent)
        }
      }
      return sortPerms([...next])
    })
  }

  function requestSave() {
    if (editor?.mode === "add" && !username.trim()) {
      toast.add({ title: t("server.subusersPage.validateUsername"), type: "error" })
      return
    }
    if (permissions.length === 0) {
      toast.add({ title: t("server.subusersPage.validatePermissions"), type: "error" })
      return
    }
    if (!permissions.some((key) => !key.startsWith("server.update"))) {
      toast.add({ title: t("server.subusersPage.validateConnect"), type: "error" })
      return
    }
    setConfirmOpen(true)
  }

  function doSave() {
    if (!editor) return
    if (editor.mode === "add") add.mutate()
    else update.mutate({ id: editor.subuser.id })
  }

  function closeEditor() {
    // Only hide. The editor payload stays mounted through Base UI's close
    // animation so its content does not collapse mid-fade.
    setEditorOpen(false)
    setConfirmOpen(false)
  }

  function openDetail(subuser: Subuser) {
    setDetail(subuser)
    setDetailOpen(true)
  }

  function closeDetail() {
    setDetailOpen(false)
  }

  function openRemove(subuser: Subuser) {
    setRemoving(subuser)
    setRemovingOpen(true)
  }

  function closeRemove() {
    setRemovingOpen(false)
  }

  const confirmName = editor?.mode === "edit"
    ? editor.subuser.username
    : username.trim() || "-"

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.subusers.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.subusersPage.subtitle")}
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
            <PlusIcon />
            {t("server.subusersPage.addMember")}
          </Button>
        </div>
      </div>

      {highRiskCount > 0 && (
        <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
          <CircleAlertIcon className="size-4 text-amber-500" />
          {t("server.subusersPage.highRiskMembers", { count: highRiskCount })}
        </div>
      )}

      {subusers.isLoading ? (
        <LoadingState />
      ) : subusers.isError ? (
        <ErrorState
          message={errorMessage(subusers.error, "server.subusersPage.loadFailed")}
          onRetry={() => void subusers.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title={t("server.subusersPage.emptyTitle")}
          description={t("server.subusersPage.emptyBody")}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-40 flex-1">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("server.subusersPage.searchPlaceholder")}
                className="pl-8"
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
                <SlidersHorizontalIcon />
                {permFilter === "all"
                  ? t("server.subusersPage.allPermissions")
                  : permissionLabel(permFilter)}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-72 overflow-y-auto">
                <DropdownMenuItem onClick={() => setPermFilter("all")}>
                  {t("server.subusersPage.allPermissions")}
                </DropdownMenuItem>
                {PERMISSION_DEFS.map((def) => (
                  <DropdownMenuItem key={def.key} onClick={() => setPermFilter(def.key)}>
                    {t(def.labelKey)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
                {riskFilter === "all"
                  ? t("server.subusersPage.allRiskLevels")
                  : riskFilter === "high"
                    ? t("server.subusersPage.highRisk")
                    : t("server.subusersPage.lowerRisk")}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setRiskFilter("all")}>
                  {t("server.subusersPage.allRiskLevels")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setRiskFilter("high")}>
                  {t("server.subusersPage.highRisk")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setRiskFilter("low")}>
                  {t("server.subusersPage.lowerRisk")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {filteredRows.length === 0 ? (
            <EmptyState
              title={t("server.subusersPage.emptyFilteredTitle")}
              description={t("server.subusersPage.emptyFilteredBody")}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch("")
                    setRiskFilter("all")
                    setPermFilter("all")
                  }}
                >
                  {t("server.subusersPage.resetFilters")}
                </Button>
              }
            />
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("server.subusersPage.member")}</TableHead>
                    <TableHead className="w-28">{t("server.subusersPage.role")}</TableHead>
                    <TableHead className="hidden lg:table-cell">
                      {t("server.subusersPage.permissionList")}
                    </TableHead>
                    <TableHead className="hidden w-36 sm:table-cell">
                      {t("server.subusersPage.joined")}
                    </TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRows.map((subuser) => {
                    const permissionsOfUser = subuser.permissions ?? []
                    const role = presetOf(permissionsOfUser)
                    const Icon = ROLE_ICONS[role]
                    const preview = sortPerms(permissionsOfUser).slice(0, 4)
                    const more = Math.max(permissionsOfUser.length - preview.length, 0)
                    return (
                      <TableRow
                        key={subuser.id}
                        className="cursor-pointer"
                        onClick={() => openDetail(subuser)}
                      >
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span
                              className="flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                              style={avatarStyle(subuser.username)}
                            >
                              {initial(subuser.username)}
                            </span>
                            <span className="font-medium">{subuser.username}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="gap-1">
                            <Icon className="size-3" />
                            {roleLabel(role)}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <div className="flex flex-wrap gap-1">
                            {preview.map((key) => (
                              <Badge key={key} variant="outline" className="text-xs">
                                {permissionLabel(key)}
                              </Badge>
                            ))}
                            {more > 0 && (
                              <Badge variant="outline" className="text-xs">+{more}</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground sm:table-cell">
                          {formatDate(subuser.createdAt)}
                        </TableCell>
                        <TableCell onClick={(event) => event.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={<Button variant="ghost" size="icon-sm" />}
                            >
                              <MoreHorizontalIcon />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openDetail(subuser)}>
                                <EyeIcon />
                                {t("server.subusersPage.detailTitle")}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openEdit(subuser)}>
                                <KeyIcon />
                                {t("server.subusersPage.changePermissions")}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => openRemove(subuser)}
                              >
                                <Trash2Icon />
                                {t("server.subusersPage.removeMember")}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}

      {/* Add / edit dialog */}
      <Dialog open={editorOpen && editor !== null && !confirmOpen} onOpenChange={(open) => !open && closeEditor()}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editor?.mode === "add"
                ? t("server.subusersPage.addTitle")
                : t("server.subusersPage.editTitle")}
            </DialogTitle>
            <DialogDescription>
              {editor?.mode === "add"
                ? t("server.subusersPage.usernameHint")
                : t("server.subusersPage.customPermissionsHint")}
            </DialogDescription>
          </DialogHeader>

          {editor?.mode === "add" && (
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium" htmlFor="subuser-username">
                {t("server.subusersPage.panelAccountLabel")}
              </label>
              <Input
                id="subuser-username"
                autoFocus
                value={username}
                placeholder={t("server.subusersPage.usernamePlaceholder")}
                onChange={(event) => setUsername(event.target.value)}
              />
              <span className="text-xs text-muted-foreground">
                {t("server.subusersPage.panelAccountHint")}
              </span>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">{t("server.subusersPage.role")}</span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ROLE_KEYS.map((key) => {
                const Icon = ROLE_ICONS[key]
                const active = currentRole === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => key !== "custom" && applyPreset(PRESETS[key])}
                    className={cn(
                      "flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors",
                      active ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "hover:bg-muted/50"
                    )}
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <Icon className="size-4" />
                      {roleLabel(key)}
                    </span>
                    <span className="text-xs text-muted-foreground">{roleDesc(key)}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {currentRole === "custom" && expertMode && (
            <div className="flex items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
              <InfoIcon className="size-4" />
              {t("server.subusersPage.customActiveHint")}
            </div>
          )}

          {expertMode ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">
                  {t("server.subusersPage.customPermissions")}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t("server.subusersPage.customPermissionsHint")}
                </span>
              </div>
              <div className="grid max-h-72 grid-cols-1 gap-3 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
                {groupedPermissions.map(({ group, defs }) => (
                  <div key={group} className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {groupLabel(group)}
                    </span>
                    {defs.map((def) => {
                      const checked = permissions.includes(def.key)
                      const highRisk = HIGH_RISK.has(def.key)
                      return (
                        <label
                          key={def.key}
                          className="flex items-center justify-between gap-2 text-sm"
                        >
                          <span className="flex items-center gap-2">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(value) => setPermission(def.key, value === true)}
                            />
                            {t(def.labelKey)}
                          </span>
                          {highRisk && (
                            <Badge variant="outline" className="border-amber-500/50 text-xs text-amber-600">
                              {t("server.subusersPage.highRisk")}
                            </Badge>
                          )}
                        </label>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
              {t("server.subusersPage.expertModeHint")}
            </p>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={closeEditor}>
              {t("common.cancel")}
            </Button>
            <Button onClick={requestSave}>
              {t("common.confirm")}
              <ChevronRightIcon />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation dialog — keeps editor snapshot while Base UI plays exit animation */}
      <Dialog open={confirmOpen} onOpenChange={(open) => !open && setConfirmOpen(false)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editor?.mode === "edit"
                ? t("server.subusersPage.confirmEditTitle")
                : t("server.subusersPage.confirmAddTitle")}
            </DialogTitle>
            <DialogDescription>
              {confirmName}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {confirmFacts.map((fact, index) => {
              if (fact.wide && fact.keys) {
                return (
                  <div
                    key={`${fact.secondary}-${index}`}
                    className={cn(
                      "col-span-full flex flex-col gap-2 rounded-lg border p-3",
                      fact.tone === "warning" && "border-amber-500/40 bg-amber-500/5"
                    )}
                  >
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      <fact.icon className={cn("size-4 shrink-0", fact.tone === "warning" && "text-amber-500")} />
                      {fact.secondary}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {fact.keys.map((key) => (
                        <Badge key={key} variant={fact.tone === "warning" ? "outline" : "secondary"} className={cn(fact.tone === "warning" && "border-amber-500/50 text-amber-600")}>
                          {permissionLabel(key)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )
              }
              const Icon = fact.icon
              return (
                <div
                  key={`${fact.secondary}-${index}`}
                  className={cn(
                    "flex items-center gap-3 rounded-lg border p-3",
                    fact.tone === "warning" && "border-amber-500/40 bg-amber-500/5"
                  )}
                >
                  <Icon className={cn("size-4 shrink-0", fact.tone === "warning" && "text-amber-500")} />
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium" title={fact.primary}>
                      {fact.primary}
                    </span>
                    <span className="text-xs text-muted-foreground">{fact.secondary}</span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="rounded-lg border bg-muted/30 p-3 text-sm">
            <p className="flex items-start gap-2">
              <CircleAlertIcon className={cn(
                "mt-0.5 size-4 shrink-0",
                highRiskPermissions.length ? "text-amber-500" : "text-muted-foreground"
              )} />
              {highRiskPermissions.length
                ? t("server.subusersPage.confirmWarningRisk", { count: highRiskPermissions.length })
                : t("server.subusersPage.confirmWarningSafe")}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {t("server.subusersPage.effectText")}
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              {t("common.back")}
            </Button>
            <Button
              variant={highRiskPermissions.length ? "destructive" : "default"}
              disabled={pending}
              onClick={doSave}
            >
              {pending && <Spinner />}
              {editor?.mode === "edit"
                ? t("server.subusersPage.confirmSave")
                : t("server.subusersPage.confirmAdd")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail dialog */}
      <Dialog open={detailOpen && detail !== null} onOpenChange={(open) => !open && closeDetail()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("server.subusersPage.detailTitle")}</DialogTitle>
            <DialogDescription>{detail?.username}</DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span
                  className="flex size-10 items-center justify-center rounded-full font-semibold"
                  style={avatarStyle(detail.username)}
                >
                  {initial(detail.username)}
                </span>
                <div className="flex flex-col">
                  <span className="font-medium">{detail.username}</span>
                  <span className="text-xs text-muted-foreground">
                    {t("server.subusersPage.joined")} · {formatDate(detail.createdAt)}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border p-3">
                  <div className="text-xs text-muted-foreground">{t("server.subusersPage.role")}</div>
                  <div className="font-medium">{roleLabel(presetOf(detail.permissions ?? []))}</div>
                </div>
                <div className="rounded-lg border p-3">
                  <div className="text-xs text-muted-foreground">{t("server.subusersPage.permissionCount")}</div>
                  <div className="font-medium">{detail.permissions?.length ?? 0}</div>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">
                  {t("server.subusersPage.permissionList")}
                </span>
                <div className="flex flex-wrap gap-1 rounded-lg border p-3">
                  {sortPerms(detail.permissions ?? []).map((key) => (
                    <Badge key={key} variant="outline" className="text-xs">
                      {permissionLabel(key)}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={closeDetail}>
              {t("common.close")}
            </Button>
            {detail && (
              <Button onClick={() => openEdit(detail)}>
                <PencilIcon />
                {t("server.subusersPage.changePermissions")}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove dialog */}
      <Dialog open={removingOpen && removing !== null} onOpenChange={(open) => !open && closeRemove()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.subusersPage.removeTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.subusersPage.removeWarning")}
            </DialogDescription>
          </DialogHeader>
          {removing && (
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border p-3">
                <div className="text-xs text-muted-foreground">{t("server.subusersPage.member")}</div>
                <div className="font-medium">{removing.username}</div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-xs text-muted-foreground">{t("server.subusersPage.role")}</div>
                <div className="font-medium">{roleLabel(presetOf(removing.permissions ?? []))}</div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={closeRemove}>
              {t("server.subusersPage.keepMember")}
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => removing && remove.mutate(removing.id)}
            >
              {remove.isPending && <Spinner />}
              {t("server.subusersPage.removeMember")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
