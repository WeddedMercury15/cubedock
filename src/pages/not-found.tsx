import { Link } from "@tanstack/react-router"

import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n"

export function NotFoundPage() {
  const { t } = useI18n()

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="font-mono text-6xl font-semibold text-muted-foreground/40">
        404
      </span>
      <h1 className="font-heading text-xl font-semibold">{t("notFound.title")}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        {t("notFound.description")}
      </p>
      <Button render={<Link to="/" />}>{t("notFound.action")}</Button>
    </div>
  )
}
