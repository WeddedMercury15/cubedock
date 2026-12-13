import type { TFunction } from "i18next"

import type { Language, MessageKey } from "@/i18n"
import type { Notification } from "./api/types"

const TYPE_KEYS: Record<string, string> = {
  "server.created": "serverCreated",
  "server.deleted": "serverDeleted",
  "server.down": "serverDown",
  "server.crash": "serverCrash",
  "server.resources.updated": "serverResourcesUpdated",
  "server.resources.runtime_failed": "serverResourcesRuntimeFailed",
  "server.reinstall.requested": "serverReinstallRequested",
  "server.reinstall.completed": "serverReinstallCompleted",
  "power.start.failed": "powerStartFailed",
  "power.stop.failed": "powerStopFailed",
  "power.restart.failed": "powerRestartFailed",
  "power.kill.failed": "powerKillFailed",
  "power.start.blocked": "powerStartBlocked",
  "power.stop.blocked": "powerStopBlocked",
  "power.restart.blocked": "powerRestartBlocked",
  "connectivity.warning": "connectivityWarning",
  "snapshot.create.requested": "snapshotCreateRequested",
  "snapshot.scheduled.requested": "snapshotScheduledRequested",
  "snapshot.completed": "snapshotCompleted",
  "snapshot.failed": "snapshotFailed",
  "snapshot.rollback.requested": "snapshotRollbackRequested",
  "snapshot.rollback.completed": "snapshotRollbackCompleted",
  "backup.create.requested": "backupCreateRequested",
  "backup.completed": "backupCompleted",
  "backup.failed": "backupFailed",
  "backup.restore.requested": "backupRestoreRequested",
  "backup.restore.completed": "backupRestoreCompleted",
  "plugin.install.requested": "pluginInstallRequested",
  "plugin.install.completed": "pluginInstallCompleted",
  "plugin.install.failed": "pluginInstallFailed",
  "plugin.remove.requested": "pluginRemoveRequested",
  "plugin.remove.completed": "pluginRemoveCompleted",
  "invoice.generated": "invoiceGenerated",
  "invoice.past_due": "invoicePastDue",
  "invoice.overdue_enforced": "invoiceOverdueEnforced",
  "invoice.paid": "invoicePaid",
  "server.suspended": "serverSuspended",
  "server.unsuspended": "serverUnsuspended",
  "support.ticket_replied": "supportTicketReplied",
  "membership.level_up": "membershipLevelUp",
  "subscription.renewal_due": "subscriptionRenewalDue",
}

const REMINDER_TYPES = new Set([
  "invoice.generated",
  "invoice.past_due",
  "invoice.overdue_enforced",
  "invoice.paid",
  "server.suspended",
  "server.unsuspended",
  "support.ticket_replied",
  "membership.level_up",
  "subscription.renewal_due",
])

export function isReminder(notification: Notification) {
  return REMINDER_TYPES.has(notification.type ?? "")
}

function typeKey(type?: string) {
  return type ? TYPE_KEYS[type] : undefined
}

export function notificationTitle(
  t: TFunction<"translation">,
  notification: Notification
) {
  const key = typeKey(notification.type)
  if (key) {
    return t(`account.notificationTitles.${key}` as MessageKey)
  }
  const type = notification.type ?? ""
  if (type.includes("failed") || type.endsWith(".fail")) {
    return t("account.notificationTitles.genericFailed")
  }
  return notification.title ?? t("account.notificationTitles.other")
}

export function notificationMessage(
  t: TFunction<"translation">,
  notification: Notification
) {
  const server =
    notification.serverName || notification.serverShortId || ""
  const key = typeKey(notification.type)
  if (key) {
    return t(`account.notificationMessages.${key}` as MessageKey, { server })
  }
  const type = notification.type ?? ""
  if (type.includes("failed") || type.endsWith(".fail")) {
    return t("account.notificationMessages.genericFailed", { server })
  }
  return notification.message ?? t("account.notificationMessages.other", { server })
}

export function severityKey(value?: string) {
  return ["info", "success", "warning", "error"].includes(value ?? "")
    ? (value as string)
    : "info"
}

export function severityLabel(
  t: TFunction<"translation">,
  value?: string
) {
  return t(`account.severity.${severityKey(value)}` as MessageKey)
}

export function severityClass(value?: string) {
  switch (severityKey(value)) {
    case "success":
      return "bg-emerald-500"
    case "warning":
      return "bg-amber-500"
    case "error":
      return "bg-destructive"
    default:
      return "bg-sky-500"
  }
}

export function notificationTarget(notification: Notification) {
  const server = notification.server
  if (
    (notification.type === "server.down" ||
      notification.type === "server.crash") &&
    server
  ) {
    return `/servers/${server}/console`
  }
  if (notification.type === "connectivity.warning" && server) {
    return `/servers/${server}/network`
  }
  if (notification.type?.startsWith("power.") && server) {
    return `/servers/${server}/console`
  }
  if (notification.type === "server.usage_threshold" && server) {
    return `/servers/${server}/settings`
  }
  if (
    notification.type?.startsWith("invoice.") ||
    notification.type === "subscription.renewal_due"
  ) {
    return "/account/billing"
  }
  return notification.targetUrl ?? null
}

export function formatRelativeTime(
  value: string | undefined,
  language: Language
) {
  if (!value) {
    return "—"
  }
  const time = new Date(value).getTime()
  if (Number.isNaN(time)) {
    return value
  }

  const diff = time - Date.now()
  const abs = Math.abs(diff)
  const formatter = new Intl.RelativeTimeFormat(language, { numeric: "auto" })

  if (abs < 60_000) {
    return formatter.format(Math.round(diff / 1_000), "second")
  }
  if (abs < 3_600_000) {
    return formatter.format(Math.round(diff / 60_000), "minute")
  }
  if (abs < 86_400_000) {
    return formatter.format(Math.round(diff / 3_600_000), "hour")
  }
  if (abs < 2_592_000_000) {
    return formatter.format(Math.round(diff / 86_400_000), "day")
  }
  return formatter.format(Math.round(diff / 2_592_000_000), "month")
}
