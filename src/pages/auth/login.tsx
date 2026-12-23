import { useMemo, useState } from "react"
import {
  SiQq,
  SiWechat,
} from "@icons-pack/react-simple-icons"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useI18n, type MessageKey } from "@/i18n"
import { authApi, type OAuthProvider } from "@/lib/api/auth"
import { ApiError } from "@/lib/api/client"
import { safeHttpsUrl } from "@/lib/safe-url"
import { useAuthStore } from "@/stores/auth"

export function LoginPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const login = useAuthStore((state) => state.login)
  const [error, setError] = useState("")
  const [smsRequired, setSmsRequired] = useState(false)
  const [smsCode, setSmsCode] = useState("")

  const schema = useMemo(
    () =>
      z.object({
        username: z.string().min(1, t("auth.username")),
        password: z.string().min(1, t("auth.password")),
      }),
    [t]
  )

  type FormValues = z.infer<typeof schema>

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { username: "", password: "" },
  })

  function needsSmsCode(cause: unknown) {
    if (cause instanceof ApiError) {
      const code = String(cause.code ?? "").toUpperCase()
      if (code.includes("SMS")) {
        return true
      }
    }
    const message = cause instanceof Error ? cause.message : ""
    return /短信|sms|verification code/i.test(message)
  }

  const onSubmit = form.handleSubmit(async (values) => {
    setError("")
    try {
      await login(values.username, values.password, smsCode.trim() || undefined)
      const redirect = new URLSearchParams(window.location.search).get(
        "redirect"
      )
      if (redirect) {
        window.location.assign(redirect)
        return
      }
      await navigate({ to: "/servers" })
    } catch (cause) {
      if (needsSmsCode(cause)) {
        setSmsRequired(true)
        if (smsCode.trim()) {
          setError(t("auth.smsCodeInvalid"))
        }
        return
      }
      setError(cause instanceof Error ? cause.message : t("error.generic"))
    }
  })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {t("auth.loginTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("auth.loginDescription")}
        </p>
      </div>

      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <Field data-invalid={Boolean(form.formState.errors.username)}>
            <FieldLabel htmlFor="username">{t("auth.username")}</FieldLabel>
            <Input
              id="username"
              autoComplete="username"
              aria-invalid={Boolean(form.formState.errors.username)}
              {...form.register("username")}
            />
            <FieldError errors={[form.formState.errors.username]} />
          </Field>
          <Field data-invalid={Boolean(form.formState.errors.password)}>
            <FieldLabel htmlFor="password">{t("auth.password")}</FieldLabel>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              aria-invalid={Boolean(form.formState.errors.password)}
              {...form.register("password")}
            />
            <FieldError errors={[form.formState.errors.password]} />
          </Field>
          {smsRequired && (
            <Field>
              <FieldLabel htmlFor="sms-code">{t("auth.smsCode")}</FieldLabel>
              <Input
                id="sms-code"
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                placeholder={t("auth.codePlaceholder")}
                value={smsCode}
                onChange={(event) => setSmsCode(event.target.value)}
              />
            </Field>
          )}
        </FieldGroup>

        {smsRequired && (
          <Alert className="mt-4">
            <AlertDescription>{t("auth.smsRequiredNotice")}</AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert variant="destructive" className="mt-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Button
          type="submit"
          className="mt-5 w-full"
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting && <Spinner data-icon="inline-start" />}
          {form.formState.isSubmitting ? t("auth.signingIn") : t("auth.signIn")}
        </Button>
      </form>

      <div className="flex items-center justify-between text-sm">
        <Link
          to="/forgot-password"
          className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          {t("auth.forgotPassword")}
        </Link>
        <span className="text-muted-foreground">
          {t("auth.noAccount")}{" "}
          <Link
            to="/register"
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            {t("auth.createAccount")}
          </Link>
        </span>
      </div>

      <OAuthProviderButtons redirectTarget={readRedirect()} />

      <p className="text-center text-xs text-muted-foreground">
        {t("auth.loginTermsNotice")}{" "}
        <Link
          to="/legal/$slug"
          params={{ slug: "terms-of-service" }}
          className="underline-offset-4 hover:underline"
        >
          {t("auth.terms")}
        </Link>{" "}
        {t("auth.and")}{" "}
        <Link
          to="/legal/$slug"
          params={{ slug: "privacy-policy" }}
          className="underline-offset-4 hover:underline"
        >
          {t("auth.privacy")}
        </Link>
      </p>
    </div>
  )
}

function OAuthProviderButtons({ redirectTarget }: { redirectTarget: string }) {
  const { t } = useI18n()
  const [busy, setBusy] = useState("")
  const [error, setError] = useState("")
  const providers = useQuery({
    queryKey: ["auth", "oauth-providers"],
    queryFn: () => authApi.oauthProviders(),
    retry: false,
    staleTime: 300_000,
  })

  const visible = (providers.data?.providers ?? [])
    .filter((provider) => provider.provider !== "devmock")
    .sort((a, b) => {
      const order = (provider: OAuthProvider) =>
        provider.provider === "wechat"
          ? 0
          : provider.provider === "qq"
            ? 1
            : 2
      return order(a) - order(b)
    })

  if (visible.length === 0) {
    return null
  }

  function label(provider: OAuthProvider) {
    const key =
      provider.provider === "qq"
        ? "auth.oauthQq"
        : provider.provider === "wechat"
          ? "auth.oauthWechat"
          : provider.provider === "devmock"
            ? "auth.oauthDevMock"
            : null
    return key
      ? t(key as MessageKey)
      : provider.displayName || provider.provider
  }

  function providerIcon(provider: OAuthProvider) {
    if (provider.provider === "qq") {
      return <SiQq data-icon="inline-start" />
    }
    if (provider.provider === "wechat") {
      return <SiWechat data-icon="inline-start" />
    }
    return null
  }

  async function start(provider: OAuthProvider) {
    if (busy) {
      return
    }
    setBusy(provider.provider)
    setError("")
    try {
      const result = await authApi.oauthAuthorize(provider.provider, "login")
      const url = safeHttpsUrl(result.authorizeUrl)
      if (!url) {
        setError(t("auth.oauthStartFailed"))
        setBusy("")
        return
      }
      try {
        if (redirectTarget) {
          sessionStorage.setItem("np:oauth-redirect", redirectTarget)
        } else {
          sessionStorage.removeItem("np:oauth-redirect")
        }
      } catch {
        // ignore storage failures
      }
      window.location.href = url
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("auth.oauthStartFailed")
      )
      setBusy("")
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted-foreground">
          {t("auth.oauthDividerLabel")}
        </span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        {visible.map((provider) => (
          <Button
            key={provider.provider}
            type="button"
            variant="outline"
            className="w-full"
            disabled={Boolean(busy)}
            onClick={() => void start(provider)}
          >
            {busy === provider.provider ? (
              <Spinner data-icon="inline-start" />
            ) : (
              providerIcon(provider)
            )}
            {label(provider)}
          </Button>
        ))}
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}

function readRedirect() {
  const value = new URLSearchParams(window.location.search).get("redirect")
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return ""
  }
  return value
}
