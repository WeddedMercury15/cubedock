import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/i18n"
import { dstApi } from "@/lib/api/dst"

function text(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback
}

function bool(value: unknown, fallback = false) {
  return typeof value === "boolean" ? value : fallback
}

function listText(value: unknown) {
  if (Array.isArray(value)) {
    return value.map(String).join("\n")
  }
  return text(value)
}

function splitLines(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export function DstPanelPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const [tab, setTab] = useState("room")
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")

  const cluster = useQuery({
    queryKey: ["server", uuid, "dst", "cluster"],
    queryFn: () => dstApi.cluster(uuid),
    enabled: Boolean(uuid),
  })
  const lists = useQuery({
    queryKey: ["server", uuid, "dst", "lists"],
    queryFn: () => dstApi.lists(uuid),
    enabled: Boolean(uuid),
  })

  const [room, setRoom] = useState({
    name: "",
    description: "",
    password: "",
    maxPlayers: "6",
    gameMode: "survival",
    intention: "cooperative",
    language: "zh",
    offline: false,
    pvp: false,
    pauseWhenEmpty: true,
    voteEnabled: true,
    clusterToken: "",
    clearToken: false,
  })
  const [admins, setAdmins] = useState("")
  const [whitelist, setWhitelist] = useState("")
  const [blocklist, setBlocklist] = useState("")
  const [announce, setAnnounce] = useState("")
  const [confirmAction, setConfirmAction] = useState<string | null>(null)

  useEffect(() => {
    const data = cluster.data
    if (!data) {
      return
    }
    const source = (data.cluster as Record<string, unknown> | undefined) ?? data
    setRoom((current) => ({
      ...current,
      name: text(source.name),
      description: text(source.description),
      password: text(source.password),
      maxPlayers: String(source.maxPlayers ?? source.max_players ?? 6),
      gameMode: text(source.gameMode ?? source.game_mode, "survival"),
      intention: text(source.intention, "cooperative"),
      language: text(source.language, "zh"),
      offline: bool(source.offline),
      pvp: bool(source.pvp),
      pauseWhenEmpty: bool(
        source.pauseWhenEmpty ?? source.pause_when_empty,
        true
      ),
      voteEnabled: bool(source.voteEnabled ?? source.vote_enabled, true),
    }))
  }, [cluster.data])

  useEffect(() => {
    const data = lists.data
    if (!data) {
      return
    }
    const source = (data.lists as Record<string, unknown> | undefined) ?? data
    setAdmins(listText(source.admins))
    setWhitelist(listText(source.whitelist))
    setBlocklist(listText(source.blocklist ?? source.blacklist))
  }, [lists.data])

  const onError = (cause: unknown) =>
    setError(cause instanceof Error ? cause.message : t("error.generic"))

  const saveRoom = useMutation({
    mutationFn: () =>
      dstApi.saveCluster(uuid, {
        name: room.name,
        description: room.description,
        password: room.password,
        maxPlayers: Number(room.maxPlayers) || 6,
        gameMode: room.gameMode,
        intention: room.intention,
        language: room.language,
        offline: room.offline,
        pvp: room.pvp,
        pauseWhenEmpty: room.pauseWhenEmpty,
        voteEnabled: room.voteEnabled,
        ...(room.clusterToken.trim()
          ? { clusterToken: room.clusterToken.trim() }
          : {}),
        ...(room.clearToken ? { clearToken: true } : {}),
      }),
    onSuccess: () => {
      setRoom((current) => ({ ...current, clusterToken: "" }))
      setError("")
      setNotice(t("server.dst.savedRoom"))
      void queryClient.invalidateQueries({
        queryKey: ["server", uuid, "dst", "cluster"],
      })
    },
    onError,
  })

  const saveLists = useMutation({
    mutationFn: () =>
      dstApi.saveLists(uuid, {
        admins: splitLines(admins),
        whitelist: splitLines(whitelist),
        blocklist: splitLines(blocklist),
      }),
    onSuccess: () => {
      setError("")
      setNotice(t("server.dst.savedLists"))
      void queryClient.invalidateQueries({
        queryKey: ["server", uuid, "dst", "lists"],
      })
    },
    onError,
  })

  const command = useMutation({
    mutationFn: (action: string) =>
      dstApi.command(uuid, action, announce.trim() || undefined),
    onSuccess: () => {
      setError("")
      setNotice(t("server.dst.commandSent"))
    },
    onError,
  })

  if (cluster.isLoading) {
    return <Spinner />
  }

  return (
    <div className="flex flex-col gap-4">
      {(error || notice) && (
        <Alert variant={error ? "destructive" : "default"}>
          <AlertDescription>{error || notice}</AlertDescription>
        </Alert>
      )}

      <Tabs value={tab} onValueChange={(value) => setTab(value ?? "room")}>
        <TabsList>
          <TabsTrigger value="room">{t("server.dst.tabRoom")}</TabsTrigger>
          <TabsTrigger value="lists">{t("server.dst.tabLists")}</TabsTrigger>
          <TabsTrigger value="actions">
            {t("server.dst.tabActions")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="room" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("server.dst.sectionBasic")}</CardTitle>
              <CardDescription>
                {t("server.dst.sectionBasicHint")}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm">
                  {t("server.dst.name")}
                  <Input
                    value={room.name}
                    onChange={(event) =>
                      setRoom((current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  {t("server.dst.password")}
                  <Input
                    value={room.password}
                    onChange={(event) =>
                      setRoom((current) => ({
                        ...current,
                        password: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1.5 text-sm">
                {t("server.dst.description")}
                <textarea
                  rows={2}
                  value={room.description}
                  className="w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                  onChange={(event) =>
                    setRoom((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1.5 text-sm">
                  {t("server.dst.maxPlayers")}
                  <Input
                    type="number"
                    min={1}
                    max={64}
                    value={room.maxPlayers}
                    onChange={(event) =>
                      setRoom((current) => ({
                        ...current,
                        maxPlayers: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  {t("server.dst.gameMode")}
                  <select
                    className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none dark:bg-input/30"
                    value={room.gameMode}
                    onChange={(event) =>
                      setRoom((current) => ({
                        ...current,
                        gameMode: event.target.value,
                      }))
                    }
                  >
                    <option value="survival">
                      {t("server.dst.gameModeSurvival")}
                    </option>
                    <option value="endless">
                      {t("server.dst.gameModeEndless")}
                    </option>
                    <option value="wilderness">
                      {t("server.dst.gameModeWilderness")}
                    </option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  {t("server.dst.intention")}
                  <select
                    className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none dark:bg-input/30"
                    value={room.intention}
                    onChange={(event) =>
                      setRoom((current) => ({
                        ...current,
                        intention: event.target.value,
                      }))
                    }
                  >
                    <option value="cooperative">
                      {t("server.dst.intentionCooperative")}
                    </option>
                    <option value="social">
                      {t("server.dst.intentionSocial")}
                    </option>
                    <option value="competitive">
                      {t("server.dst.intentionCompetitive")}
                    </option>
                    <option value="madness">
                      {t("server.dst.intentionMadness")}
                    </option>
                  </select>
                </label>
              </div>

              {[
                { key: "offline", label: t("server.dst.offline") },
                { key: "pvp", label: t("server.dst.pvp") },
                {
                  key: "pauseWhenEmpty",
                  label: t("server.dst.pauseWhenEmpty"),
                },
                { key: "voteEnabled", label: t("server.dst.voteEnabled") },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-4 text-sm"
                >
                  <span>{item.label}</span>
                  <Switch
                    checked={room[item.key as keyof typeof room] as boolean}
                    onCheckedChange={(checked) =>
                      setRoom((current) => ({
                        ...current,
                        [item.key]: Boolean(checked),
                      }))
                    }
                  />
                </label>
              ))}

              <label className="flex flex-col gap-1.5 text-sm">
                {t("server.dst.clusterToken")}
                <Input
                  type="password"
                  value={room.clusterToken}
                  placeholder={t("server.dst.tokenPlaceholder")}
                  onChange={(event) =>
                    setRoom((current) => ({
                      ...current,
                      clusterToken: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="flex items-center justify-between gap-4 text-sm">
                <span>{t("server.dst.clearToken")}</span>
                <Switch
                  checked={room.clearToken}
                  onCheckedChange={(checked) =>
                    setRoom((current) => ({
                      ...current,
                      clearToken: Boolean(checked),
                    }))
                  }
                />
              </label>

              <div>
                <Button
                  size="sm"
                  disabled={saveRoom.isPending}
                  onClick={() => saveRoom.mutate()}
                >
                  {saveRoom.isPending && <Spinner />}
                  <SaveIcon />
                  {t("server.dst.saveRoom")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="lists" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("server.dst.sectionLists")}</CardTitle>
              <CardDescription>
                {t("server.dst.sectionListsHint")}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {[
                {
                  value: admins,
                  set: setAdmins,
                  label: t("server.dst.admins"),
                },
                {
                  value: whitelist,
                  set: setWhitelist,
                  label: t("server.dst.whitelist"),
                },
                {
                  value: blocklist,
                  set: setBlocklist,
                  label: t("server.dst.blocklist"),
                },
              ].map((item) => (
                <label
                  key={item.label}
                  className="flex flex-col gap-1.5 text-sm"
                >
                  {item.label}
                  <textarea
                    rows={4}
                    value={item.value}
                    placeholder={t("server.dst.listPlaceholder")}
                    className="w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 font-mono text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                    onChange={(event) => item.set(event.target.value)}
                  />
                </label>
              ))}
              <div>
                <Button
                  size="sm"
                  disabled={saveLists.isPending}
                  onClick={() => saveLists.mutate()}
                >
                  {saveLists.isPending && <Spinner />}
                  <SaveIcon />
                  {t("server.dst.saveLists")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="actions" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("server.dst.sectionLive")}</CardTitle>
              <CardDescription>{t("server.dst.actionsHint")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <label className="flex flex-col gap-1.5 text-sm">
                {t("server.dst.announce")}
                <div className="flex gap-2">
                  <Input
                    value={announce}
                    onChange={(event) => setAnnounce(event.target.value)}
                  />
                  <Button
                    size="sm"
                    disabled={!announce.trim() || command.isPending}
                    onClick={() => command.mutate("announce")}
                  >
                    {t("server.dst.send")}
                  </Button>
                </div>
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={command.isPending}
                  onClick={() => command.mutate("save")}
                >
                  {t("server.dst.actionSave")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={command.isPending}
                  onClick={() => command.mutate("listPlayers")}
                >
                  {t("server.dst.actionListPlayers")}
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => setConfirmAction("reset")}
                >
                  {t("server.dst.actionReset")}
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => setConfirmAction("regenerate")}
                >
                  {t("server.dst.actionRegenerate")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog
        open={confirmAction !== null}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmAction === "regenerate"
                ? t("server.dst.actionRegenerate")
                : t("server.dst.actionReset")}
            </DialogTitle>
            <DialogDescription>
              {confirmAction === "regenerate"
                ? t("server.dst.confirmRegenerate")
                : t("server.dst.confirmReset")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmAction(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={command.isPending}
              onClick={() => {
                if (confirmAction) {
                  command.mutate(confirmAction)
                }
                setConfirmAction(null)
              }}
            >
              {command.isPending && <Spinner />}
              {t("common.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
