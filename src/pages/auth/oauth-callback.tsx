import { useEffect, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Link, useParams, useSearch } from "@tanstack/react-router"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import { useI18n } from "@/i18n"
import { authApi } from "@/lib/api/auth"
import { useAuthStore } from "@/stores/auth"

type View = "loading" | "error" | "bind" | "sms" | "processing"

export function OAuthCallbackPage() {
  const queryClient = useQueryClient()
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { provider?: string }
  const search = useSearch({ strict: false }) as Record<string, unknown>
  const provider = params.provider ?? ""
  const adoptSession = useAuthStore((state) => state.adoptSession)

  const [view, setView] = useState<View>("loading")
  const [error, setError] = useState("")
  const [bindTicket, setBindTicket] = useState("")
  const [smsTicket, setSmsTicket] = useState("")
  const [phoneMask, setPhoneMask] = useState("")
  const [smsHint, setSmsHint] = useState("")
  const [nickname, setNickname] = useState("")
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [smsCode, setSmsCode] = useState("")
  const started = useRef(false)

  const providerLabel =
    provider === "qq"
      ? t("auth.oauthProviderQq")
      : provider === "wechat"
        ? t("auth.oauthProviderWechat")
        : provider === "devmock"
          ? t("auth.oauthProviderDevMock")
          : provider

  useEffect(() => {
    if (started.current) {
      return
    }
    started.current = true

    const code = typeof search.code === "string" ? search.code : ""
    const state = typeof search.state === "string" ? search.state : ""
    if (!code || !state || !provider) {
      setError(t("auth.oauthCallbackInvalid"))
      setView("error")
      return
    }

    void authApi
      .oauthComplete(provider, code, state)
      .then(async (result) => {
        if (result.status === "ok" && result.access && result.refresh) {
          await adoptSession({
            access: result.access,
            refresh: result.refresh,
          })
          replaceTo(readRedirectTarget())
          return
        }
        if (result.status === "bound") {
          toast.add({ title: t("account.socialBindSuccess"), type: "success" })
          void queryClient.invalidateQueries({ queryKey: ["account", "social"] })
          replaceTo("/account")
          return
        }
        if (result.status === "bindRequired" && result.bindTicket) {
          setBindTicket(result.bindTicket)
          setNickname(result.nickname || "")
          setView("bind")
          return
        }
        if (result.status === "smsRequired" && result.ticket) {
          setSmsTicket(result.ticket)
          setPhoneMask(result.phoneMask || "")
          setSmsHint(result.code || "")
          setView("sms")
          return
        }
        setError(t("auth.oauthLoginFailed"))
        setView("error")
      })
      .catch((cause) => {
        setError(cause instanceof Error ? cause.message : t("auth.oauthLoginFailed"))
        setView("error")
      })
  }, [adoptSession, provider, search, t])

  async function submitBind() {
    if (!username.trim() || !password) {
      setError(t("auth.fillAll"))
      return
    }
    setError("")
    setView("processing")
    try {
      const tokens = await authApi.oauthBindLogin({
        bindTicket,
        username: username.trim(),
        password,
        smsCode: smsCode.trim() || undefined,
      })
      await adoptSession(tokens)
      replaceTo(readRedirectTarget())
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("auth.oauthBindFailed")
      )
      setView("bind")
    }
  }

  async function submitSms() {
    if (!smsCode.trim()) {
      setError(t("auth.fillAll"))
      return
    }
    setError("")
    setView("processing")
    try {
      const tokens = await authApi.oauthSmsLogin(smsTicket, smsCode.trim())
      await adoptSession(tokens)
      replaceTo(readRedirectTarget())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("auth.oauthLoginFailed"))
      setView("sms")
    }
  }

  if (view === "loading" || view === "processing") {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center">
        <Spinner />
        <p className="text-sm text-muted-foreground">
          {t("auth.oauthProcessing", { provider: providerLabel })}
        </p>
      </div>
    )
  }

  if (view === "error") {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {t("auth.oauthErrorTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">{error}</p>
        </div>
        <Button render={<Link to="/login" />}>
          {t("auth.oauthBackToLogin")}
        </Button>
      </div>
    )
  }

  if (view === "bind") {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {t("auth.oauthBindTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("auth.oauthBindSubtitle", { provider: providerLabel })}
          </p>
        </div>
        {nickname && (
          <p className="text-sm text-muted-foreground">
            {providerLabel} · {nickname}
          </p>
        )}
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void submitBind()
          }}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="bind-username">{t("auth.username")}</FieldLabel>
              <Input
                id="bind-username"
                value={username}
                autoComplete="username"
                onChange={(event) => setUsername(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="bind-password">{t("auth.password")}</FieldLabel>
              <Input
                id="bind-password"
                type="password"
                value={password}
                autoComplete="current-password"
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="bind-sms">{t("auth.smsCode")}</FieldLabel>
              <Input
                id="bind-sms"
                value={smsCode}
                inputMode="numeric"
                placeholder={t("auth.codePlaceholder")}
                onChange={(event) => setSmsCode(event.target.value)}
              />
            </Field>
          </FieldGroup>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Button type="submit" disabled={!username.trim() || !password}>
            {t("auth.oauthBindSubmit")}
          </Button>
        </form>
        <p className="text-sm text-muted-foreground">
          <Link to="/register" className="underline-offset-4 hover:underline">
            {t("auth.oauthBindNoAccount")}
          </Link>
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {t("auth.oauthSmsTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("auth.oauthSmsSubtitle", { phone: phoneMask || "—" })}
        </p>
      </div>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void submitSms()
        }}
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="sms-code">{t("auth.smsCode")}</FieldLabel>
            <Input
              id="sms-code"
              value={smsCode}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder={t("auth.codePlaceholder")}
              onChange={(event) => setSmsCode(event.target.value)}
            />
            {smsHint && (
              <span className="text-xs text-muted-foreground">{smsHint}</span>
            )}
          </Field>
        </FieldGroup>
        {error && (
          <Alert variant="destructive">
            <AlertTitle>{t("auth.oauthErrorTitle")}</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" disabled={!smsCode.trim()}>
          {t("auth.oauthSmsSubmit")}
        </Button>
      </form>
    </div>
  )
}

function readRedirectTarget() {
  let value = ""
  try {
    value = sessionStorage.getItem("np:oauth-redirect") || ""
    sessionStorage.removeItem("np:oauth-redirect")
  } catch {
    value = ""
  }
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value === "/login" ||
    value.startsWith("/login?") ||
    value.startsWith("/login/")
  ) {
    return "/servers"
  }
  return value
}

function replaceTo(path: string) {
  window.location.replace(path)
}
