import { useEffect, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import { SaveIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { useI18n } from "@/i18n"
import { filesApi } from "@/lib/api/files"

const CANDIDATES = [
  "/server.properties",
  "/server/server.properties",
  "/minecraft/server.properties",
  "/game/server.properties",
]

function parseProperties(content: string) {
  const map = new Map<string, string>()
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("!")) {
      continue
    }
    const index = trimmed.indexOf("=")
    if (index <= 0) {
      continue
    }
    map.set(trimmed.slice(0, index), trimmed.slice(index + 1))
  }
  return map
}

function serializeProperties(content: string, updates: Record<string, string>) {
  const remaining = new Map(Object.entries(updates))
  const lines = content.split(/\r?\n/).map((line) => {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("!")) {
      return line
    }
    const index = trimmed.indexOf("=")
    if (index <= 0) {
      return line
    }
    const key = trimmed.slice(0, index)
    if (!(key in updates)) {
      return line
    }
    remaining.delete(key)
    return `${key}=${updates[key]}`
  })
  for (const [key, value] of remaining) {
    lines.push(`${key}=${value}`)
  }
  return lines.join("\n")
}

export function MinecraftSettingsPanelPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const [values, setValues] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")

  const file = useQuery({
    queryKey: ["server", uuid, "mc-properties"],
    queryFn: async () => {
      for (const path of CANDIDATES) {
        try {
          const content = await filesApi.read(uuid, path)
          if (content && content.includes("=")) {
            return { path, content }
          }
        } catch {
          // try next candidate
        }
      }
      throw new Error(t("server.mcSettings.fileMissing"))
    },
    enabled: Boolean(uuid),
    retry: false,
  })

  useEffect(() => {
    if (file.data) {
      setValues(Object.fromEntries(parseProperties(file.data.content)))
    }
  }, [file.data])

  const save = useMutation({
    mutationFn: () => {
      if (!file.data) {
        throw new Error(t("server.mcSettings.fileMissing"))
      }
      const updated = serializeProperties(file.data.content, {
        motd: values.motd ?? "",
        "max-players": values["max-players"] ?? "20",
        gamemode: values.gamemode ?? "survival",
        difficulty: values.difficulty ?? "normal",
        pvp: values.pvp ?? "true",
        "online-mode": values["online-mode"] ?? "true",
        "white-list": values["white-list"] ?? "false",
        "enforce-whitelist": values["enforce-whitelist"] ?? "false",
        "view-distance": values["view-distance"] ?? "10",
        "simulation-distance": values["simulation-distance"] ?? "10",
        "level-name": values["level-name"] ?? "world",
        "spawn-protection": values["spawn-protection"] ?? "16",
      })
      return filesApi.save(uuid, file.data.path, updated)
    },
    onSuccess: () => {
      setError("")
      setNotice(t("server.mcSettings.saved"))
      void file.refetch()
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

  if (file.isLoading) {
    return <Spinner />
  }

  if (file.isError || !file.data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {file.error instanceof Error
            ? file.error.message
            : t("server.mcSettings.fileMissing")}
        </AlertDescription>
      </Alert>
    )
  }

  function setValue(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  const boolFields = [
    { key: "pvp", label: t("server.mcSettings.pvp"), defaultValue: "true" },
    {
      key: "online-mode",
      label: t("server.mcSettings.onlineMode"),
      defaultValue: "true",
    },
    {
      key: "white-list",
      label: t("server.mcSettings.whiteList"),
      defaultValue: "false",
    },
    {
      key: "enforce-whitelist",
      label: t("server.mcSettings.enforceWhitelist"),
      defaultValue: "false",
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      {(error || notice) && (
        <Alert variant={error ? "destructive" : "default"}>
          <AlertDescription>{error || notice}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("server.mcSettings.title")}</CardTitle>
          <CardDescription>
            {file.data.path} · {t("server.mcSettings.hint")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm">
            {t("server.mcSettings.motd")}
            <Input
              value={values.motd ?? ""}
              onChange={(event) => setValue("motd", event.target.value)}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm">
              {t("server.mcSettings.maxPlayers")}
              <Input
                type="number"
                min={1}
                max={500}
                value={values["max-players"] ?? "20"}
                onChange={(event) =>
                  setValue("max-players", event.target.value)
                }
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              {t("server.mcSettings.gamemode")}
              <select
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none dark:bg-input/30"
                value={values.gamemode ?? "survival"}
                onChange={(event) => setValue("gamemode", event.target.value)}
              >
                <option value="survival">
                  {t("server.mcSettings.survival")}
                </option>
                <option value="creative">
                  {t("server.mcSettings.creative")}
                </option>
                <option value="adventure">
                  {t("server.mcSettings.adventure")}
                </option>
                <option value="spectator">
                  {t("server.mcSettings.spectator")}
                </option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              {t("server.mcSettings.difficulty")}
              <select
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none dark:bg-input/30"
                value={values.difficulty ?? "normal"}
                onChange={(event) => setValue("difficulty", event.target.value)}
              >
                <option value="peaceful">
                  {t("server.mcSettings.peaceful")}
                </option>
                <option value="easy">{t("server.mcSettings.easy")}</option>
                <option value="normal">{t("server.mcSettings.normal")}</option>
                <option value="hard">{t("server.mcSettings.hard")}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              {t("server.mcSettings.levelName")}
              <Input
                value={values["level-name"] ?? "world"}
                onChange={(event) => setValue("level-name", event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              {t("server.mcSettings.viewDistance")}
              <Input
                type="number"
                min={3}
                max={32}
                value={values["view-distance"] ?? "10"}
                onChange={(event) =>
                  setValue("view-distance", event.target.value)
                }
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              {t("server.mcSettings.simulationDistance")}
              <Input
                type="number"
                min={3}
                max={32}
                value={values["simulation-distance"] ?? "10"}
                onChange={(event) =>
                  setValue("simulation-distance", event.target.value)
                }
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              {t("server.mcSettings.spawnProtection")}
              <Input
                type="number"
                min={0}
                max={128}
                value={values["spawn-protection"] ?? "16"}
                onChange={(event) =>
                  setValue("spawn-protection", event.target.value)
                }
              />
            </label>
          </div>

          {boolFields.map((field) => {
            const checked =
              (values[field.key] ?? field.defaultValue) !== "false"
            return (
              <label
                key={field.key}
                className="flex items-center justify-between gap-4 text-sm"
              >
                <span>{field.label}</span>
                <Switch
                  checked={checked}
                  onCheckedChange={(next) =>
                    setValue(field.key, String(Boolean(next)))
                  }
                />
              </label>
            )
          })}

          <div>
            <Button
              size="sm"
              disabled={save.isPending}
              onClick={() => save.mutate()}
            >
              {save.isPending && <Spinner />}
              <SaveIcon />
              {t("common.save")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
