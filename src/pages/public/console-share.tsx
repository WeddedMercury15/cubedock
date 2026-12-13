import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useParams } from "@tanstack/react-router"
import { ClipboardCopyIcon, DownloadIcon, TerminalIcon } from "lucide-react"

import { LoadingState } from "@/components/page-state"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n"
import { publicApi } from "@/lib/api/public"
import { formatDateTime } from "@/lib/format"

export function ConsoleSharePage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { token?: string }
  const token = params.token ?? ""
  const [copied, setCopied] = useState(false)
  const [downloaded, setDownloaded] = useState(false)

  const query = useQuery({
    queryKey: ["public", "console-share", token],
    queryFn: () => publicApi.consoleShare(token),
    enabled: Boolean(token),
    retry: false,
  })

  const share = query.data

  async function copyContent() {
    if (!share?.content) {
      return
    }
    try {
      await navigator.clipboard.writeText(share.content)
      flash(setCopied)
    } catch {
      // ignore clipboard failures
    }
  }

  function downloadContent() {
    if (!share?.content) {
      return
    }
    const blob = new Blob([share.content], {
      type: "text/plain;charset=utf-8",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "console-share.log"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    flash(setDownloaded)
  }

  if (query.isLoading) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-12">
        <LoadingState label={t("consoleShare.loading")} />
      </div>
    )
  }

  if (query.isError || !share) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-4 px-4 py-20 text-center">
        <h1 className="font-heading text-2xl font-semibold">
          {t("consoleShare.notFound")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("consoleShare.notFoundHint")}
        </p>
        <Button render={<Link to="/" />}>{t("consoleShare.goHome")}</Button>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-10">
      <header className="flex items-start gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <TerminalIcon className="size-6" />
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {t("consoleShare.pageTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("consoleShare.lines", { count: share.lineCount ?? 0 })}
            {share.expiresAt
              ? ` · ${t("consoleShare.expires", {
                  time: formatDateTime(share.expiresAt),
                })}`
              : ""}
          </p>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => void copyContent()}>
          <ClipboardCopyIcon />
          {copied ? t("consoleShare.copied") : t("consoleShare.copy")}
        </Button>
        <Button variant="outline" size="sm" onClick={downloadContent}>
          <DownloadIcon />
          {downloaded ? t("consoleShare.downloadStarted") : t("consoleShare.download")}
        </Button>
      </div>

      <pre
        role="log"
        className="max-h-[70vh] overflow-auto rounded-xl border bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-100"
      >
        {share.content}
      </pre>

      {share.createdAt && (
        <p className="text-xs text-muted-foreground">
          {t("consoleShare.created", {
            time: formatDateTime(share.createdAt),
          })}
        </p>
      )}
    </div>
  )
}

function flash(setter: (value: boolean) => void) {
  setter(true)
  window.setTimeout(() => setter(false), 1500)
}
