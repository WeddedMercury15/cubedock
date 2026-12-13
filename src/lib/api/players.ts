import { agentFetch, agentRequest } from "./agent"

export type PlayerInfo = {
  uuid: string
  name?: string
  username?: string
  online?: boolean
  world?: string
  lastSeen?: string
  lastPlayed?: string
  gamemode?: string
  level?: number
}

export type PlayersResponse = {
  world?: string
  worlds?: string[]
  players?: PlayerInfo[]
}

export type InventorySlot = {
  id?: string
  count?: number
  [key: string]: unknown
}

export type PlayerInventory = {
  inventory: InventorySlot[]
  enderChest: InventorySlot[]
  curios?: Array<{ slots?: InventorySlot[]; cosmetics?: InventorySlot[] }>
  backpacks?: Array<{ slots?: InventorySlot[]; upgrades?: InventorySlot[] }>
}

export const playersApi = {
  list: (uuid: string, world?: string) =>
    agentRequest<PlayersResponse>(uuid, "/players", {
      query: world ? { world } : undefined,
    }),
  inventory: (uuid: string, playerUuid: string, world?: string) =>
    agentRequest<PlayerInventory>(uuid, "/players/inventory", {
      query: { uuid: playerUuid, ...(world ? { world } : {}) },
    }),
  saveInventory: (
    uuid: string,
    payload: {
      uuid: string
      world?: string
      inventory: InventorySlot[]
      enderChest: InventorySlot[]
      curios?: unknown[]
      backpacks?: unknown[]
    }
  ) =>
    agentRequest(uuid, "/players/inventory", { method: "PUT", body: payload }),
  itemTexture: async (uuid: string, item: string) => {
    const response = await agentFetch(uuid, "/players/texture", {
      query: { item },
    })
    const blob = await response.blob()
    return URL.createObjectURL(blob)
  },
}
