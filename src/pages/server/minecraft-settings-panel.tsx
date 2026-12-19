import { useEffect, useMemo, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useNavigate, useParams } from "@tanstack/react-router"
import { PanelLeftCloseIcon, PanelLeftOpenIcon, SaveIcon, SearchIcon } from "lucide-react"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useI18n } from "@/i18n"
import { filesApi } from "@/lib/api/files"
import { useServer } from "@/hooks/use-server"
import { cn } from "@/lib/utils"
import {
  clampNumber,
  intOrDefault,
  MC_CONFIG_FILES,
  MC_FIELD_GROUP_HINT,
  MC_FIELD_GROUP_SECTION,
  MC_FIELD_GROUPS,
  MC_YAML_FIELDS,
  MC_YAML_GROUP_ORDER,
  parseBool,
  parseProperties,
  readYamlScalarMap,
  serializeProperties,
  SERVER_PROPERTY_FIELDS,
  writeYamlScalarMap,
  type McEdition,
  type McFieldDef,
  type McYamlFieldDef,
} from "@/lib/minecraft-settings"

type FormValue = string | number | boolean

type McFileEntry = { id: string; path: string; content: string }

type McData = {
  files: McFileEntry[]
  serverPropsPath: string
  whitelistPath: string
  whitelistContent: string
}

type ConfirmState = { title: string; body: string; run: () => void }

type WhitelistEntry = { name: string; id: string; ignoresPlayerLimit?: boolean }

function readExpertMode() {
  try {
    const stored = localStorage.getItem("ui")
    return Boolean(stored ? JSON.parse(stored)?.expertMode : false)
  } catch {
    return false
  }
}

function joinRemote(dir: string, name: string) {
  const base = dir.replace(/\/+$/, "")
  return `${base}/${name.replace(/^\/+/, "")}`
}

function parseWhitelist(content: string): WhitelistEntry[] {
  try {
    const parsed = JSON.parse(String(content || "[]"))
    if (!Array.isArray(parsed)) {
      return []
    }
    const result: WhitelistEntry[] = []
    for (const item of parsed) {
      if (typeof item === "string") {
        const name = item.trim()
        if (name) {
          result.push({ name, id: "" })
        }
      } else if (item && typeof item === "object") {
        const name = String(
          (item as Record<string, unknown>).name ??
            (item as Record<string, unknown>).Name ??
            ""
        ).trim()
        if (!name) {
          continue
        }
        const raw = item as Record<string, unknown>
        const id = String(
          raw.uuid ?? raw.UUID ?? raw.xuid ?? raw.XUID ?? raw.id ?? ""
        ).trim()
        const ignores = Boolean(
          raw.ignoresPlayerLimit ?? raw.ignores_player_limit ?? false
        )
        result.push(
          ignores ? { name, id, ignoresPlayerLimit: true } : { name, id }
        )
      }
    }
    return result
  } catch {
    return []
  }
}

function serializeWhitelist(entries: WhitelistEntry[], edition: McEdition) {
  const clean = entries
    .map((entry) => ({
      name: String(entry.name || "").trim(),
      id: String(entry.id || "").trim(),
      ignoresPlayerLimit: Boolean(entry.ignoresPlayerLimit),
    }))
    .filter((entry) => entry.name)
  const out = clean.map((entry) => {
    if (edition === "java") {
      const obj: Record<string, string> = { name: entry.name }
      if (entry.id) {
        obj.uuid = entry.id
      }
      return obj
    }
    const obj: Record<string, string | boolean> = { name: entry.name }
    if (entry.id) {
      obj.xuid = entry.id
    }
    if (entry.ignoresPlayerLimit) {
      obj.ignoresPlayerLimit = true
    }
    return obj
  })
  return `${JSON.stringify(out, null, 2)}\n`
}

export function MinecraftSettingsPanelPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const navigate = useNavigate()
  const server = useServer(uuid)

  const edition: McEdition = String(
    server.data?.gameSlug ?? server.data?.game ?? ""
  )
    .toLowerCase()
    .includes("bedrock")
    ? "bedrock"
    : "java"

  const [expertMode, setExpertMode] = useState(readExpertMode)
  useEffect(() => {
    const onExpertMode = (event: Event) =>
      setExpertMode(Boolean((event as CustomEvent).detail))
    window.addEventListener("cubedock:expert-mode", onExpertMode)
    return () => window.removeEventListener("cubedock:expert-mode", onExpertMode)
  }, [])
  const [search, setSearch] = useState("")
  const [fileSearch, setFileSearch] = useState("")
  const [selectedId, setSelectedId] = useState("server-properties")
  const [form, setForm] = useState<Record<string, FormValue>>({})
  const [savedForm, setSavedForm] = useState<Record<string, FormValue>>({})
  const [propKeyMap, setPropKeyMap] = useState<Record<string, string>>({})
  const [yamlValues, setYamlValues] = useState<Record<string, FormValue>>({})
  const [rawContent, setRawContent] = useState("")
  const [rawMode, setRawMode] = useState(false)
  const [whitelist, setWhitelist] = useState<WhitelistEntry[]>([])
  const [savedSnapshot, setSavedSnapshot] = useState("")
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [afterSave, setAfterSave] = useState<{ hot: boolean } | null>(null)
  const [newName, setNewName] = useState("")
  const [newId, setNewId] = useState("")
  const [showAdvancedId, setShowAdvancedId] = useState(false)
  const [openGroups, setOpenGroups] = useState<string[]>([...MC_FIELD_GROUPS])
  const [filesOpen, setFilesOpen] = useState(true)

  const tr = (key: string, fallback?: string) =>
    t(key as never, fallback ?? key) as string

  const available = useQuery({
    queryKey: ["server", uuid, "mc-config-files", edition],
    queryFn: async (): Promise<McData> => {
      const propertiesCandidates = [
        "/server.properties",
        "/server/server.properties",
        "/minecraft/server.properties",
        "/game/server.properties",
      ]
      let serverPropsPath = ""
      for (const path of propertiesCandidates) {
        try {
          const content = await filesApi.read(uuid, path)
          if (content) {
            serverPropsPath = path
            break
          }
        } catch {
          // try next
        }
      }

      const dir = serverPropsPath
        ? serverPropsPath.slice(0, serverPropsPath.lastIndexOf("/")) || ""
        : ""

      const files: McFileEntry[] = []
      for (const def of MC_CONFIG_FILES) {
        if (def.edition !== "both" && def.edition !== edition) {
          continue
        }
        const candidates: string[] = []
        for (const rel of def.relativePaths) {
          candidates.push(joinRemote(dir, rel))
        }
        for (const abs of def.absoluteFallbacks) {
          if (!candidates.includes(abs)) {
            candidates.push(abs)
          }
        }
        for (const path of candidates) {
          try {
            const content = await filesApi.read(uuid, path)
            if (content) {
              files.push({ id: def.id, path, content })
              break
            }
          } catch {
            // try next
          }
        }
      }

      let whitelistPath = ""
      let whitelistContent = ""
      const whitelistCandidates =
        edition === "java"
          ? [
              joinRemote(dir, "whitelist.json"),
              "/whitelist.json",
            ]
          : [
              joinRemote(dir, "allowlist.json"),
              "/allowlist.json",
              joinRemote(dir, "whitelist.json"),
              "/whitelist.json",
            ]
      for (const path of whitelistCandidates) {
        try {
          const content = await filesApi.read(uuid, path)
          if (content) {
            whitelistPath = path
            whitelistContent = content
            break
          }
        } catch {
          // try next
        }
      }

      return { files, serverPropsPath, whitelistPath, whitelistContent }
    },
    enabled: Boolean(uuid),
    retry: false,
  })

  const data = available.data
  const visibleFiles = useMemo(
    () =>
      (data?.files ?? []).filter((item) => {
        const def = MC_CONFIG_FILES.find((config) => config.id === item.id)
        return !def?.expertOnly || expertMode
      }),
    [data, expertMode]
  )
  const selectedFile = visibleFiles.find((item) => item.id === selectedId)
  const selectedDef = MC_CONFIG_FILES.find((item) => item.id === selectedId)

  const visibleFields = useMemo(
    () =>
      SERVER_PROPERTY_FIELDS.filter(
        (field) =>
          (field.edition === "both" || field.edition === edition) &&
          (!field.expertOnly || expertMode)
      ),
    [edition, expertMode]
  )

  const yamlFields: McYamlFieldDef[] = useMemo(
    () => (selectedDef ? (MC_YAML_FIELDS[selectedDef.id] ?? []) : []),
    [selectedDef]
  )

  function buildSnapshot() {
    return JSON.stringify({
      form,
      propKeyMap,
      yamlValues,
      rawContent,
      whitelist,
    })
  }

  useEffect(() => {
    if (!data) {
      return
    }
    if (visibleFiles.length === 0) {
      return
    }
    if (!visibleFiles.some((item) => item.id === selectedId)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedId(visibleFiles[0].id)
    }
  }, [data, visibleFiles, selectedId])

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!selectedFile || !selectedDef) {
      return
    }
    setError("")
    setNotice("")
    setSearch("")
    setRawMode(false)

    if (selectedDef.kind === "properties") {
      const props = parseProperties(selectedFile.content)
      const nextForm: Record<string, FormValue> = {}
      const nextKeys: Record<string, string> = {}
      for (const field of visibleFields) {
        if (field.id === "whitelistEnabled") {
          const key =
            edition === "bedrock"
              ? "allow-list" in props
                ? "allow-list"
                : "white-list"
              : "white-list"
          nextKeys[field.id] = key
          nextForm[field.id] = parseBool(props[key], Boolean(field.defaultValue))
          continue
        }
        const raw = props[field.key]
        if (field.control === "switch") {
          nextForm[field.id] = parseBool(raw, Boolean(field.defaultValue))
        } else if (field.control === "number") {
          nextForm[field.id] = intOrDefault(
            raw,
            Number(field.defaultValue)
          )
        } else {
          nextForm[field.id] =
            raw != null && raw !== "" ? raw : String(field.defaultValue)
        }
      }
      setForm(nextForm)
      setSavedForm({ ...nextForm })
      setPropKeyMap(nextKeys)
      setWhitelist(
        data?.whitelistPath ? parseWhitelist(data.whitelistContent) : []
      )
      setSavedSnapshot(
        JSON.stringify({
          form: nextForm,
          propKeyMap: nextKeys,
          yamlValues: {},
          rawContent: "",
          whitelist: data?.whitelistPath
            ? parseWhitelist(data.whitelistContent)
            : [],
        })
      )
    } else {
      const map = readYamlScalarMap(selectedFile.content)
      const nextValues: Record<string, FormValue> = {}
      for (const field of yamlFields) {
        const raw = map[field.path]
        if (field.control === "switch") {
          nextValues[field.id] = parseBool(raw, Boolean(field.defaultValue))
        } else if (field.control === "number") {
          nextValues[field.id] = intOrDefault(raw, Number(field.defaultValue))
        } else {
          nextValues[field.id] =
            raw != null && raw !== "" ? raw : String(field.defaultValue)
        }
      }
      setYamlValues(nextValues)
      setRawContent(selectedFile.content)
      setSavedSnapshot(
        JSON.stringify({
          form: {},
          propKeyMap: {},
          yamlValues: nextValues,
          rawContent: selectedFile.content,
          whitelist: [],
        })
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFile?.id, selectedFile?.path, selectedFile?.content, selectedDef?.id, edition, expertMode])
  /* eslint-enable react-hooks/set-state-in-effect */

  const dirty = buildSnapshot() !== savedSnapshot

  function setField(id: string, value: FormValue) {
    setForm((current) => ({ ...current, [id]: value }))
  }

  function setYamlField(id: string, value: FormValue) {
    setYamlValues((current) => ({ ...current, [id]: value }))
  }

  function fieldLabel(field: McFieldDef | McYamlFieldDef) {
    const key = `server.mcSettingsPage.fields.${field.id}`
    const yamlKey = `server.mcSettingsPage.yamlFields.${field.id}`
    return tr(key) !== key
      ? tr(key)
      : tr(yamlKey) !== yamlKey
        ? tr(yamlKey)
        : field.id
  }

  function fieldHint(field: McFieldDef | McYamlFieldDef) {
    const key = `server.mcSettingsPage.hints.${field.id}`
    const yamlKey = `server.mcSettingsPage.yamlHints.${field.id}`
    return tr(key) !== key
      ? tr(key)
      : tr(yamlKey) !== yamlKey
        ? tr(yamlKey)
        : ""
  }

  function optionLabel(labelKey: string) {
    return tr(`server.mcSettingsPage.options.${labelKey}`)
  }

  function saveProperties() {
    if (!selectedFile) {
      return
    }
    const updates: Record<string, string> = {}
    for (const field of visibleFields) {
      if (field.id === "whitelistEnabled") {
        const key = propKeyMap[field.id] ?? "white-list"
        updates[key] = String(Boolean(form[field.id]))
        continue
      }
      const value = form[field.id]
      if (field.control === "switch") {
        updates[field.key] = String(Boolean(value))
      } else if (field.control === "number") {
        updates[field.key] = String(
          clampNumber(
            value,
            field.min,
            field.max,
            Number(field.defaultValue)
          )
        )
      } else {
        updates[field.key] = String(value ?? field.defaultValue ?? "")
      }
    }
    const updated = serializeProperties(selectedFile.content, updates)
    void saveMutation.mutateAsync({ path: selectedFile.path, content: updated })
  }

  function saveYaml() {
    if (!selectedFile) {
      return
    }
    const content = rawMode
      ? rawContent
      : writeYamlScalarMap(
          selectedFile.content,
          Object.fromEntries(
            yamlFields.map((field) => {
              const value = yamlValues[field.id]
              const rendered =
                typeof value === "boolean"
                  ? String(value)
                  : String(value ?? field.defaultValue ?? "")
              return [field.path, rendered]
            })
          )
        )
    void saveMutation.mutateAsync({ path: selectedFile.path, content })
  }

  const saveMutation = useMutation({
    mutationFn: ({ path, content }: { path: string; content: string }) =>
      filesApi.save(uuid, path, content),
    onSuccess: async () => {
      setError("")
      if (selectedDef?.kind === "properties" && data?.whitelistPath) {
        try {
          await filesApi.save(
            uuid,
            data.whitelistPath,
            serializeWhitelist(whitelist, edition)
          )
        } catch {
          // whitelist save failure is non-fatal to the main save
        }
      }
      setNotice(tr("server.mcSettingsPage.savedSettings"))
      const hotFields = ["difficulty", "gamemode"]
      const isHot =
        selectedDef?.kind === "properties" &&
        hotFields.some((key) => form[key] !== savedForm[key])
      setSavedForm({ ...form })
      setSavedSnapshot(buildSnapshot())
      setAfterSave({ hot: isHot })
      await available.refetch()
    },
    onError: (cause) => {
      setError(
        cause instanceof Error
          ? cause.message
          : tr("server.mcSettingsPage.saveFailed")
      )
    },
  })

  function requestSave() {
    setNotice("")
    setError("")
    if (selectedDef?.kind === "yaml") {
      saveYaml()
      return
    }
    if (!dirty) {
      return
    }

    const offlineTurnedOff =
      form.onlineMode === false &&
      visibleFields.some((f) => f.id === "onlineMode")

    const whitelistOn = Boolean(form.whitelistEnabled)
    const whitelistEmpty = whitelist.length === 0

    if (offlineTurnedOff) {
      setConfirm({
        title: tr("server.mcSettingsPage.confirmOfflineTitle"),
        body: tr("server.mcSettingsPage.confirmOfflineBody"),
        run: () =>
          finishSaveCheck(whitelistOn && whitelistEmpty),
      })
      return
    }
    finishSaveCheck(whitelistOn && whitelistEmpty)
  }

  function finishSaveCheck(emptyWhitelist: boolean) {
    if (emptyWhitelist) {
      setConfirm({
        title: tr("server.mcSettingsPage.confirmEmptyWhitelistTitle"),
        body: tr("server.mcSettingsPage.confirmEmptyWhitelistBody"),
        run: () => saveProperties(),
      })
      return
    }
    saveProperties()
  }

  function discard() {
    setConfirm({
      title: tr("server.mcSettingsPage.discardTitle"),
      body: tr("server.mcSettingsPage.discardBody"),
      run: () => {
        void available.refetch()
        setNotice(tr("server.mcSettingsPage.discarded"))
      },
    })
  }

  function addWhitelistEntry() {
    const name = newName.trim()
    if (!name) {
      return
    }
    if (whitelist.some((entry) => entry.name.toLowerCase() === name.toLowerCase())) {
      setError(tr("server.mcSettingsPage.allowlistDuplicate"))
      return
    }
    setWhitelist((current) => [
      ...current,
      { name, id: newId.trim(), ...(edition === "bedrock" ? { ignoresPlayerLimit: false } : {}) },
    ])
    setNewName("")
    setNewId("")
    setError("")
  }

  function renderField(field: McFieldDef) {
    const value = form[field.id]
    const label = fieldLabel(field)
    const hint = fieldHint(field)
    const common = (
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        {hint ? (
          <span className="text-xs text-muted-foreground">{hint}</span>
        ) : null}
      </div>
    )

    if (field.control === "switch") {
      return (
        <label
          key={field.id}
          className="flex items-center justify-between gap-4 rounded-lg border p-3"
        >
          {common}
          <Switch
            checked={Boolean(value)}
            onCheckedChange={(next) => setField(field.id, Boolean(next))}
          />
        </label>
      )
    }

    if (field.control === "number") {
      return (
        <label key={field.id} className="flex flex-col gap-1.5 rounded-lg border p-3">
          {common}
          <Input
            type="number"
            min={field.min}
            max={field.max}
            value={String(value ?? field.defaultValue)}
            onChange={(event) => setField(field.id, event.target.value)}
          />
        </label>
      )
    }

    if (field.control === "segmented" || field.control === "select") {
      return (
        <div key={field.id} className="flex flex-col gap-1.5 rounded-lg border p-3">
          {common}
          <ToggleGroup
            aria-label={label}
            value={[String(value ?? field.defaultValue ?? "")]}
            onValueChange={(next) => {
              if (next[0]) setField(field.id, next[0])
            }}
            variant="outline"
            size="sm"
            spacing={0}
            className="flex-wrap"
          >
            {(field.options ?? []).map((option) => (
              <ToggleGroupItem
                key={option.value}
                value={option.value}
              >
                {optionLabel(option.labelKey)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      )
    }

    return (
      <label key={field.id} className="flex flex-col gap-1.5 rounded-lg border p-3">
        {common}
        <Input
          value={String(value ?? field.defaultValue ?? "")}
          onChange={(event) => setField(field.id, event.target.value)}
        />
      </label>
    )
  }

  function renderYamlField(field: McYamlFieldDef) {
    const value = yamlValues[field.id]
    const label = fieldLabel(field)
    const hint = fieldHint(field)
    const common = (
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        {hint ? (
          <span className="text-xs text-muted-foreground">{hint}</span>
        ) : null}
      </div>
    )
    if (field.control === "switch") {
      return (
        <label
          key={field.id}
          className="flex items-center justify-between gap-4 rounded-lg border p-3"
        >
          {common}
          <Switch
            checked={Boolean(value)}
            onCheckedChange={(next) => setYamlField(field.id, Boolean(next))}
          />
        </label>
      )
    }
    if (field.control === "number") {
      return (
        <label key={field.id} className="flex flex-col gap-1.5 rounded-lg border p-3">
          {common}
          <Input
            type="number"
            min={field.min}
            max={field.max}
            value={String(value ?? field.defaultValue)}
            onChange={(event) => setYamlField(field.id, event.target.value)}
          />
        </label>
      )
    }
    return (
      <label key={field.id} className="flex flex-col gap-1.5 rounded-lg border p-3">
        {common}
        <Input
          value={String(value ?? field.defaultValue ?? "")}
          onChange={(event) => setYamlField(field.id, event.target.value)}
        />
      </label>
    )
  }

  if (available.isLoading || server.isLoading) {
    return <Spinner />
  }

  if (available.isError || !data || visibleFiles.length === 0) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {available.error instanceof Error
            ? available.error.message
            : tr("server.mcSettingsPage.missingProperties")}
        </AlertDescription>
      </Alert>
    )
  }

  const filteredFields = visibleFields.filter((field) => {
    if (!search.trim()) {
      return true
    }
    const query = search.trim().toLowerCase()
    return `${fieldLabel(field)} ${fieldHint(field)} ${field.id}`
      .toLowerCase()
      .includes(query)
  })

  const fileLabel = (item: McFileEntry) => {
    const def = MC_CONFIG_FILES.find((config) => config.id === item.id)
    return def ? tr(`server.mcSettingsPage.configFiles.${def.nameKey}`) : item.id
  }
  const fileDesc = (item: McFileEntry) => {
    const def = MC_CONFIG_FILES.find((config) => config.id === item.id)
    return def ? tr(`server.mcSettingsPage.configFiles.${def.descKey}`) : ""
  }
  const filteredFiles = visibleFiles.filter((item) => {
    const query = fileSearch.trim().toLowerCase()
    if (!query) {
      return true
    }
    const base = item.path.split("/").pop() || item.path
    return `${fileLabel(item)} ${base} ${fileDesc(item)} ${item.id}`
      .toLowerCase()
      .includes(query)
  })

  return (
    <div className="flex flex-col gap-4">
      {(error || notice) && (
        <Alert variant={error ? "destructive" : "default"}>
          <AlertDescription>{error || notice}</AlertDescription>
        </Alert>
      )}

      <Card className="[--card-spacing:0]">
        <CardContent
          className={cn(
            "grid grid-cols-1 transition-[grid-template-rows,grid-template-columns] duration-200 ease-linear",
            filesOpen
              ? "grid-rows-[1fr_auto] md:grid-cols-[18rem_minmax(0,1fr)] md:grid-rows-none"
              : "grid-rows-[0fr_auto] md:grid-cols-[0rem_minmax(0,1fr)] md:grid-rows-none"
          )}
        >
          <aside
            className={cn(
              "flex min-h-0 min-w-0 flex-col overflow-hidden",
              filesOpen ? "md:border-r" : "md:border-r-0"
            )}
            aria-hidden={!filesOpen}
          >
            <div
              className={cn(
                "flex w-full flex-col gap-2 p-4 transition-opacity duration-200 ease-linear md:w-72",
                filesOpen ? "opacity-100" : "opacity-0"
              )}
            >
              <label className="flex items-center gap-2 rounded-md border px-2">
                <SearchIcon className="size-4 text-muted-foreground" />
                <Input
                  className="h-8 border-0 px-0 focus-visible:ring-0"
                  placeholder={tr("server.mcSettingsPage.searchFiles")}
                  value={fileSearch}
                  onChange={(event) => setFileSearch(event.target.value)}
                  tabIndex={filesOpen ? 0 : -1}
                />
              </label>
              <ul role="listbox" className="flex flex-col gap-1">
                {filteredFiles.map((item) => {
                  const base = item.path.split("/").pop() || item.path
                  return (
                    <li
                      key={item.id}
                      role="option"
                      aria-selected={selectedId === item.id}
                      className={cn(
                        "cursor-pointer rounded-lg border px-3 py-2",
                        selectedId === item.id
                          ? "border-primary bg-primary/5"
                          : "hover:bg-muted"
                      )}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <div className="flex flex-col">
                        <strong className="text-sm font-medium">{fileLabel(item)}</strong>
                        <code className="text-xs text-muted-foreground">{base}</code>
                      </div>
                      {fileDesc(item) ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {fileDesc(item)}
                        </p>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </div>
          </aside>
          <div
            className={cn(
              "flex min-w-0 flex-col gap-4 p-4 md:border-t-0",
              filesOpen && "border-t"
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={tr(
                    filesOpen
                      ? "server.mcSettingsPage.hideConfigFiles"
                      : "server.mcSettingsPage.showConfigFiles"
                  )}
                  title={tr(
                    filesOpen
                      ? "server.mcSettingsPage.hideConfigFiles"
                      : "server.mcSettingsPage.showConfigFiles"
                  )}
                  onClick={() => setFilesOpen((value) => !value)}
                >
                  {filesOpen ? (
                    <PanelLeftCloseIcon />
                  ) : (
                    <PanelLeftOpenIcon />
                  )}
                </Button>
                {selectedFile ? (
                  <div className="flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <h2 className="text-base font-medium">{fileLabel(selectedFile)}</h2>
                      <code className="text-xs text-muted-foreground">
                        {selectedFile.path.split("/").pop() || selectedFile.path}
                      </code>
                    </div>
                    {fileDesc(selectedFile) ? (
                      <p className="text-xs text-muted-foreground">
                        {fileDesc(selectedFile)}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
              {selectedDef?.kind === "properties" ? (
                <label className="flex w-full items-center gap-2 rounded-lg border px-3 md:w-auto md:max-w-sm">
                  <SearchIcon className="size-4 text-muted-foreground" />
                  <Input
                    className="border-0 focus-visible:ring-0"
                    placeholder={tr("server.mcSettingsPage.searchProperties")}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>
              ) : null}
            </div>
          {selectedDef?.kind === "properties" ? (
            <>

              <Accordion
                multiple
                value={openGroups}
                onValueChange={(value) => setOpenGroups(value as string[])}
              >
                {MC_FIELD_GROUPS.map((group) => {
                  const groupFields = filteredFields.filter(
                    (field) => field.group === group
                  )
                  if (groupFields.length === 0) {
                    return null
                  }
                  const titleKey = MC_FIELD_GROUP_SECTION[group]
                  const hintKey = MC_FIELD_GROUP_HINT[group]
                  return (
                    <AccordionItem key={group} value={group}>
                      <AccordionTrigger className="hover:no-underline">
                        <div className="flex flex-col gap-0.5 text-left">
                          <span className="font-medium">
                            {titleKey ? tr(`server.mcSettingsPage.${titleKey}`) : group}
                          </span>
                          {hintKey ? (
                            <span className="text-xs font-normal text-muted-foreground">
                              {tr(`server.mcSettingsPage.${hintKey}`)}
                            </span>
                          ) : null}
                        </div>
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="flex flex-col gap-2">
                          {groupFields.map((field) => renderField(field))}
                          {group === "security" ? (
                            <div className="flex flex-col gap-2 rounded-lg border p-3">
                              <div className="flex items-center justify-between">
                                <div>
                                  <h3 className="font-medium">
                                    {tr("server.mcSettingsPage.allowlistHeading")}
                                  </h3>
                                  <p className="text-xs text-muted-foreground">
                                    {tr("server.mcSettingsPage.allowlistDisabledHint")}
                                  </p>
                                </div>
                              </div>
                              {whitelist.length === 0 ? (
                                <div className="rounded-md bg-muted/50 p-3 text-sm text-muted-foreground">
                                  {tr("server.mcSettingsPage.allowlistEmptyTitle")} —{" "}
                                  {tr("server.mcSettingsPage.allowlistEmptyBody")}
                                </div>
                              ) : (
                                <div className="flex flex-col gap-1.5">
                                  {whitelist.map((entry, index) => (
                                    <div
                                      key={`${entry.name}-${index}`}
                                      className="flex items-center justify-between gap-2 rounded-md border px-3 py-1.5 text-sm"
                                    >
                                      <span>
                                        {entry.name}
                                        {entry.id ? (
                                          <span className="ml-2 text-xs text-muted-foreground">
                                            {entry.id}
                                          </span>
                                        ) : null}
                                      </span>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() =>
                                          setWhitelist((current) =>
                                            current.filter((_, i) => i !== index)
                                          )
                                        }
                                      >
                                        {tr("common.delete")}
                                      </Button>
                                    </div>
                                  ))}
                                </div>
                              )}
                              <div className="flex flex-wrap items-center gap-2">
                                <Input
                                  className="max-w-48"
                                  placeholder={tr("server.mcSettingsPage.allowlistNamePh")}
                                  value={newName}
                                  onChange={(event) => setNewName(event.target.value)}
                                />
                                {showAdvancedId ? (
                                  <Input
                                    className="max-w-48"
                                    placeholder={
                                      edition === "java"
                                        ? tr("server.mcSettingsPage.allowlistUuidPh")
                                        : tr("server.mcSettingsPage.allowlistXuidPh")
                                    }
                                    value={newId}
                                    onChange={(event) => setNewId(event.target.value)}
                                  />
                                ) : null}
                                <Button size="sm" variant="outline" onClick={addWhitelistEntry}>
                                  {tr("server.mcSettingsPage.allowlistAdd")}
                                </Button>
                                <button
                                  type="button"
                                  className="text-xs text-muted-foreground underline"
                                  onClick={() => setShowAdvancedId((value) => !value)}
                                >
                                  {showAdvancedId
                                    ? tr("server.mcSettingsPage.hideAdvancedId")
                                    : tr("server.mcSettingsPage.showAdvancedId")}
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  )
                })}
              </Accordion>

              {filteredFields.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {tr("server.mcSettingsPage.searchNoResults")}
                </p>
              ) : null}

            </>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                {tr("server.mcSettingsPage.yamlCuratedHint")}
              </p>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={rawMode} onCheckedChange={(next) => setRawMode(Boolean(next))} />
                <span>{tr("server.mcSettingsPage.pageHintExpert")}</span>
              </label>
              {rawMode ? (
                <textarea
                  className="min-h-64 w-full rounded-lg border border-input bg-transparent px-3 py-2 font-mono text-sm outline-none dark:bg-input/30"
                  value={rawContent}
                  onChange={(event) => setRawContent(event.target.value)}
                />
              ) : (
                MC_YAML_GROUP_ORDER.map((group) => {
                  const groupFields = yamlFields.filter(
                    (field) => field.group === group
                  )
                  if (groupFields.length === 0) {
                    return null
                  }
                  return (
                    <div key={group} className="flex flex-col gap-2">
                      <h3 className="font-medium">
                        {tr(`server.mcSettingsPage.yamlGroups.${group}`)}
                      </h3>
                      <div className="flex flex-col gap-2">
                        {groupFields.map((field) => renderYamlField(field))}
                      </div>
                    </div>
                  )
                })
              )}
            </>
          )}

          <div className="flex items-center justify-between gap-2 border-t pt-3">
            <span className="text-xs text-muted-foreground">
              {dirty
                ? tr("server.mcSettingsPage.barDirty")
                : tr("server.mcSettingsPage.barClean")}
            </span>
            <div className="flex items-center gap-2">
              {dirty ? (
                <Button variant="ghost" size="sm" onClick={discard}>
                  {tr("server.mcSettingsPage.discard")}
                </Button>
              ) : null}
              <Button
                size="sm"
                disabled={saveMutation.isPending || !dirty}
                onClick={requestSave}
              >
                {saveMutation.isPending && <Spinner />}
                <SaveIcon />
                {tr("server.mcSettingsPage.saveSettings")}
              </Button>
            </div>
          </div>
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tr("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const run = confirm?.run
                setConfirm(null)
                run?.()
              }}
            >
              {tr("common.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={afterSave !== null} onOpenChange={(open) => !open && setAfterSave(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tr("server.mcSettingsPage.afterSaveTitle")}</DialogTitle>
            <DialogDescription>
              {afterSave?.hot
                ? tr("server.mcSettingsPage.afterSaveHotBody")
                : tr("server.mcSettingsPage.afterSaveBody")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAfterSave(null)}>
              {tr("server.mcSettingsPage.afterSaveLater")}
            </Button>
            <Button
              onClick={() => {
                setAfterSave(null)
                void navigate({ to: "/servers/$uuid/console", params: { uuid } })
              }}
            >
              {tr("server.mcSettingsPage.goConsole")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
