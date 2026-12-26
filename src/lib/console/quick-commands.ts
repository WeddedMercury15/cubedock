export type QuickCommandFamily = "minecraft" | "minecraft-bedrock" | "dst"

export type QuickCommandParamValues = Record<string, string>

export type QuickCommandSelectOption = {
  labelKey: string
  value: string
  families?: QuickCommandFamily[]
}

export type QuickCommandSelect = {
  key: string
  labelKey: string
  options: QuickCommandSelectOption[]
}

export type QuickCommandRisk = "safe" | "confirm" | "destructive"

export type QuickCommandDefinition = {
  id: string
  labelKey: string
  descKey?: string
  group: string
  icon: string
  risk: QuickCommandRisk
  params?: string[]
  optionalParams?: string[]
  selects?: QuickCommandSelect[]
  buildByGame: Partial<
    Record<QuickCommandFamily, (values: QuickCommandParamValues) => string>
  >
}

export type QuickCommandAction = {
  id: string
  labelKey: string
  descKey?: string
  group: string
  icon: string
  risk: QuickCommandRisk
  params?: string[]
  optionalParams?: string[]
  selects?: QuickCommandSelect[]
  family: QuickCommandFamily
  build: (values: QuickCommandParamValues) => string
}

export type QuickCommandGroup = {
  group: string
  actions: QuickCommandAction[]
}

const re = {
    on: { labelKey: 'server.console.quickCommands.choices.on', value: 'on' },
    off: { labelKey: 'server.console.quickCommands.choices.off', value: 'off' },
    trueFalse: [
      { labelKey: 'server.console.quickCommands.choices.on', value: 'true' },
      { labelKey: 'server.console.quickCommands.choices.off', value: 'false' },
    ],
    trueFalseQuery: [
      { labelKey: 'server.console.quickCommands.choices.on', value: 'true' },
      { labelKey: 'server.console.quickCommands.choices.off', value: 'false' },
      { labelKey: 'server.console.quickCommands.choices.query', value: 'query' },
    ],
  },
  ki: Record<string, { id: string; kind: string; on?: string; off?: string }> = {
    keepInventory: { id: 'minecraft:keep_inventory', kind: 'bool' },
    mobGriefing: { id: 'minecraft:mob_griefing', kind: 'bool' },
    doDaylightCycle: { id: 'minecraft:advance_time', kind: 'bool' },
    doWeatherCycle: { id: 'minecraft:advance_weather', kind: 'bool' },
    doFireTick: {
      id: 'minecraft:fire_spread_radius_around_player',
      kind: 'int',
      on: '128',
      off: '0',
    },
  };
function Ge(e: string, s: QuickCommandParamValues): string {
  const r = y(s, 'state'),
    a = ki[e],
    c = a?.id || e;
  if (r === 'query') return `gamerule ${c}`;
  if (a?.kind === 'int') {
    const o = r === 'false' || r === 'off' ? (a.off ?? '0') : (a.on ?? '128');
    return `gamerule ${c} ${o}`;
  }
  return `gamerule ${c} ${r === 'false' || r === 'off' ? 'false' : 'true'}`;
}
function _e(e: string, s: QuickCommandParamValues): string {
  const r = y(s, 'state');
  return r === 'query'
    ? `gamerule ${e}`
    : `gamerule ${e} ${r === 'false' || r === 'off' ? 'false' : 'true'}`;
}
const QUICK_COMMAND_GROUP_ORDER = ['chat', 'players', 'moderation', 'world', 'items', 'rules', 'server'];
function y(e: QuickCommandParamValues, s: string): string {
  return String(e[s] ?? '').trim();
}
function Ot(e: string, s: QuickCommandFamily): string {
  const r = String(e || '').trim();
  return r
    ? s === 'minecraft-bedrock' || /[\s"]/.test(r)
      ? r.startsWith('"') && r.endsWith('"')
        ? r
        : `"${r.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
      : r
    : '';
}
function nt(e: string): string {
  return String(e || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"');
}
function bi(e: unknown): QuickCommandFamily | null {
  const s = String(e || '')
    .toLowerCase()
    .trim();
  return s
    ? s === 'dont-starve-together' ||
      s === 'dst' ||
      s.includes('dont-starve') ||
      s.includes('dontstarve')
      ? 'dst'
      : s.includes('bedrock') || s === 'mcbe' || s === 'bds' || s === 'pocketmine'
        ? 'minecraft-bedrock'
        : s === 'minecraft' ||
            s.startsWith('minecraft') ||
            s === 'paper' ||
            s === 'purpur' ||
            s === 'spigot' ||
            s === 'bukkit' ||
            s === 'forge' ||
            s === 'fabric' ||
            s === 'neoforge' ||
            s === 'quilt' ||
            s === 'vanilla' ||
            s === 'folia' ||
            s === 'arclight' ||
            s === 'mohist' ||
            s === 'leaves'
          ? 'minecraft'
          : null
    : null;
}
function S(e: QuickCommandFamily, s: QuickCommandParamValues): string {
  return Ot(y(s, 'player'), e);
}
function ot(e: QuickCommandParamValues, s = '1'): string {
  const r = y(e, 'amount');
  return !r || !/^-?\d+(\.\d+)?$/.test(r) ? s : r;
}
const QUICK_COMMAND_DEFINITIONS: QuickCommandDefinition[] = [
  {
    id: 'broadcast',
    labelKey: 'server.console.quickCommands.actions.broadcast',
    descKey: 'server.console.quickCommands.actions.broadcastDesc',
    group: 'chat',
    icon: 'broadcast',
    risk: 'safe',
    params: ['message'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `say ${y(e, 'message')}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `say ${y(e, 'message')}`,
      dst: (e: QuickCommandParamValues) => `c_announce("${nt(y(e, 'message'))}")`,
    },
  },
  {
    id: 'tell',
    labelKey: 'server.console.quickCommands.actions.tell',
    descKey: 'server.console.quickCommands.actions.tellDesc',
    group: 'chat',
    icon: 'broadcast',
    risk: 'safe',
    params: ['player', 'message'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `tell ${S('minecraft', e)} ${y(e, 'message')}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `tell ${S('minecraft-bedrock', e)} ${y(e, 'message')}`,
    },
  },
  {
    id: 'list',
    labelKey: 'server.console.quickCommands.actions.listPlayers',
    descKey: 'server.console.quickCommands.actions.listPlayersDesc',
    group: 'players',
    icon: 'list',
    risk: 'safe',
    buildByGame: {
      minecraft: () => 'list',
      'minecraft-bedrock': () => 'list',
      dst: () => 'c_listallplayers()',
    },
  },
  {
    id: 'op',
    labelKey: 'server.console.quickCommands.actions.op',
    descKey: 'server.console.quickCommands.actions.opDesc',
    group: 'players',
    icon: 'op',
    risk: 'confirm',
    params: ['player'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `op ${S('minecraft', e)}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `op ${S('minecraft-bedrock', e)}`,
    },
  },
  {
    id: 'deop',
    labelKey: 'server.console.quickCommands.actions.deop',
    descKey: 'server.console.quickCommands.actions.deopDesc',
    group: 'players',
    icon: 'deop',
    risk: 'confirm',
    params: ['player'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `deop ${S('minecraft', e)}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `deop ${S('minecraft-bedrock', e)}`,
    },
  },
  {
    id: 'kick',
    labelKey: 'server.console.quickCommands.actions.kick',
    descKey: 'server.console.quickCommands.actions.kickDesc',
    group: 'players',
    icon: 'kick',
    risk: 'confirm',
    params: ['player', 'reason'],
    optionalParams: ['reason'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => {
        const s = y(e, 'reason');
        return s ? `kick ${S('minecraft', e)} ${s}` : `kick ${S('minecraft', e)}`;
      },
      'minecraft-bedrock': (e: QuickCommandParamValues) => {
        const s = y(e, 'reason');
        return s ? `kick ${S('minecraft-bedrock', e)} ${s}` : `kick ${S('minecraft-bedrock', e)}`;
      },
    },
  },
  {
    id: 'kill_player',
    labelKey: 'server.console.quickCommands.actions.killPlayer',
    descKey: 'server.console.quickCommands.actions.killPlayerDesc',
    group: 'players',
    icon: 'kill',
    risk: 'confirm',
    params: ['player'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `kill ${S('minecraft', e)}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `kill ${S('minecraft-bedrock', e)}`,
    },
  },
  {
    id: 'gamemode',
    labelKey: 'server.console.quickCommands.actions.gamemode',
    group: 'players',
    icon: 'gamemode',
    risk: 'confirm',
    params: ['player'],
    selects: [
      {
        key: 'mode',
        labelKey: 'server.console.quickCommands.params.mode',
        options: [
          { labelKey: 'server.console.quickCommands.choices.survival', value: 'survival' },
          { labelKey: 'server.console.quickCommands.choices.creative', value: 'creative' },
          { labelKey: 'server.console.quickCommands.choices.adventure', value: 'adventure' },
          {
            labelKey: 'server.console.quickCommands.choices.spectator',
            value: 'spectator',
            families: ['minecraft'],
          },
        ],
      },
    ],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `gamemode ${y(e, 'mode') || 'survival'} ${S('minecraft', e)}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) =>
        `gamemode ${y(e, 'mode') || 'survival'} ${S('minecraft-bedrock', e)}`,
    },
  },
  {
    id: 'tp_coords',
    labelKey: 'server.console.quickCommands.actions.tpCoords',
    descKey: 'server.console.quickCommands.actions.tpCoordsDesc',
    group: 'players',
    icon: 'tp',
    risk: 'confirm',
    params: ['player', 'x', 'y', 'z'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `tp ${S('minecraft', e)} ${y(e, 'x')} ${y(e, 'y')} ${y(e, 'z')}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) =>
        `tp ${S('minecraft-bedrock', e)} ${y(e, 'x')} ${y(e, 'y')} ${y(e, 'z')}`,
    },
  },
  {
    id: 'tp_to_player',
    labelKey: 'server.console.quickCommands.actions.tpToPlayer',
    descKey: 'server.console.quickCommands.actions.tpToPlayerDesc',
    group: 'players',
    icon: 'tp',
    risk: 'confirm',
    params: ['player', 'text'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `tp ${S('minecraft', e)} ${Ot(y(e, 'text'), 'minecraft')}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) =>
        `tp ${S('minecraft-bedrock', e)} ${Ot(y(e, 'text'), 'minecraft-bedrock')}`,
    },
  },
  {
    id: 'dst_godmode',
    labelKey: 'server.console.quickCommands.actions.godmode',
    descKey: 'server.console.quickCommands.actions.godmodeDesc',
    group: 'players',
    icon: 'god',
    risk: 'confirm',
    buildByGame: { dst: () => 'c_godmode()' },
  },
  {
    id: 'dst_supergodmode',
    labelKey: 'server.console.quickCommands.actions.supergodmode',
    descKey: 'server.console.quickCommands.actions.supergodmodeDesc',
    group: 'players',
    icon: 'god',
    risk: 'confirm',
    buildByGame: { dst: () => 'c_supergodmode()' },
  },
  {
    id: 'ban',
    labelKey: 'server.console.quickCommands.actions.ban',
    descKey: 'server.console.quickCommands.actions.banDesc',
    group: 'moderation',
    icon: 'ban',
    risk: 'confirm',
    params: ['player', 'reason'],
    optionalParams: ['reason'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => {
        const s = y(e, 'reason');
        return s ? `ban ${S('minecraft', e)} ${s}` : `ban ${S('minecraft', e)}`;
      },
      'minecraft-bedrock': (e: QuickCommandParamValues) => `ban ${S('minecraft-bedrock', e)}`,
    },
  },
  {
    id: 'unban',
    labelKey: 'server.console.quickCommands.actions.unban',
    descKey: 'server.console.quickCommands.actions.unbanDesc',
    group: 'moderation',
    icon: 'unban',
    risk: 'safe',
    params: ['player'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `pardon ${S('minecraft', e)}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `pardon ${S('minecraft-bedrock', e)}`,
    },
  },
  {
    id: 'ban_ip',
    labelKey: 'server.console.quickCommands.actions.banIp',
    descKey: 'server.console.quickCommands.actions.banIpDesc',
    group: 'moderation',
    icon: 'ban',
    risk: 'confirm',
    params: ['text'],
    buildByGame: { minecraft: (e: QuickCommandParamValues) => `ban-ip ${y(e, 'text')}` },
  },
  {
    id: 'pardon_ip',
    labelKey: 'server.console.quickCommands.actions.pardonIp',
    descKey: 'server.console.quickCommands.actions.pardonIpDesc',
    group: 'moderation',
    icon: 'unban',
    risk: 'safe',
    params: ['text'],
    buildByGame: { minecraft: (e: QuickCommandParamValues) => `pardon-ip ${y(e, 'text')}` },
  },
  {
    id: 'banlist',
    labelKey: 'server.console.quickCommands.actions.banlist',
    group: 'moderation',
    icon: 'list',
    risk: 'safe',
    buildByGame: { minecraft: () => 'banlist players' },
  },
  {
    id: 'whitelist_list',
    labelKey: 'server.console.quickCommands.actions.whitelistList',
    group: 'moderation',
    icon: 'whitelist',
    risk: 'safe',
    buildByGame: { minecraft: () => 'whitelist list', 'minecraft-bedrock': () => 'allowlist list' },
  },
  {
    id: 'whitelist_toggle',
    labelKey: 'server.console.quickCommands.actions.whitelistToggle',
    group: 'moderation',
    icon: 'whitelist',
    risk: 'confirm',
    selects: [
      { key: 'state', labelKey: 'server.console.quickCommands.params.state', options: [re.on, re.off] },
    ],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `whitelist ${y(e, 'state') || 'on'}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `allowlist ${y(e, 'state') || 'on'}`,
    },
  },
  {
    id: 'whitelist_add',
    labelKey: 'server.console.quickCommands.actions.whitelistAdd',
    descKey: 'server.console.quickCommands.actions.whitelistAddDesc',
    group: 'moderation',
    icon: 'whitelistAdd',
    risk: 'safe',
    params: ['player'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `whitelist add ${S('minecraft', e)}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `allowlist add ${S('minecraft-bedrock', e)}`,
    },
  },
  {
    id: 'whitelist_remove',
    labelKey: 'server.console.quickCommands.actions.whitelistRemove',
    descKey: 'server.console.quickCommands.actions.whitelistRemoveDesc',
    group: 'moderation',
    icon: 'whitelistRemove',
    risk: 'confirm',
    params: ['player'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `whitelist remove ${S('minecraft', e)}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `allowlist remove ${S('minecraft-bedrock', e)}`,
    },
  },
  {
    id: 'whitelist_reload',
    labelKey: 'server.console.quickCommands.actions.whitelistReload',
    descKey: 'server.console.quickCommands.actions.whitelistReloadDesc',
    group: 'moderation',
    icon: 'reload',
    risk: 'safe',
    buildByGame: {
      minecraft: () => 'whitelist reload',
      'minecraft-bedrock': () => 'allowlist reload',
    },
  },
  {
    id: 'save',
    labelKey: 'server.console.quickCommands.actions.save',
    descKey: 'server.console.quickCommands.actions.saveDesc',
    group: 'world',
    icon: 'save',
    risk: 'safe',
    buildByGame: { minecraft: () => 'save-all', dst: () => 'c_save()' },
  },
  {
    id: 'save_autosave',
    labelKey: 'server.console.quickCommands.actions.saveAutosave',
    group: 'world',
    icon: 'save',
    risk: 'confirm',
    selects: [
      { key: 'state', labelKey: 'server.console.quickCommands.params.state', options: [re.on, re.off] },
    ],
    buildByGame: { minecraft: (e: QuickCommandParamValues) => (y(e, 'state') === 'off' ? 'save-off' : 'save-on') },
  },
  {
    id: 'time_set',
    labelKey: 'server.console.quickCommands.actions.timeSet',
    group: 'world',
    icon: 'time',
    risk: 'safe',
    selects: [
      {
        key: 'time',
        labelKey: 'server.console.quickCommands.params.time',
        options: [
          { labelKey: 'server.console.quickCommands.choices.day', value: 'day' },
          { labelKey: 'server.console.quickCommands.choices.noon', value: 'noon' },
          { labelKey: 'server.console.quickCommands.choices.night', value: 'night' },
          { labelKey: 'server.console.quickCommands.choices.midnight', value: 'midnight' },
        ],
      },
    ],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `time set ${y(e, 'time') || 'day'}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `time set ${y(e, 'time') || 'day'}`,
    },
  },
  {
    id: 'weather_set',
    labelKey: 'server.console.quickCommands.actions.weatherSet',
    group: 'world',
    icon: 'weather',
    risk: 'safe',
    selects: [
      {
        key: 'weather',
        labelKey: 'server.console.quickCommands.params.weather',
        options: [
          { labelKey: 'server.console.quickCommands.choices.clear', value: 'clear' },
          { labelKey: 'server.console.quickCommands.choices.rain', value: 'rain' },
          { labelKey: 'server.console.quickCommands.choices.thunder', value: 'thunder' },
        ],
      },
    ],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `weather ${y(e, 'weather') || 'clear'}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `weather ${y(e, 'weather') || 'clear'}`,
    },
  },
  {
    id: 'difficulty_set',
    labelKey: 'server.console.quickCommands.actions.difficultySet',
    group: 'world',
    icon: 'difficulty',
    risk: 'confirm',
    selects: [
      {
        key: 'difficulty',
        labelKey: 'server.console.quickCommands.params.difficulty',
        options: [
          { labelKey: 'server.console.quickCommands.choices.peaceful', value: 'peaceful' },
          { labelKey: 'server.console.quickCommands.choices.easy', value: 'easy' },
          { labelKey: 'server.console.quickCommands.choices.normal', value: 'normal' },
          { labelKey: 'server.console.quickCommands.choices.hard', value: 'hard' },
        ],
      },
    ],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `difficulty ${y(e, 'difficulty') || 'normal'}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `difficulty ${y(e, 'difficulty') || 'normal'}`,
    },
  },
  {
    id: 'seed',
    labelKey: 'server.console.quickCommands.actions.seed',
    descKey: 'server.console.quickCommands.actions.seedDesc',
    group: 'world',
    icon: 'seed',
    risk: 'safe',
    buildByGame: { minecraft: () => 'seed' },
  },
  {
    id: 'dst_regenerate',
    labelKey: 'server.console.quickCommands.actions.regenerate',
    descKey: 'server.console.quickCommands.actions.regenerateDesc',
    group: 'world',
    icon: 'regenerate',
    risk: 'destructive',
    buildByGame: { dst: () => 'c_regenerateworld()' },
  },
  {
    id: 'dst_reset',
    labelKey: 'server.console.quickCommands.actions.dstReset',
    descKey: 'server.console.quickCommands.actions.dstResetDesc',
    group: 'world',
    icon: 'regenerate',
    risk: 'destructive',
    buildByGame: { dst: () => 'c_reset()' },
  },
  {
    id: 'dst_rollback',
    labelKey: 'server.console.quickCommands.actions.rollback',
    descKey: 'server.console.quickCommands.actions.rollbackDesc',
    group: 'world',
    icon: 'rollback',
    risk: 'destructive',
    params: ['days'],
    optionalParams: ['days'],
    buildByGame: { dst: (e: QuickCommandParamValues) => `c_rollback(${y(e, 'days') || '1'})` },
  },
  {
    id: 'give',
    labelKey: 'server.console.quickCommands.actions.give',
    descKey: 'server.console.quickCommands.actions.giveDesc',
    group: 'items',
    icon: 'give',
    risk: 'confirm',
    params: ['player', 'item', 'amount'],
    optionalParams: ['amount'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `give ${S('minecraft', e)} ${y(e, 'item')} ${ot(e, '1')}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `give ${S('minecraft-bedrock', e)} ${y(e, 'item')} ${ot(e, '1')}`,
    },
  },
  {
    id: 'clear_inventory',
    labelKey: 'server.console.quickCommands.actions.clearInventory',
    descKey: 'server.console.quickCommands.actions.clearInventoryDesc',
    group: 'items',
    icon: 'clear',
    risk: 'confirm',
    params: ['player'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `clear ${S('minecraft', e)}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `clear ${S('minecraft-bedrock', e)}`,
    },
  },
  {
    id: 'clear_item',
    labelKey: 'server.console.quickCommands.actions.clearItem',
    descKey: 'server.console.quickCommands.actions.clearItemDesc',
    group: 'items',
    icon: 'clear',
    risk: 'confirm',
    params: ['player', 'item'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `clear ${S('minecraft', e)} ${y(e, 'item')}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `clear ${S('minecraft-bedrock', e)} ${y(e, 'item')}`,
    },
  },
  {
    id: 'xp_add',
    labelKey: 'server.console.quickCommands.actions.xpAdd',
    descKey: 'server.console.quickCommands.actions.xpAddDesc',
    group: 'items',
    icon: 'xp',
    risk: 'confirm',
    params: ['player', 'xpAmount'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `xp add ${S('minecraft', e)} ${y(e, 'xpAmount')}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `xp ${y(e, 'xpAmount')} ${S('minecraft-bedrock', e)}`,
    },
  },
  {
    id: 'xp_set_levels',
    labelKey: 'server.console.quickCommands.actions.xpSetLevels',
    descKey: 'server.console.quickCommands.actions.xpSetLevelsDesc',
    group: 'items',
    icon: 'xp',
    risk: 'confirm',
    params: ['player', 'xpAmount'],
    buildByGame: { minecraft: (e: QuickCommandParamValues) => `xp set ${S('minecraft', e)} ${y(e, 'xpAmount')} levels` },
  },
  {
    id: 'effect_clear',
    labelKey: 'server.console.quickCommands.actions.effectClear',
    descKey: 'server.console.quickCommands.actions.effectClearDesc',
    group: 'items',
    icon: 'effect',
    risk: 'safe',
    params: ['player'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => `effect clear ${S('minecraft', e)}`,
      'minecraft-bedrock': (e: QuickCommandParamValues) => `effect ${S('minecraft-bedrock', e)} clear`,
    },
  },
  {
    id: 'effect_night_vision',
    labelKey: 'server.console.quickCommands.actions.effectNightVision',
    group: 'items',
    icon: 'effect',
    risk: 'safe',
    params: ['player', 'seconds'],
    optionalParams: ['seconds'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => {
        const s = y(e, 'seconds') || '600';
        return `effect give ${S('minecraft', e)} minecraft:night_vision ${s} 0 true`;
      },
      'minecraft-bedrock': (e: QuickCommandParamValues) => {
        const s = y(e, 'seconds') || '600';
        return `effect ${S('minecraft-bedrock', e)} night_vision ${s} 0 true`;
      },
    },
  },
  {
    id: 'effect_speed',
    labelKey: 'server.console.quickCommands.actions.effectSpeed',
    group: 'items',
    icon: 'effect',
    risk: 'safe',
    params: ['player', 'seconds'],
    optionalParams: ['seconds'],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => {
        const s = y(e, 'seconds') || '120';
        return `effect give ${S('minecraft', e)} minecraft:speed ${s} 1 true`;
      },
      'minecraft-bedrock': (e: QuickCommandParamValues) => {
        const s = y(e, 'seconds') || '120';
        return `effect ${S('minecraft-bedrock', e)} speed ${s} 1 true`;
      },
    },
  },
  {
    id: 'dst_give',
    labelKey: 'server.console.quickCommands.actions.dstGive',
    descKey: 'server.console.quickCommands.actions.dstGiveDesc',
    group: 'items',
    icon: 'give',
    risk: 'confirm',
    params: ['prefab', 'amount'],
    optionalParams: ['amount'],
    buildByGame: { dst: (e: QuickCommandParamValues) => `c_give("${nt(y(e, 'prefab'))}", ${ot(e, '1')})` },
  },
  {
    id: 'dst_spawn',
    labelKey: 'server.console.quickCommands.actions.dstSpawn',
    descKey: 'server.console.quickCommands.actions.dstSpawnDesc',
    group: 'items',
    icon: 'spawn',
    risk: 'confirm',
    params: ['prefab', 'amount'],
    optionalParams: ['amount'],
    buildByGame: {
      dst: (e: QuickCommandParamValues) => {
        const s = Number(ot(e, '1'));
        if (s <= 1) return `c_spawn("${nt(y(e, 'prefab'))}")`;
        const r = nt(y(e, 'prefab'));
        return `for i=1,${Math.min(Math.floor(s), 50)} do c_spawn("${r}") end`;
      },
    },
  },
  {
    id: 'gamerule_keepinventory',
    labelKey: 'server.console.quickCommands.actions.keepInventory',
    group: 'rules',
    icon: 'gamerule',
    risk: 'confirm',
    selects: [
      {
        key: 'state',
        labelKey: 'server.console.quickCommands.params.state',
        options: [...re.trueFalseQuery],
      },
    ],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => Ge('keepInventory', e),
      'minecraft-bedrock': (e: QuickCommandParamValues) => _e('keepinventory', e),
    },
  },
  {
    id: 'gamerule_mobgriefing',
    labelKey: 'server.console.quickCommands.actions.mobGriefing',
    group: 'rules',
    icon: 'gamerule',
    risk: 'confirm',
    selects: [
      { key: 'state', labelKey: 'server.console.quickCommands.params.state', options: [...re.trueFalse] },
    ],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => Ge('mobGriefing', e),
      'minecraft-bedrock': (e: QuickCommandParamValues) => _e('mobgriefing', e),
    },
  },
  {
    id: 'gamerule_dofiretick',
    labelKey: 'server.console.quickCommands.actions.doFireTick',
    group: 'rules',
    icon: 'gamerule',
    risk: 'confirm',
    selects: [
      { key: 'state', labelKey: 'server.console.quickCommands.params.state', options: [...re.trueFalse] },
    ],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => Ge('doFireTick', e),
      'minecraft-bedrock': (e: QuickCommandParamValues) => _e('dofiretick', e),
    },
  },
  {
    id: 'gamerule_daylight',
    labelKey: 'server.console.quickCommands.actions.doDaylightCycle',
    group: 'rules',
    icon: 'gamerule',
    risk: 'confirm',
    selects: [
      { key: 'state', labelKey: 'server.console.quickCommands.params.state', options: [...re.trueFalse] },
    ],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => Ge('doDaylightCycle', e),
      'minecraft-bedrock': (e: QuickCommandParamValues) => _e('dodaylightcycle', e),
    },
  },
  {
    id: 'gamerule_weather',
    labelKey: 'server.console.quickCommands.actions.doWeatherCycle',
    group: 'rules',
    icon: 'gamerule',
    risk: 'confirm',
    selects: [
      { key: 'state', labelKey: 'server.console.quickCommands.params.state', options: [...re.trueFalse] },
    ],
    buildByGame: {
      minecraft: (e: QuickCommandParamValues) => Ge('doWeatherCycle', e),
      'minecraft-bedrock': (e: QuickCommandParamValues) => _e('doweathercycle', e),
    },
  },
  {
    id: 'gamerule_pvp',
    labelKey: 'server.console.quickCommands.actions.pvp',
    group: 'rules',
    icon: 'gamerule',
    risk: 'confirm',
    selects: [
      { key: 'state', labelKey: 'server.console.quickCommands.params.state', options: [...re.trueFalse] },
    ],
    buildByGame: { 'minecraft-bedrock': (e: QuickCommandParamValues) => _e('pvp', e) },
  },
  {
    id: 'gamerule_showcoordinates',
    labelKey: 'server.console.quickCommands.actions.showCoordinates',
    group: 'rules',
    icon: 'gamerule',
    risk: 'safe',
    selects: [
      { key: 'state', labelKey: 'server.console.quickCommands.params.state', options: [...re.trueFalse] },
    ],
    buildByGame: { 'minecraft-bedrock': (e: QuickCommandParamValues) => _e('showcoordinates', e) },
  },
  {
    id: 'reload',
    labelKey: 'server.console.quickCommands.actions.reload',
    descKey: 'server.console.quickCommands.actions.reloadDesc',
    group: 'server',
    icon: 'reload',
    risk: 'confirm',
    buildByGame: { minecraft: () => 'reload' },
  },
  {
    id: 'forge_tps',
    labelKey: 'server.console.quickCommands.actions.forgeTps',
    descKey: 'server.console.quickCommands.actions.forgeTpsDesc',
    group: 'server',
    icon: 'list',
    risk: 'safe',
    buildByGame: { minecraft: () => 'forge tps' },
  },
  {
    id: 'spark_tps',
    labelKey: 'server.console.quickCommands.actions.sparkTps',
    descKey: 'server.console.quickCommands.actions.sparkTpsDesc',
    group: 'server',
    icon: 'list',
    risk: 'safe',
    buildByGame: { minecraft: () => 'spark tps' },
  },
  {
    id: 'dst_shutdown',
    labelKey: 'server.console.quickCommands.actions.shutdown',
    group: 'server',
    icon: 'shutdown',
    risk: 'destructive',
    selects: [
      {
        key: 'save',
        labelKey: 'server.console.quickCommands.params.save',
        options: [
          { labelKey: 'server.console.quickCommands.choices.saveThenStop', value: 'true' },
          { labelKey: 'server.console.quickCommands.choices.stopNoSave', value: 'false' },
        ],
      },
    ],
    buildByGame: { dst: (e: QuickCommandParamValues) => `c_shutdown(${y(e, 'save') !== 'false'})` },
  },
];
function wi(e: QuickCommandSelect[] | undefined, s: QuickCommandFamily): QuickCommandSelect[] | undefined {
  if (!e?.length) return;
  const r = [];
  for (const a of e) {
    const c = a.options.filter((v: QuickCommandSelectOption) => !v.families || v.families.includes(s));
    if (c.length) r.push({ ...a, options: c });
  }
  return r.length ? r : void 0;
}
function En(e: unknown): QuickCommandAction[] {
  const s = bi(e);
  if (!s) return [];
  const r = [];
  for (const a of QUICK_COMMAND_DEFINITIONS) {
    const c = a.buildByGame[s];
    if (c) {
      r.push({
        id: a.id,
        labelKey: a.labelKey,
        descKey: a.descKey,
        group: a.group,
        icon: a.icon,
        risk: a.risk,
        params: a.params,
        optionalParams: a.optionalParams,
        selects: wi(a.selects, s),
        family: s,
        build: c,
      });
    }
  }
  return r;
}
function Si(e: unknown): QuickCommandGroup[] {
  const s = En(e);
  return QUICK_COMMAND_GROUP_ORDER
    .map((r) => ({ group: r, actions: s.filter((a) => a.group === r) }))
    .filter((r) => r.actions.length > 0);
}
function _i(e: QuickCommandGroup[], s: string, r: (action: QuickCommandAction) => string, a: (action: QuickCommandAction) => string): QuickCommandGroup[] {
  const c = s.trim().toLowerCase();
  return c
    ? e
        .map((v: QuickCommandGroup) => ({
          group: v.group,
          actions: v.actions.filter((o: QuickCommandAction) => [o.id, r(o), a(o)].join(' ').toLowerCase().includes(c)),
        }))
        .filter((v: QuickCommandGroup) => v.actions.length > 0)
    : e;
}
function Ti(e: unknown): boolean {
  return En(e).length > 0;
}
function xi(e: QuickCommandAction): boolean {
  return (
    e.risk === 'safe' && !(e.params && e.params.length > 0) && !(e.selects && e.selects.length > 0)
  );
}

export const QUICK_COMMAND_GROUPS_ORDER: readonly string[] = QUICK_COMMAND_GROUP_ORDER

export function hasQuickCommands(gameSlug: unknown): boolean {
  return Ti(gameSlug)
}

export function getQuickCommandGroups(gameSlug: unknown): QuickCommandGroup[] {
  return Si(gameSlug)
}

export function filterQuickCommandGroups(
  groups: QuickCommandGroup[],
  query: string,
  getLabel: (action: QuickCommandAction) => string,
  getDescription: (action: QuickCommandAction) => string = () => ""
): QuickCommandGroup[] {
  return _i(groups, query, getLabel, getDescription)
}

export function isInstantQuickCommand(action: QuickCommandAction): boolean {
  return xi(action)
}
