import { useEffect, useRef, useState } from "react"
import { useParams, useSearch } from "@tanstack/react-router"

import { useI18n } from "@/i18n"

const CHANNEL_NAME = "np-netdisk-oauth"

function readNonce(search: Record<string, unknown>) {
  const candidate = Array.isArray(search.nonce)
    ? search.nonce[0]
    : search.nonce
  if (typeof candidate === "string" && candidate.trim()) {
    return candidate.trim()
  }
  const hash = window.location.hash.startsWith("#")
    ? window.location.hash.slice(1)
    : window.location.hash
  if (!hash || !hash.includes("=")) {
    return ""
  }
  return (
    new URLSearchParams(hash.replace(/^\?/, "")).get("nonce")?.trim() || ""
  )
}

export function NetdiskOAuthReturnPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { provider?: string }
  const search = useSearch({ strict: false }) as Record<string, unknown>
  const provider = String(params.provider || "").trim()

  const [delivered, setDelivered] = useState(false)
  const handled = useRef(false)

  useEffect(() => {
    if (handled.current) {
      return
    }
    handled.current = true

    const nonce = readNonce(search)
    if (!provider || !nonce) {
      return
    }

    const payload = { provider, nonce, at: Date.now() }
    let stored = false
    try {
      localStorage.setItem(
        `np:netdisk-oauth:${provider}`,
        JSON.stringify(payload)
      )
      stored = true
    } catch {
      stored = false
    }

    try {
      const channel = new BroadcastChannel(CHANNEL_NAME)
      channel.postMessage(payload)
      window.setTimeout(() => {
        try {
          channel.close()
        } catch {
          // ignore close failures
        }
      }, 0)
      stored = true
    } catch {
      // ignore channel failures
    }

    setDelivered(stored)
  }, [provider, search])

  return (
    <div className="flex flex-col gap-3">
      <h1 className="font-heading text-xl font-semibold tracking-tight">
        {delivered
          ? t("netdisk.oauthReturn.title")
          : t("netdisk.oauthReturn.missingNonceTitle")}
      </h1>
      <p className="text-sm text-muted-foreground">
        {delivered
          ? t("netdisk.oauthReturn.body")
          : t("netdisk.oauthReturn.missingNonceBody")}
      </p>
    </div>
  )
}
