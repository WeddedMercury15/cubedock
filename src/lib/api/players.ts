import { agentRequest } from "./agent"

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

export const playersApi = {
  list: (uuid: string, world?: string) =>
    agentRequest<PlayersResponse>(uuid, "/players", {
      query: world ? { world } : undefined,
    }),
}
