export type McEdition = "java" | "bedrock"

export type McControl = "switch" | "number" | "text" | "segmented" | "select"

export type McOption = { value: string; labelKey: string }

export type McFieldDef = {
  id: string
  key: string
  edition: "both" | "java" | "bedrock"
  control: McControl
  group: "security" | "world" | "performance" | "display" | "more"
  defaultValue: string | number | boolean
  options?: McOption[]
  min?: number
  max?: number
  expertOnly?: boolean
  dangerWhenFalse?: boolean
}

export const MC_FIELD_GROUPS = [
  "security",
  "world",
  "performance",
  "display",
  "more",
] as const

export const MC_FIELD_GROUP_SECTION: Record<string, string> = {
  security: "sectionAccess",
  world: "sectionPlay",
  performance: "sectionPerf",
  display: "sectionDisplay",
  more: "sectionMore",
}

export const MC_FIELD_GROUP_HINT: Record<string, string> = {
  security: "sectionAccessHint",
  world: "sectionPlayHint",
  performance: "sectionPerfHint",
  display: "sectionDisplayHint",
}

export const SERVER_PROPERTY_FIELDS: McFieldDef[] = [
  { id: "onlineMode", key: "online-mode", edition: "both", control: "switch", group: "security", defaultValue: true, dangerWhenFalse: true },
  { id: "whitelistEnabled", key: "white-list", edition: "both", control: "switch", group: "security", defaultValue: false },
  { id: "enforceSecureProfile", key: "enforce-secure-profile", edition: "java", control: "switch", group: "security", defaultValue: true, expertOnly: true },
  { id: "hideOnlinePlayers", key: "hide-online-players", edition: "java", control: "switch", group: "security", defaultValue: false, expertOnly: true },
  { id: "preventProxyConnections", key: "prevent-proxy-connections", edition: "java", control: "switch", group: "security", defaultValue: false, expertOnly: true },
  { id: "pvp", key: "pvp", edition: "java", control: "switch", group: "world", defaultValue: true },
  { id: "allowCheats", key: "allow-cheats", edition: "bedrock", control: "switch", group: "world", defaultValue: false },
  {
    id: "difficulty",
    key: "difficulty",
    edition: "both",
    control: "segmented",
    group: "world",
    defaultValue: "easy",
    options: [
      { value: "peaceful", labelKey: "difficulty.peaceful" },
      { value: "easy", labelKey: "difficulty.easy" },
      { value: "normal", labelKey: "difficulty.normal" },
      { value: "hard", labelKey: "difficulty.hard" },
    ],
  },
  {
    id: "gamemode",
    key: "gamemode",
    edition: "both",
    control: "segmented",
    group: "world",
    defaultValue: "survival",
    options: [
      { value: "survival", labelKey: "gamemode.survival" },
      { value: "creative", labelKey: "gamemode.creative" },
      { value: "adventure", labelKey: "gamemode.adventure" },
      { value: "spectator", labelKey: "gamemode.spectator" },
    ],
  },
  { id: "hardcore", key: "hardcore", edition: "java", control: "switch", group: "world", defaultValue: false },
  { id: "maxPlayers", key: "max-players", edition: "both", control: "number", group: "world", defaultValue: 20, min: 1, max: 999 },
  { id: "spawnProtection", key: "spawn-protection", edition: "java", control: "number", group: "world", defaultValue: 16, min: 0, max: 256 },
  { id: "allowNether", key: "allow-nether", edition: "java", control: "switch", group: "world", defaultValue: true, expertOnly: true },
  { id: "spawnAnimals", key: "spawn-animals", edition: "java", control: "switch", group: "world", defaultValue: true, expertOnly: true },
  { id: "spawnNpcs", key: "spawn-npcs", edition: "java", control: "switch", group: "world", defaultValue: true, expertOnly: true },
  { id: "generateStructures", key: "generate-structures", edition: "java", control: "switch", group: "world", defaultValue: true, expertOnly: true },
  { id: "levelName", key: "level-name", edition: "java", control: "text", group: "world", defaultValue: "world", expertOnly: true },
  { id: "levelType", key: "level-type", edition: "java", control: "text", group: "world", defaultValue: "minecraft\\:normal", expertOnly: true },
  { id: "levelSeed", key: "level-seed", edition: "java", control: "text", group: "world", defaultValue: "", expertOnly: true },
  { id: "viewDistance", key: "view-distance", edition: "both", control: "number", group: "performance", defaultValue: 10, min: 2, max: 32 },
  { id: "simulationDistance", key: "simulation-distance", edition: "java", control: "number", group: "performance", defaultValue: 10, min: 3, max: 32 },
  { id: "tickDistance", key: "tick-distance", edition: "bedrock", control: "number", group: "performance", defaultValue: 4, min: 4, max: 12 },
  { id: "networkCompression", key: "network-compression-threshold", edition: "java", control: "number", group: "performance", defaultValue: 256, min: -1, max: 1024, expertOnly: true },
  { id: "maxWorldSize", key: "max-world-size", edition: "java", control: "number", group: "performance", defaultValue: 29999984, min: 1, max: 29999984, expertOnly: true },
  { id: "playerIdleTimeout", key: "player-idle-timeout", edition: "java", control: "number", group: "performance", defaultValue: 0, min: 0, max: 1440, expertOnly: true },
  { id: "motd", key: "motd", edition: "java", control: "text", group: "display", defaultValue: "A Minecraft Server" },
  { id: "serverName", key: "server-name", edition: "bedrock", control: "text", group: "display", defaultValue: "Dedicated Server" },
  { id: "enableStatus", key: "enable-status", edition: "java", control: "switch", group: "display", defaultValue: true, expertOnly: true },
  { id: "allowFlight", key: "allow-flight", edition: "java", control: "switch", group: "more", defaultValue: false },
  { id: "enableCommandBlock", key: "enable-command-block", edition: "java", control: "switch", group: "more", defaultValue: false },
  { id: "forceGamemode", key: "force-gamemode", edition: "java", control: "switch", group: "more", defaultValue: false },
  { id: "spawnMonsters", key: "spawn-monsters", edition: "java", control: "switch", group: "more", defaultValue: true },
  {
    id: "defaultPlayerPermissionLevel",
    key: "default-player-permission-level",
    edition: "bedrock",
    control: "select",
    group: "more",
    defaultValue: "member",
    options: [
      { value: "visitor", labelKey: "permission.visitor" },
      { value: "member", labelKey: "permission.member" },
      { value: "operator", labelKey: "permission.operator" },
    ],
  },
  { id: "texturepackRequired", key: "texturepack-required", edition: "bedrock", control: "switch", group: "more", defaultValue: false },
  { id: "requireResourcePack", key: "require-resource-pack", edition: "java", control: "switch", group: "more", defaultValue: false, expertOnly: true },
  { id: "resourcePack", key: "resource-pack", edition: "java", control: "text", group: "more", defaultValue: "", expertOnly: true },
]

export type McConfigFileDef = {
  id: string
  kind: "properties" | "yaml"
  relativePaths: string[]
  absoluteFallbacks: string[]
  nameKey: string
  descKey: string
  edition: "both" | "java"
  expertOnly: boolean
}

export const MC_CONFIG_FILES: McConfigFileDef[] = [
  {
    id: "server-properties",
    kind: "properties",
    relativePaths: ["server.properties"],
    absoluteFallbacks: [
      "/server.properties",
      "/server/server.properties",
      "/minecraft/server.properties",
      "/game/server.properties",
    ],
    nameKey: "serverProperties",
    descKey: "serverPropertiesDesc",
    edition: "both",
    expertOnly: false,
  },
  {
    id: "spigot",
    kind: "yaml",
    relativePaths: ["spigot.yml"],
    absoluteFallbacks: ["/spigot.yml", "/server/spigot.yml", "/game/spigot.yml"],
    nameKey: "spigot",
    descKey: "spigotDesc",
    edition: "java",
    expertOnly: true,
  },
  {
    id: "bukkit",
    kind: "yaml",
    relativePaths: ["bukkit.yml"],
    absoluteFallbacks: ["/bukkit.yml", "/server/bukkit.yml", "/game/bukkit.yml"],
    nameKey: "bukkit",
    descKey: "bukkitDesc",
    edition: "java",
    expertOnly: true,
  },
  {
    id: "paper-global",
    kind: "yaml",
    relativePaths: ["config/paper-global.yml", "paper.yml"],
    absoluteFallbacks: [
      "/config/paper-global.yml",
      "/paper.yml",
      "/server/config/paper-global.yml",
      "/game/config/paper-global.yml",
    ],
    nameKey: "paperGlobal",
    descKey: "paperGlobalDesc",
    edition: "java",
    expertOnly: true,
  },
  {
    id: "paper-world-defaults",
    kind: "yaml",
    relativePaths: ["config/paper-world-defaults.yml"],
    absoluteFallbacks: [
      "/config/paper-world-defaults.yml",
      "/server/config/paper-world-defaults.yml",
      "/game/config/paper-world-defaults.yml",
    ],
    nameKey: "paperWorldDefaults",
    descKey: "paperWorldDefaultsDesc",
    edition: "java",
    expertOnly: true,
  },
]

export type McYamlFieldDef = {
  id: string
  path: string
  control: "switch" | "number" | "text"
  group: "network" | "messages" | "spawning" | "performance" | "misc"
  defaultValue: string | number | boolean
  min?: number
  max?: number
}

export const MC_YAML_GROUP_ORDER = [
  "network",
  "messages",
  "spawning",
  "performance",
  "misc",
] as const

export const MC_YAML_FIELDS: Record<string, McYamlFieldDef[]> = {
  spigot: [
    { id: "spigotBungeecord", path: "settings.bungeecord", control: "switch", group: "network", defaultValue: false },
    { id: "spigotRestartOnCrash", path: "settings.restart-on-crash", control: "switch", group: "misc", defaultValue: true },
    { id: "spigotTimeoutTime", path: "settings.timeout-time", control: "number", group: "network", defaultValue: 60, min: 10, max: 600 },
    { id: "spigotSampleCount", path: "settings.sample-count", control: "number", group: "performance", defaultValue: 12, min: 0, max: 100 },
    { id: "spigotMsgWhitelist", path: "messages.whitelist", control: "text", group: "messages", defaultValue: "You are not whitelisted on this server!" },
    { id: "spigotMsgUnknown", path: "messages.unknown-command", control: "text", group: "messages", defaultValue: 'Unknown command. Type "/help" for help.' },
    { id: "spigotMsgFull", path: "messages.server-full", control: "text", group: "messages", defaultValue: "The server is full!" },
    { id: "spigotMobSpawnRange", path: "world-settings.default.mob-spawn-range", control: "number", group: "spawning", defaultValue: 8, min: 1, max: 128 },
    { id: "spigotItemDespawn", path: "world-settings.default.item-despawn-rate", control: "number", group: "performance", defaultValue: 6000, min: 0, max: 60000 },
  ],
  bukkit: [
    { id: "bukkitAllowEnd", path: "settings.allow-end", control: "switch", group: "misc", defaultValue: true },
    { id: "bukkitWarnOverload", path: "settings.warn-on-overload", control: "switch", group: "misc", defaultValue: true },
    { id: "bukkitSpawnMonsters", path: "spawn-limits.monsters", control: "number", group: "spawning", defaultValue: 70, min: 0, max: 1000 },
    { id: "bukkitSpawnAnimals", path: "spawn-limits.animals", control: "number", group: "spawning", defaultValue: 15, min: 0, max: 1000 },
    { id: "bukkitSpawnWater", path: "spawn-limits.water-animals", control: "number", group: "spawning", defaultValue: 5, min: 0, max: 500 },
    { id: "bukkitTicksMonsters", path: "ticks-per.monster-spawns", control: "number", group: "spawning", defaultValue: 1, min: 1, max: 200 },
    { id: "bukkitTicksAnimals", path: "ticks-per.animal-spawns", control: "number", group: "spawning", defaultValue: 400, min: 1, max: 4000 },
  ],
  "paper-global": [
    { id: "paperVelocityEnabled", path: "proxies.velocity.enabled", control: "switch", group: "network", defaultValue: false },
    { id: "paperVelocityOnline", path: "proxies.velocity.online-mode", control: "switch", group: "network", defaultValue: true },
    { id: "paperBungeeEnabled", path: "proxies.bungee-cord.enabled", control: "switch", group: "network", defaultValue: false },
    { id: "paperPlayerLatency", path: "chunk-loading.basic.player-max-chunk-send-rate", control: "number", group: "performance", defaultValue: 75, min: 1, max: 1000 },
  ],
  "paper-world-defaults": [
    { id: "paperPerPlayerMobs", path: "entities.spawning.per-player-mob-spawns", control: "switch", group: "spawning", defaultValue: true },
    { id: "paperMaxAutoSave", path: "chunks.max-auto-save-chunks-per-tick", control: "number", group: "performance", defaultValue: 24, min: 1, max: 200 },
    { id: "paperDelayUnload", path: "chunks.delay-chunk-unloads-by", control: "text", group: "performance", defaultValue: "10s" },
    { id: "paperOptimizeExplosions", path: "environment.optimize-explosions", control: "switch", group: "performance", defaultValue: true },
  ],
}

export function parseProperties(content: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const line of String(content ?? "").split(/\r?\n/)) {
    if (/^\s*(?:[#!;].*)?$/.test(line)) {
      continue
    }
    const index = line.indexOf("=")
    if (index < 0) {
      continue
    }
    const key = line.slice(0, index).trim()
    if (key) {
      result[key] = line.slice(index + 1)
    }
  }
  return result
}

export function serializeProperties(
  content: string,
  updates: Record<string, string>
): string {
  const entries = Object.entries(updates ?? {}).filter(([key]) =>
    Boolean(String(key ?? "").trim())
  )
  if (entries.length === 0) {
    return String(content ?? "")
  }
  const pending = new Map(entries.map(([key, value]) => [key, String(value)]))
  const lines = String(content ?? "").split(/\r?\n/)
  const hasTrailingNewline =
    String(content ?? "").endsWith("\n") || String(content ?? "").endsWith("\r\n")
  if (lines.length && lines[lines.length - 1] === "") {
    lines.pop()
  }
  const next = lines.map((line) => {
    if (/^\s*(?:[#!;].*)?$/.test(line)) {
      return line
    }
    const index = line.indexOf("=")
    if (index < 0) {
      return line
    }
    const key = line.slice(0, index).trim()
    if (!pending.has(key)) {
      return line
    }
    const value = pending.get(key) as string
    pending.delete(key)
    return `${line.slice(0, index)}=${value}`
  })
  for (const [key, value] of pending) {
    next.push(`${key}=${value}`)
  }
  let out = next.join("\n")
  if (hasTrailingNewline || !String(content ?? "")) {
    out += "\n"
  }
  return out
}

export function parseBool(value: unknown, fallback = false): boolean {
  if (value == null || value === "") {
    return fallback
  }
  const normalized = String(value).trim().toLowerCase()
  if (
    normalized === "true" ||
    normalized === "1" ||
    normalized === "yes" ||
    normalized === "on"
  ) {
    return true
  }
  if (
    normalized === "false" ||
    normalized === "0" ||
    normalized === "no" ||
    normalized === "off"
  ) {
    return false
  }
  return fallback
}

export function intOrDefault(value: unknown, fallback: number): number {
  if (value == null || value === "") {
    return fallback
  }
  const parsed = Number.parseInt(String(value).trim(), 10)
  return Number.isFinite(parsed) ? parsed : fallback
}

export function clampNumber(
  value: unknown,
  min: number | undefined,
  max: number | undefined,
  fallback: number
): number {
  let n = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(n)) {
    n = fallback
  }
  if (min != null) {
    n = Math.max(min, n)
  }
  if (max != null) {
    n = Math.min(max, n)
  }
  return Math.trunc(n)
}

/* ---------- Lightweight YAML scalar helpers (block mappings only) ---------- */

type YamlLine = {
  indent: number
  key: string
  value: string
  rawValue: string
}

function unquoteYamlScalar(raw: string): string {
  let value = raw.trim()
  // strip trailing inline comment not inside quotes
  let inSingle = false
  let inDouble = false
  for (let i = 0; i < value.length; i++) {
    const ch = value[i]
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle
    } else if (ch === '"' && !inSingle) {
      if (value[i - 1] !== "\\") {
        inDouble = !inDouble
      }
    } else if (ch === "#" && !inSingle && !inDouble && (i === 0 || /\s/.test(value[i - 1]))) {
      value = value.slice(0, i).trimEnd()
      break
    }
  }
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    return value.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\")
  }
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replace(/''/g, "'")
  }
  return value
}

function parseYamlLines(content: string): YamlLine[] {
  const lines: YamlLine[] = []
  for (const line of String(content ?? "").split(/\r?\n/)) {
    const match = /^(\s*)([^\s#:][^:]*?):(.*)$/.exec(line)
    if (!match) {
      continue
    }
    const indent = match[1].replace(/\t/g, "  ").length
    const key = match[2].trim()
    const remainder = match[3]
    const rawValue = remainder.trim()
    if (rawValue === "" || rawValue.startsWith("#")) {
      continue
    }
    lines.push({ indent, key, value: unquoteYamlScalar(remainder), rawValue })
  }
  return lines
}

export function readYamlScalarMap(content: string): Record<string, string> {
  const result: Record<string, string> = {}
  const stack: { indent: number; key: string }[] = []
  for (const line of parseYamlLines(content)) {
    while (stack.length && stack[stack.length - 1].indent >= line.indent) {
      stack.pop()
    }
    stack.push({ indent: line.indent, key: line.key })
    const path = stack.map((item) => item.key).join(".")
    result[path] = line.value
  }
  return result
}

/**
 * Rewrites scalar values for the given dotted paths, leaving comments and
 * formatting of other lines intact. Missing paths are ignored (they are not
 * appended) so we never produce invalid YAML.
 */
export function writeYamlScalarMap(
  content: string,
  updates: Record<string, string>
): string {
  const eol = String(content ?? "").includes("\r\n") ? "\r\n" : "\n"
  const lines = String(content ?? "").split(/\r?\n/)
  const stack: { indent: number; key: string }[] = []
  const remaining = new Map(Object.entries(updates))
  const next = lines.map((line) => {
    const match = /^(\s*)([^\s#:][^:]*?):(.*)$/.exec(line)
    if (!match) {
      return line
    }
    const indent = match[1].replace(/\t/g, "  ").length
    const key = match[2].trim()
    const remainder = match[3]
    const rawValue = remainder.trim()
    while (stack.length && stack[stack.length - 1].indent >= indent) {
      stack.pop()
    }
    stack.push({ indent, key })
    if (rawValue === "" || rawValue.startsWith("#")) {
      return line
    }
    const path = stack.map((item) => item.key).join(".")
    if (!remaining.has(path)) {
      return line
    }
    const value = remaining.get(path) as string
    remaining.delete(path)
    // preserve spacing before the value and any trailing inline comment
    let valuePart = remainder
    let trailingComment = ""
    let inSingle = false
    let inDouble = false
    for (let i = 0; i < valuePart.length; i++) {
      const ch = valuePart[i]
      if (ch === "'" && !inDouble) {
        inSingle = !inSingle
      } else if (ch === '"' && !inSingle && valuePart[i - 1] !== "\\") {
        inDouble = !inDouble
      } else if (ch === "#" && !inSingle && !inDouble && /\s/.test(valuePart[i - 1] ?? "")) {
        trailingComment = " " + valuePart.slice(i).trim()
        valuePart = valuePart.slice(0, i).trimEnd()
        break
      }
    }
    const leadingSpaces = /^\s*/.exec(valuePart)?.[0] ?? " "
    const needsQuotes = /^[\s'"[\]{}#&*!|>%@`,?:-]|:\s|#/.test(value) || value === ""
    const rendered = needsQuotes
      ? `'${value.replace(/'/g, "''")}'`
      : value
    return `${match[1]}${match[2]}:${leadingSpaces || " "}${rendered}${trailingComment}`
  })
  return next.join(eol)
}
