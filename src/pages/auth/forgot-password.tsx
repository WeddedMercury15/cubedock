import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Link } from "@tanstack/react-router"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useSmsCountdown } from "@/hooks/use-sms-countdown"
import { useI18n } from "@/i18n"
import { authApi } from "@/lib/api/auth"

export function ForgotPasswordPage() {
  const { t } = useI18n()
  const [error, setError] = useState("")
  const [done, setDone] = useState(false)
  const [sending, setSending] = useState(false)
  const { seconds, start } = useSmsCountdown()

  const schema = useMemo(
    () =>
      z
        .object({
          phone: z.string().min(6, t("auth.phonePlaceholder")),
          code: z.string().min(4, t("auth.codePlaceholder")),
          password: z.string().min(8, t("auth.passwordHint")),
          confirmPassword: z.string(),
        })
        .refine((values) => values.password === values.confirmPassword, {
          path: ["confirmPassword"],
          message: t("auth.passwordConfirm"),
        }),
    [t]
  )

  type FormValues = z.infer<typeof schema>

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { phone: "", code: "", password: "", confirmPassword: "" },
  })

  const onSubmit = form.handleSubmit(async (values) => {
    setError("")
    try {
      await authApi.confirmPasswordReset({
        phone: values.phone,
        code: values.code,
        password: values.password,
      })
      setDone(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("error.generic"))
    }
  })

  async function sendCode() {
    const phone = form.getValues("phone")
    if (!phone) {
      form.setError("phone", { message: t("auth.phonePlaceholder") })
      return
    }

    setSending(true)
    try {
      await authApi.sendPasswordResetSms(phone)
      start()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("error.generic"))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {t("auth.forgotTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("auth.forgotDescription")}
        </p>
      </div>

      {done ? (
        <div className="flex flex-col gap-4">
          <Alert>
            <AlertDescription>{t("auth.resetSuccess")}</AlertDescription>
          </Alert>
          <Button render={<Link to="/login" />}>{t("auth.backToLogin")}</Button>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate>
          <FieldGroup>
            <Field data-invalid={Boolean(form.formState.errors.phone)}>
              <FieldLabel htmlFor="phone">{t("auth.phone")}</FieldLabel>
              <Input
                id="phone"
                inputMode="tel"
                autoComplete="tel"
                placeholder={t("auth.phonePlaceholder")}
                aria-invalid={Boolean(form.formState.errors.phone)}
                {...form.register("phone")}
              />
              <FieldError errors={[form.formState.errors.phone]} />
            </Field>

            <Field data-invalid={Boolean(form.formState.errors.code)}>
              <FieldLabel htmlFor="code">{t("auth.smsCode")}</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder={t("auth.codePlaceholder")}
                  aria-invalid={Boolean(form.formState.errors.code)}
                  {...form.register("code")}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0"
                  disabled={sending || seconds > 0}
                  onClick={() => void sendCode()}
                >
                  {sending && <Spinner data-icon="inline-start" />}
                  {seconds > 0
                    ? t("auth.resendIn", { seconds })
                    : t("auth.sendCode")}
                </Button>
              </div>
              <FieldError errors={[form.formState.errors.code]} />
            </Field>

            <Field data-invalid={Boolean(form.formState.errors.password)}>
              <FieldLabel htmlFor="password">
                {t("auth.newPassword")}
              </FieldLabel>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(form.formState.errors.password)}
                {...form.register("password")}
              />
              <FieldError errors={[form.formState.errors.password]} />
            </Field>

            <Field
              data-invalid={Boolean(form.formState.errors.confirmPassword)}
            >
              <FieldLabel htmlFor="confirmPassword">
                {t("auth.passwordConfirm")}
              </FieldLabel>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(form.formState.errors.confirmPassword)}
                {...form.register("confirmPassword")}
              />
              <FieldError errors={[form.formState.errors.confirmPassword]} />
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
            {form.formState.isSubmitting && (
              <Spinner data-icon="inline-start" />
            )}
            {t("auth.resetAction")}
          </Button>
        </form>
      )}

      <p className="text-center text-sm text-muted-foreground">
        <Link
          to="/login"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          {t("auth.backToLogin")}
        </Link>
      </p>
    </div>
  )
}
