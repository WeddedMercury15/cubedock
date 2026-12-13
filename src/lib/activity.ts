import type { TFunction } from "i18next"

import type { Language, MessageKey } from "@/i18n"
import type { ActivityLog } from "./api/types"

const ZH_ACTIONS: Record<string, string> = {
  "power.start": "启动服务器",
  "power.stop": "停止服务器",
  "power.restart": "重启服务器",
  "power.kill": "强制终止服务器",
  "power.start.queued": "启动已排队",
  "power.start.failed": "启动失败",
  "power.stop.queued": "停止已排队",
  "power.stop.failed": "停止失败",
  "power.restart.queued": "重启已排队",
  "power.restart.failed": "重启失败",
  "power.kill.queued": "强制终止已排队",
  "power.kill.failed": "强制终止失败",
  "console.command": "发送控制台命令",
  "server.created": "创建服务器",
  "server.rename": "重命名服务器",
  "server.delete": "删除服务器",
  "server.delete.queued": "删除已排队",
  "server.suspended": "暂停服务器",
  "server.woken": "唤醒服务器",
  "server.unsuspended": "恢复服务器",
  "server.reinstall.requested": "请求重装服务器",
  "server.reinstall.queued": "重装已排队",
  "server.reinstall.started": "重装开始",
  "server.reinstall.completed": "重装完成",
  "server.reinstall.failed": "重装失败",
  "server.reinstall.template_changed": "重装时更换模板",
  "server.owner.transferred": "转移服务器所有者",
  "server.migrate.completed": "服务器迁移完成",
  "server.migrate.queued": "服务器迁移已排队",
  "server.migrate.requested": "请求迁移服务器",
  "server.migrate.failed": "服务器迁移失败",
  "server.admin_created": "管理员创建服务器",
  "server.admin_note.updated": "更新管理备注",
  "server.resources.updated": "调整资源配置",
  "server.variables.updated": "更新启动变量",
  "server.startup.updated": "更新启动命令",
  "server.variable.deleted": "删除启动变量",
  "server.variables.runtime_synced": "启动变量已同步到运行时",
  "server.variables.runtime_sync_failed": "启动变量运行时同步失败",
  "server.usage.runtime_metered": "记录资源用量",
  "server.status.synced": "状态已同步",
  "server.status.runtime_synced": "运行时状态已同步",
  "server.wake.requested": "请求唤醒服务器",
  "server.reclaim.queued": "资源回收已排队",
  "ai.session.create": "创建 AI 会话",
  "ai.session.update": "更新 AI 会话",
  "ai.session.complete": "完成 AI 会话",
  "ai.session.fail": "标记 AI 会话失败",
  "ai.session.delete": "删除 AI 会话",
  "ai.session.token": "签发 AI 会话令牌",
  "ai.session.rollback": "回滚 AI 会话",
  "ai.session.rollback.requested": "请求回滚 AI 会话",
  "subuser.added": "添加协作者",
  "subuser.removed": "移除协作者",
  "subuser.permissions.updated": "更新协作者权限",
  "snapshot.create.requested": "系统创建回档点",
  "snapshot.create.queued": "回档点创建已排队",
  "snapshot.completed": "回档点已就绪",
  "snapshot.failed": "回档点创建失败",
  "snapshot.delete": "清理回档点",
  "snapshot.lock.updated": "更新回档点锁定",
  "snapshot.metadata.updated": "更新回档点备注",
  "snapshot.rollback.requested": "请求回档",
  "snapshot.rollback.completed": "回档完成",
  "snapshot.rollback.failed": "回档失败",
  "snapshot.access": "访问回档点",
  "snapshot.automatic.rejected": "跳过定时回档点",
  "snapshot.automatic.requested": "定时创建回档点",
  "backup.create.requested": "请求创建备份",
  "backup.create.queued": "备份创建已排队",
  "backup.create.started": "备份创建开始",
  "backup.completed": "备份完成",
  "backup.failed": "备份失败",
  "backup.running": "备份进行中",
  "backup.delete": "删除备份",
  "backup.lock.updated": "更新备份锁定",
  "backup.metadata.updated": "更新备份备注",
  "backup.restore.requested": "请求恢复备份",
  "backup.restore.queued": "备份恢复已排队",
  "backup.restore.started": "备份恢复开始",
  "backup.restore.completed": "备份恢复完成",
  "backup.restore.failed": "备份恢复失败",
  "plugin.install.requested": "请求安装插件",
  "plugin.install.queued": "插件安装已排队",
  "plugin.install.started": "插件安装开始",
  "plugin.install.completed": "插件安装完成",
  "plugin.install.failed": "插件安装失败",
  "plugin.remove.requested": "请求卸载插件",
  "plugin.remove.queued": "插件卸载已排队",
  "plugin.remove.completed": "插件卸载完成",
  "plugin.remove.failed": "插件卸载失败",
  "plugin.update.requested": "请求更新插件",
  "schedule.run.requested": "手动执行定时任务",
  "network.allocation.assigned": "分配网络端口",
  "network.allocation.released": "释放网络端口",
  "network.allocation.promoted": "设为主游戏地址",
  "network.allocation.updated": "更新网络端口",
  "network.container.republished": "容器网络已重新发布",
  "network.container.republish_failed": "容器网络发布失败",
  "route.rewritten": "路由已更新",
  "route.rewrite_failed": "路由更新失败",
  "route.deleted": "路由已删除",
  "files.error.reported": "报告文件错误",
  "mgmt_panel.enabled": "安装管理面板",
  "mgmt_panel.disabled": "卸载管理面板",
  "node.reconcile_orphans": "清理孤儿资源",
  "subscription.plan.changed": "套餐已变更",
  "subscription.addons.changed": "附加资源已变更",
}

const EN_ACTIONS: Record<string, string> = {
  "power.start": "Start server",
  "power.stop": "Stop server",
  "power.restart": "Restart server",
  "power.kill": "Force kill server",
  "power.start.queued": "Start queued",
  "power.start.failed": "Start failed",
  "power.stop.queued": "Stop queued",
  "power.stop.failed": "Stop failed",
  "power.restart.queued": "Restart queued",
  "power.restart.failed": "Restart failed",
  "power.kill.queued": "Force kill queued",
  "power.kill.failed": "Force kill failed",
  "console.command": "Console command",
  "server.created": "Server created",
  "server.rename": "Rename server",
  "server.delete": "Delete server",
  "server.delete.queued": "Delete queued",
  "server.suspended": "Server suspended",
  "server.woken": "Server woken",
  "server.unsuspended": "Server unsuspended",
  "server.reinstall.requested": "Reinstall requested",
  "server.reinstall.queued": "Reinstall queued",
  "server.reinstall.started": "Reinstall started",
  "server.reinstall.completed": "Reinstall completed",
  "server.reinstall.failed": "Reinstall failed",
  "server.reinstall.template_changed": "Template changed on reinstall",
  "server.owner.transferred": "Owner transferred",
  "server.migrate.completed": "Migration completed",
  "server.migrate.queued": "Migration queued",
  "server.migrate.requested": "Migration requested",
  "server.migrate.failed": "Migration failed",
  "server.admin_created": "Server created by admin",
  "server.admin_note.updated": "Admin note updated",
  "server.resources.updated": "Resources updated",
  "server.variables.updated": "Startup variables updated",
  "server.startup.updated": "Startup command updated",
  "server.variable.deleted": "Startup variable deleted",
  "server.variables.runtime_synced": "Startup variables synced to runtime",
  "server.variables.runtime_sync_failed": "Startup variable runtime sync failed",
  "server.usage.runtime_metered": "Resource usage recorded",
  "server.status.synced": "Status synced",
  "server.status.runtime_synced": "Runtime status synced",
  "server.wake.requested": "Wake requested",
  "server.reclaim.queued": "Resource reclaim queued",
  "ai.session.create": "AI session created",
  "ai.session.update": "AI session updated",
  "ai.session.complete": "AI session completed",
  "ai.session.fail": "AI session failed",
  "ai.session.delete": "AI session deleted",
  "ai.session.token": "AI session connected",
  "ai.session.rollback": "AI session rolled back",
  "ai.session.rollback.requested": "AI rollback requested",
  "subuser.added": "Collaborator added",
  "subuser.removed": "Collaborator removed",
  "subuser.permissions.updated": "Collaborator permissions updated",
  "snapshot.create.requested": "Restore point created (system)",
  "snapshot.create.queued": "Restore point create queued",
  "snapshot.completed": "Restore point ready",
  "snapshot.failed": "Restore point failed",
  "snapshot.delete": "Restore point cleaned up",
  "snapshot.lock.updated": "Restore point lock updated",
  "snapshot.metadata.updated": "Restore point note updated",
  "snapshot.rollback.requested": "Restore requested",
  "snapshot.rollback.completed": "Restore completed",
  "snapshot.rollback.failed": "Restore failed",
  "snapshot.access": "Restore point accessed",
  "snapshot.automatic.requested": "Scheduled restore point",
  "snapshot.automatic.rejected": "Scheduled restore point skipped",
  "backup.create.requested": "Backup requested",
  "backup.create.queued": "Backup create queued",
  "backup.create.started": "Backup started",
  "backup.completed": "Backup completed",
  "backup.failed": "Backup failed",
  "backup.running": "Backup running",
  "backup.delete": "Backup deleted",
  "backup.lock.updated": "Backup lock updated",
  "backup.metadata.updated": "Backup note updated",
  "backup.restore.requested": "Backup restore requested",
  "backup.restore.queued": "Backup restore queued",
  "backup.restore.started": "Backup restore started",
  "backup.restore.completed": "Backup restored",
  "backup.restore.failed": "Backup restore failed",
  "plugin.install.requested": "Plugin install requested",
  "plugin.install.queued": "Plugin install queued",
  "plugin.install.started": "Plugin install started",
  "plugin.install.completed": "Plugin installed",
  "plugin.install.failed": "Plugin install failed",
  "plugin.remove.requested": "Plugin removal requested",
  "plugin.remove.queued": "Plugin removal queued",
  "plugin.remove.completed": "Plugin removed",
  "plugin.remove.failed": "Plugin remove failed",
  "plugin.update.requested": "Plugin update requested",
  "schedule.run.requested": "Schedule run requested",
  "network.allocation.assigned": "Network port assigned",
  "network.allocation.released": "Network port released",
  "network.allocation.promoted": "Primary address set",
  "network.allocation.updated": "Network port updated",
  "network.container.republished": "Container network republished",
  "network.container.republish_failed": "Container network republish failed",
  "route.rewritten": "Route updated",
  "route.rewrite_failed": "Route update failed",
  "route.deleted": "Route deleted",
  "files.error.reported": "File error reported",
  "mgmt_panel.enabled": "Management panel installed",
  "mgmt_panel.disabled": "Management panel removed",
  "node.reconcile_orphans": "Reconciled orphan resources",
  "subscription.plan.changed": "Subscription plan changed",
  "subscription.addons.changed": "Subscription add-ons changed",
}

const ZH_WORDS: Record<string, string> = {
  power: "电源",
  server: "服务器",
  snapshot: "回档点",
  backup: "备份",
  plugin: "插件",
  schedule: "定时任务",
  subuser: "协作者",
  network: "网络",
  allocation: "端口",
  route: "路由",
  ai: "AI",
  session: "会话",
  node: "节点",
  console: "控制台",
  invoice: "账单",
  file: "文件",
  files: "文件",
  variables: "启动变量",
  variable: "启动变量",
  resources: "资源",
  provision: "开通",
  reinstall: "重装",
  migrate: "迁移",
  owner: "所有者",
  token: "令牌",
  metadata: "备注",
  lock: "锁定",
  permissions: "权限",
  restore: "恢复",
  rollback: "回档",
  run: "执行",
  install: "安装",
  remove: "卸载",
  create: "创建",
  created: "已创建",
  delete: "删除",
  deleted: "已删除",
  removed: "已移除",
  added: "已添加",
  update: "更新",
  updated: "已更新",
  completed: "完成",
  failed: "失败",
  queued: "已排队",
  started: "开始",
  requested: "已请求",
  running: "进行中",
  assigned: "已分配",
  released: "已释放",
  promoted: "已提升",
  transferred: "已转移",
  suspended: "已暂停",
  unsuspended: "已恢复",
  rewritten: "已重写",
  rewrite_failed: "重写失败",
  start: "启动",
  stop: "停止",
  restart: "重启",
  kill: "强制终止",
  fail: "标记失败",
  complete: "完成",
  access: "访问",
  command: "命令",
  runtime: "运行时",
  runtime_synced: "运行时已同步",
  runtime_sync_failed: "运行时同步失败",
  runtime_applied: "运行时已应用",
  runtime_failed: "运行时失败",
  runtime_queued: "运行时已排队",
  runtime_task_queued: "运行时任务已排队",
  runtime_recreated: "运行时已重建",
  retry_completed: "重试完成",
  retry_failed: "重试失败",
  retry_started: "重试开始",
  retry: "重试",
  control_plane_ready: "控制面就绪",
  template_changed: "模板已更换",
  source_snapshot_preserved: "来源回档点已保留",
  management_runtime: "管理运行时",
  repaired: "已修复",
  admin_note: "管理备注",
  admin_created: "管理员创建",
  periodic_task: "周期任务",
  scheduled_snapshots: "计划回档点",
  reconcile_orphans: "孤儿资源清理",
  ssh: "SSH",
  generated: "已生成",
  paid: "已支付",
  voided: "已作废",
  past_due: "已逾期",
  overdue_enforced: "逾期处理",
}

export function activityLabel(action: string | undefined, language: Language) {
  const value = (action ?? "").trim()
  if (!value) {
    return "-"
  }
  const table = language === "en-US" ? EN_ACTIONS : ZH_ACTIONS
  if (table[value]) {
    return table[value]
  }
  if (language === "en-US") {
    return value
  }
  const parts = value.split(".")
  const words: string[] = []
  for (const part of parts) {
    if (!ZH_WORDS[part]) {
      return value
    }
    words.push(ZH_WORDS[part])
  }
  return words.length ? words.join(" · ") : value
}

export type ActivityTone = "error" | "warning" | "success" | "info"

export function activityTone(action?: string): ActivityTone {
  const value = action ?? ""
  if (value.includes("failed")) {
    return "error"
  }
  if (
    value.includes("delete") ||
    value.includes("removed") ||
    value.includes("rollback")
  ) {
    return "warning"
  }
  if (value.includes("completed") || value.includes("created")) {
    return "success"
  }
  return "info"
}

export function activityToneClass(tone: ActivityTone) {
  switch (tone) {
    case "error":
      return "bg-destructive"
    case "warning":
      return "bg-amber-500"
    case "success":
      return "bg-emerald-500"
    default:
      return "bg-sky-500"
  }
}

function text(value: unknown): string {
  if (value === undefined || value === null || value === "") {
    return ""
  }
  if (typeof value === "string") {
    return value.trim()
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value)
  }
  if (Array.isArray(value)) {
    return value.map((item) => text(item)).filter(Boolean).join(", ")
  }
  return ""
}

const METADATA_KEYS = [
  "title",
  "plugin",
  "name",
  "reason",
  "version",
  "summary",
  "note",
  "purpose",
  "path",
  "address",
  "message",
  "error",
  "previous_status",
  "next_status",
  "old_name",
  "new_name",
  "session_id",
  "ports",
  "panel_id",
]

export function activityMetadata(entry: ActivityLog) {
  const metadata = entry.metadata ?? {}
  return METADATA_KEYS.map((key) => {
    const camel = key.replace(/_([a-z])/g, (_, char: string) =>
      char.toUpperCase()
    )
    const value = text(metadata[key] ?? metadata[camel])
    return value ? { key, value } : null
  }).filter((item): item is { key: string; value: string } => item !== null)
}

export function activitySummary(entry: ActivityLog) {
  const direct = text(entry.resultSummary) || text(entry.error)
  if (direct) {
    return direct
  }
  const metadata = entry.metadata ?? {}
  for (const key of [
    "error",
    "reason",
    "message",
    "summary",
    "plugin",
    "title",
    "note",
    "name",
    "path",
    "purpose",
    "version",
  ]) {
    const value = text(metadata[key])
    if (value) {
      return value
    }
  }
  const previous = text(metadata.previous_status)
  const next = text(metadata.next_status)
  if (previous && next && previous !== next) {
    return `${previous} → ${next}`
  }
  return text(metadata.ports)
}

export function actorLabel(t: TFunction<"translation">, type?: string) {
  const key =
    type === "system"
      ? "actorSystem"
      : type === "ai"
        ? "actorAi"
        : type === "billing"
          ? "actorBilling"
          : "actorUser"
  return t(`server.activity.${key}` as MessageKey)
}
