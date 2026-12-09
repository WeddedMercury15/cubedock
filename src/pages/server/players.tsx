import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import { RefreshCwIcon, SearchIcon, UserIcon } from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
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
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/i18n"
import {
  playersApi,
  type InventorySlot,
  type PlayerInfo,
  type PlayerInventory,
} from "@/lib/api/players"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

function range(start: number, end: number) {
  return Array.from(
    { length: Math.max(0, end - start) },
    (_, index) => start + index
  )
}

function cloneInventory(data: PlayerInventory): PlayerInventory {
  return {
    ...data,
    inventory: data.inventory.map((slot) => ({ ...slot })),
    enderChest: data.enderChest.map((slot) => ({ ...slot })),
  }
}

export function ServerPlayersPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const [world, setWorld] = useState("")
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<PlayerInfo | null>(null)
  const [tab, setTab] = useState("inventory")
  const [draft, setDraft] = useState<PlayerInventory | null>(null)
  const [dirty, setDirty] = useState(false)
  const [editing, setEditing] = useState<{
    list: "inventory" | "enderChest"
    index: number
    id: string
    count: string
  } | null>(null)
  const [error, setError] = useState("")

  const players = useQuery({
    queryKey: ["server", uuid, "players", world],
    queryFn: () => playersApi.list(uuid, world || undefined),
    enabled: Boolean(uuid),
  })

  const inventory = useQuery({
    queryKey: ["server", uuid, "player-inventory", selected?.uuid, world],
    queryFn: () =>
      playersApi.inventory(uuid, selected?.uuid ?? "", world || undefined),
    enabled: Boolean(uuid && selected),
  })

  useEffect(() => {
    if (inventory.data) {
      setDraft(cloneInventory(inventory.data))
      setDirty(false)
      setError("")
    }
  }, [inventory.data])

  const save = useMutation({
    mutationFn: () => {
      if (!selected || !draft) {
        throw new Error(t("server.players.inventoryLoadFailed"))
      }
      return playersApi.saveInventory(uuid, {
        uuid: selected.uuid,
        world: world || players.data?.world || undefined,
        inventory: draft.inventory,
        enderChest: draft.enderChest,
        curios: inventory.data?.curios,
        backpacks: inventory.data?.backpacks,
      })
    },
    onSuccess: () => {
      setDirty(false)
      setError("")
      void queryClient.invalidateQueries({
        queryKey: ["server", uuid, "player-inventory", selected?.uuid, world],
      })
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

  const worlds = players.data?.worlds ?? []
  const rows = (players.data?.players ?? []).filter((player) => {
    const name = player.name ?? player.username ?? ""
    return name.toLowerCase().includes(query.trim().toLowerCase())
  })

  function updateSlot(index: number, slot: InventorySlot | null) {
    if (!draft) {
      return
    }
    setDraft((current) => {
      if (!current) {
        return current
      }
      const list = [...current[editing?.list ?? "inventory"]]
      list[index] = slot ?? {}
      return { ...current, [editing?.list ?? "inventory"]: list }
    })
    setDirty(true)
  }

  function openSlot(list: "inventory" | "enderChest", index: number) {
    const slot = draft?.[list][index]
    setEditing({
      list,
      index,
      id: typeof slot?.id === "string" ? slot.id : "",
      count: String(slot?.count ?? 1),
    })
  }

  function saveSlot() {
    if (!editing) {
      return
    }
    const id = editing.id.trim()
    const count = Number(editing.count) || 0
    updateSlot(editing.index, id && count > 0 ? { id, count } : null)
    setEditing(null)
  }

  const inventorySlots = draft?.inventory ?? []
  const enderSlots = draft?.enderChest ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.players.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.players.description")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {worlds.length > 1 && (
            <select
              value={world || players.data?.world || ""}
              className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
              onChange={(event) => setWorld(event.target.value)}
            >
              {worlds.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={players.isFetching}
            onClick={() => void players.refetch()}
          >
            {players.isFetching ? <Spinner /> : <RefreshCwIcon />}
            {t("common.refresh")}
          </Button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          className="pl-8"
          placeholder={t("server.players.searchPlaceholder")}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {players.isLoading ? (
        <LoadingState />
      ) : players.isError ? (
        <ErrorState
          message={
            players.error instanceof Error ? players.error.message : undefined
          }
          onRetry={() => void players.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState title={t("server.players.empty")} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((player) => {
            const name = player.name ?? player.username ?? player.uuid
            return (
              <button
                key={player.uuid}
                type="button"
                className="flex items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50"
                onClick={() => {
                  setSelected(player)
                  setDraft(null)
                  setDirty(false)
                  setTab("inventory")
                  setError("")
                }}
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <UserIcon className="size-5" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {player.lastSeen || player.lastPlayed
                      ? formatDateTime(player.lastSeen ?? player.lastPlayed)
                      : player.uuid}
                  </span>
                </div>
                {player.online && (
                  <Badge className="border-transparent bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    {t("server.players.online")}
                  </Badge>
                )}
              </button>
            )
          })}
        </div>
      )}

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null)
            setDraft(null)
            setDirty(false)
          }
        }}
      >
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {selected?.name ?? selected?.username ?? selected?.uuid}
            </DialogTitle>
            <DialogDescription>
              {selected
                ? [
                    selected.uuid,
                    selected.world,
                    selected.gamemode,
                    selected.level !== undefined
                      ? `Lv.${selected.level}`
                      : undefined,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : ""}
            </DialogDescription>
          </DialogHeader>

          {inventory.isLoading ? (
            <LoadingState />
          ) : inventory.isError ? (
            <ErrorState
              message={
                inventory.error instanceof Error
                  ? inventory.error.message
                  : t("server.players.inventoryLoadFailed")
              }
              onRetry={() => void inventory.refetch()}
            />
          ) : draft ? (
            <div className="flex max-h-[65vh] flex-col gap-3 overflow-y-auto">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <Tabs
                value={tab}
                onValueChange={(value) => setTab(value ?? "inventory")}
              >
                <TabsList>
                  <TabsTrigger value="inventory">
                    {t("server.players.inventory")}
                  </TabsTrigger>
                  <TabsTrigger value="ender">
                    {t("server.players.enderChest")}
                  </TabsTrigger>
                </TabsList>
                <TabsContent
                  value="inventory"
                  className="mt-4 flex flex-col gap-4"
                >
                  <SlotSection
                    title={t("server.players.armor")}
                    columns={4}
                    slots={[36, 37, 38, 39].map(
                      (index) => inventorySlots[index]
                    )}
                    onSelect={(offset) =>
                      openSlot("inventory", [36, 37, 38, 39][offset])
                    }
                    uuid={uuid}
                  />
                  <SlotSection
                    title={t("server.players.mainInventory")}
                    slots={range(9, 36).map((index) => inventorySlots[index])}
                    onSelect={(offset) => openSlot("inventory", 9 + offset)}
                    uuid={uuid}
                  />
                  <SlotSection
                    title={t("server.players.hotbar")}
                    slots={range(0, 9).map((index) => inventorySlots[index])}
                    onSelect={(offset) => openSlot("inventory", offset)}
                    uuid={uuid}
                  />
                  <SlotSection
                    title={t("server.players.offhand")}
                    columns={4}
                    slots={[inventorySlots[40]]}
                    onSelect={() => openSlot("inventory", 40)}
                    uuid={uuid}
                  />
                </TabsContent>
                <TabsContent value="ender" className="mt-4">
                  <SlotSection
                    title={t("server.players.enderChest")}
                    slots={range(0, 27).map((index) => enderSlots[index])}
                    onSelect={(offset) => openSlot("enderChest", offset)}
                    uuid={uuid}
                  />
                </TabsContent>
              </Tabs>
            </div>
          ) : null}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setSelected(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!dirty || save.isPending || !draft}
              onClick={() => save.mutate()}
            >
              {save.isPending && <Spinner />}
              {t("server.players.saveInventory")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("server.players.editSlot")}</DialogTitle>
            <DialogDescription>
              {t("server.players.editSlotHint")}
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1.5 text-sm">
                {t("server.players.itemId")}
                <Input
                  value={editing.id}
                  placeholder="minecraft:diamond"
                  onChange={(event) =>
                    setEditing((value) =>
                      value ? { ...value, id: event.target.value } : value
                    )
                  }
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                {t("server.players.itemCount")}
                <Input
                  type="number"
                  min={1}
                  max={64}
                  value={editing.count}
                  onChange={(event) =>
                    setEditing((value) =>
                      value ? { ...value, count: event.target.value } : value
                    )
                  }
                />
              </label>
              <div className="flex justify-between gap-2">
                <Button
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => {
                    updateSlot(editing.index, null)
                    setEditing(null)
                  }}
                >
                  {t("server.players.clearSlot")}
                </Button>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setEditing(null)}>
                    {t("common.cancel")}
                  </Button>
                  <Button onClick={saveSlot}>{t("common.save")}</Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SlotSection({
  title,
  slots,
  columns = 9,
  uuid,
  onSelect,
}: {
  title: string
  slots: Array<InventorySlot | undefined>
  columns?: number
  uuid: string
  onSelect: (offset: number) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{title}</span>
      <div
        className="grid w-fit gap-1"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {slots.map((slot, index) => (
          <SlotButton
            key={index}
            uuid={uuid}
            slot={slot}
            onClick={() => onSelect(index)}
          />
        ))}
      </div>
    </div>
  )
}

function SlotButton({
  slot,
  uuid,
  onClick,
}: {
  slot?: InventorySlot
  uuid: string
  onClick: () => void
}) {
  const filled = Boolean(slot?.id) && Number(slot?.count ?? 0) > 0
  return (
    <button
      type="button"
      className={cn(
        "relative flex size-11 items-center justify-center rounded-md border bg-muted/40 p-1 transition-colors hover:bg-muted",
        !filled && "text-muted-foreground"
      )}
      title={filled ? `${slot?.id} ×${slot?.count}` : undefined}
      onClick={onClick}
    >
      {filled ? (
        <ItemIcon uuid={uuid} item={String(slot?.id)} />
      ) : (
        <span className="text-[10px]">+</span>
      )}
      {filled && Number(slot?.count ?? 0) > 1 && (
        <span className="absolute right-0.5 bottom-0 rounded bg-background/90 px-0.5 text-[10px] leading-none">
          {slot?.count}
        </span>
      )}
    </button>
  )
}

function ItemIcon({ uuid, item }: { uuid: string; item: string }) {
  const texture = useQuery({
    queryKey: ["server", uuid, "item-texture", item],
    queryFn: () => playersApi.itemTexture(uuid, item),
    staleTime: 10 * 60_000,
    retry: false,
  })

  useEffect(() => {
    return () => {
      if (texture.data) {
        URL.revokeObjectURL(texture.data)
      }
    }
  }, [texture.data])

  if (!texture.data) {
    return (
      <span className="text-[9px] break-all opacity-70">
        {item.split(":").pop()}
      </span>
    )
  }

  return <img src={texture.data} alt="" className="size-full object-contain" />
}
