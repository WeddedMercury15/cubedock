import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useParams } from "@tanstack/react-router"
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ClipboardCopyIcon,
  Gamepad2Icon,
  RefreshCwIcon,
  WifiIcon,
} from "lucide-react"

import { LoadingState } from "@/components/page-state"
import { Button } from "@/components/ui/button"
import { useI18n, type MessageKey } from "@/i18n"
import { publicApi } from "@/lib/api/public"
import type { PublicJoinInfo } from "@/lib/api/types"

const GAME_REASONS: Record<string, string[]> = {
  minecraft: ["version", "mods", "auth", "stale"],
  "minecraft-bedrock": ["edition", "port", "network"],
  terraria: ["difficulty", "port", "mods"],
  "stardew-valley": ["coop", "port", "host"],
  "dont-starve-together": ["connect", "port", "host"],
  generic: ["version", "address", "proxy"],
}

const KNOWN_GAMES = new Set(Object.keys(GAME_REASONS).filter((key) => key !== "generic"))

type ProbeState = "ok" | "failed" | "unknown" | "unsupported"

function probeState(info: PublicJoinInfo): ProbeState {
  const probe = info.connectivity
  if (!probe) {
    return "unsupported"
  }
  if (probe.status === "ok" || probe.status === "failed" || probe.status === "unknown" || probe.status === "unsupported") {
    return probe.status
  }
  if (probe.error === "no-address") {
    return "unsupported"
  }
  if (probe.reachable) {
    return "ok"
  }
  return probe.error === "server-not-running" ? "unknown" : "failed"
}

export function JoinPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { token?: string }
  const token = params.token ?? ""
  const [copied, setCopied] = useState(false)

  const query = useQuery({
    queryKey: ["public", "join", token],
    queryFn: () => publicApi.join(token),
    enabled: Boolean(token),
    retry: false,
  })

  const info = query.data
  const gameSlug = (info?.gameSlug || "").toLowerCase()
  const reasonSlug = KNOWN_GAMES.has(gameSlug) ? gameSlug : "generic"
  const stepKey = KNOWN_GAMES.has(gameSlug) ? gameSlug : "generic"
  const steps = t(`join.games.${stepKey}` as MessageKey)
    .split("\n")
    .map((step) => step.trim())
    .filter(Boolean)
  const version = (info?.gameVersion || info?.connectivity?.version || "").trim()
  const template = (info?.templateName || "").trim()
  const running = info?.status === "running"
  const probe = info ? probeState(info) : "unsupported"

  async function copyAddress() {
    if (!info?.address) {
      return
    }
    try {
      await navigator.clipboard.writeText(info.address)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // ignore clipboard failures
    }
  }

  if (query.isLoading) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12">
        <LoadingState label={t("join.loading")} />
      </div>
    )
  }

  if (query.isError || !info) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-4 px-4 py-20 text-center">
        <h1 className="font-heading text-2xl font-semibold">
          {t("join.notFound")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("join.notFoundHint")}
        </p>
        <Button render={<Link to="/pricing" />}>{t("join.createOwn")}</Button>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <header className="flex items-start gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Gamepad2Icon className="size-6" />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {t("join.pageTitle")}
          </p>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {info.serverName}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span>{info.gameName || info.gameSlug || "—"}</span>
            {version && <span>· {t("join.version")} {version}</span>}
            {template && template.toLowerCase() !== gameSlug && (
              <span>· {t("join.template")} {template}</span>
            )}
            <span
              className={
                running
                  ? "inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400"
                  : "inline-flex items-center gap-1.5"
              }
            >
              <span
                className={
                  running
                    ? "size-2 rounded-full bg-emerald-500"
                    : "size-2 rounded-full bg-muted-foreground/50"
                }
              />
              {running ? t("join.statusRunning") : t("join.statusOther")}
            </span>
          </div>
        </div>
      </header>

      <section className="flex flex-col gap-3 rounded-xl border p-5">
        <span className="text-xs font-medium text-muted-foreground">
          {t("join.address")}
        </span>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <code className="min-w-0 truncate font-mono text-lg">
            {info.address || "—"}
          </code>
          <Button
            variant="outline"
            size="sm"
            disabled={!info.address}
            onClick={() => void copyAddress()}
          >
            <ClipboardCopyIcon />
            {copied ? t("join.addressCopied") : t("join.copyAddress")}
          </Button>
        </div>
        {info.connectivity?.playersOnline !== undefined &&
          info.connectivity?.playersOnline !== null && (
            <p className="text-sm text-muted-foreground">
              {t("join.playersOnline", {
                online: info.connectivity.playersOnline,
              })}
            </p>
          )}
      </section>

      <section className="flex flex-col gap-3 rounded-xl border p-5">
        <h2 className="font-heading text-base font-semibold">
          {t("join.howToJoin")}
        </h2>
        <ol className="flex flex-col gap-3">
          {steps.map((step, index) => (
            <li key={step} className="flex items-start gap-3 text-sm">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                {index + 1}
              </span>
              <span className="pt-0.5 text-muted-foreground">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-4 rounded-xl border p-5">
        <div className="flex flex-col gap-1">
          <h2 className="font-heading text-base font-semibold">
            {t("join.selfCheck.title")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("join.selfCheck.intro")}
          </p>
        </div>

        <ProbeRow info={info} state={probe} />

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {t("join.selfCheck.reasonsTitle")}
          </span>
          <div className="grid gap-2 sm:grid-cols-2">
            {(GAME_REASONS[reasonSlug] ?? GAME_REASONS.generic).map((reason) => (
              <div key={reason} className="flex flex-col gap-1 rounded-lg bg-muted/50 p-3">
                <span className="text-sm font-medium">
                  {t(`join.reasons.${reasonSlug}.${reason}.title` as MessageKey)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t(`join.reasons.${reasonSlug}.${reason}.detail` as MessageKey)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 p-5">
        <span className="text-sm text-muted-foreground">
          {t("join.registerCta")}
        </span>
        <Button variant="outline" size="sm" render={<Link to="/register" />}>
          {t("join.register")}
        </Button>
      </section>
    </div>
  )
}

function ProbeRow({
  info,
  state,
}: {
  info: PublicJoinInfo
  state: ProbeState
}) {
  const { t } = useI18n()
  const probe = info.connectivity

  let title = t("join.probeUnsupported")
  let detail = ""
  let icon = <WifiIcon className="size-4" />
  let tone = "bg-muted text-muted-foreground"

  if (state === "ok") {
    title = t("join.probeOk", { ms: probe?.latencyMs ?? "-" })
    detail =
      probe?.playersOnline !== undefined && probe?.playersOnline !== null
        ? t("join.playersOnline", { online: probe.playersOnline })
        : ""
    icon = <CheckCircle2Icon className="size-4" />
    tone = "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
  } else if (state === "failed") {
    title = t("join.probeFailed")
    icon = <AlertCircleIcon className="size-4" />
    tone = "bg-destructive/10 text-destructive"
  } else if (state === "unknown") {
    title =
      probe?.error === "server-not-running"
        ? t("join.selfCheck.probeNotRunning")
        : t("join.probeInconclusive")
    detail =
      probe?.error === "server-not-running"
        ? ""
        : t("join.selfCheck.probeInconclusiveHint")
    icon = <RefreshCwIcon className="size-4" />
    tone = "bg-amber-500/10 text-amber-600 dark:text-amber-400"
  } else if (!info.address) {
    title = t("join.probeNoAddress")
  }

  return (
    <div className="flex items-start gap-3 rounded-lg border p-3">
      <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${tone}`}>
        {icon}
      </span>
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{title}</span>
        {detail && (
          <span className="text-xs text-muted-foreground">{detail}</span>
        )}
      </div>
    </div>
  )
}
