import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Link, useNavigate } from "@tanstack/react-router"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n"
import { useAuthStore } from "@/stores/auth"

export function LoginPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const login = useAuthStore((state) => state.login)
  const [error, setError] = useState("")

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

  const onSubmit = form.handleSubmit(async (values) => {
    setError("")
    try {
      await login(values.username, values.password)
      const redirect = new URLSearchParams(window.location.search).get(
        "redirect"
      )
      if (redirect) {
        window.location.assign(redirect)
        return
      }
      await navigate({ to: "/servers" })
    } catch (cause) {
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
        </FieldGroup>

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
    </div>
  )
}
