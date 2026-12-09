import { Link, Outlet } from "@tanstack/react-router"
import { CheckIcon } from "lucide-react"

import { BrandMark } from "@/components/brand-mark"
import { LanguageSwitcher } from "@/components/language-switcher"
import { ThemeToggle } from "@/components/theme-toggle"
import { useSite } from "@/hooks/use-site"
import { useI18n } from "@/i18n"

export function AuthLayout() {
  const { t } = useI18n()
  const { panelName } = useSite()

  const points = [
    t("home.featureDeployDescription"),
    t("home.featureDataDescription"),
    t("home.featureAiDescription"),
  ]

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-zinc-950 lg:block">
        <img
          src="/backgrounds/aurora.webp"
          alt=""
          className="absolute inset-0 size-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/10" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <BrandMark name={panelName} className="[&_span]:text-white" />
          <div className="flex max-w-md flex-col gap-6">
            <h1 className="font-heading text-3xl font-semibold tracking-tight">
              {t("home.title")}
            </h1>
            <ul className="flex flex-col gap-3 text-sm text-white/70">
              {points.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <CheckIcon className="mt-0.5 size-4 shrink-0 text-white" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-white/50">{t("footer.copyright")}</p>
        </div>
      </div>

      <div className="flex flex-col">
        <div className="flex items-center justify-between p-4 lg:justify-end">
          <BrandMark name={panelName} className="lg:hidden" />
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 pb-12">
          <div className="w-full max-w-sm">
            <Outlet />
          </div>
        </div>
        <div className="flex justify-center gap-4 p-4 text-xs text-muted-foreground">
          <Link to="/legal/$slug" params={{ slug: "terms-of-service" }}>
            {t("footer.terms")}
          </Link>
          <Link to="/legal/$slug" params={{ slug: "privacy-policy" }}>
            {t("footer.privacy")}
          </Link>
        </div>
      </div>
    </div>
  )
}
