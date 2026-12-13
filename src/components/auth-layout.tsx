import { Outlet } from "@tanstack/react-router"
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
    <div className="grid min-h-svh lg:grid-cols-[1.08fr_0.92fr]">
      <div className="relative hidden overflow-hidden border-r border-white/[0.06] bg-[#05060b] lg:block">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_0%_0%,#111c3d_0%,#05060b_58%)]" />
          <div
            className="absolute -left-[18%] -top-[26%] size-[62rem] rounded-full opacity-80 motion-safe:animate-[auth-aurora-drift_24s_ease-in-out_infinite]"
            style={{
              background:
                "radial-gradient(closest-side, rgba(59,91,255,0.30), rgba(59,91,255,0.08) 55%, transparent 72%)",
            }}
          />
          <div
            className="absolute -right-[26%] top-[6%] size-[54rem] rounded-full opacity-70 motion-safe:animate-[auth-aurora-drift_32s_ease-in-out_infinite_reverse]"
            style={{
              background:
                "radial-gradient(closest-side, rgba(124,58,237,0.26), rgba(124,58,237,0.06) 55%, transparent 72%)",
            }}
          />
          <div
            className="absolute -bottom-[30%] left-[6%] size-[46rem] rounded-full opacity-60"
            style={{
              background:
                "radial-gradient(closest-side, rgba(14,165,233,0.22), rgba(14,165,233,0.04) 58%, transparent 74%)",
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.045) 1px, transparent 1px)",
              backgroundSize: "64px 64px",
              maskImage:
                "radial-gradient(ellipse 62% 58% at 42% 38%, black, transparent)",
              WebkitMaskImage:
                "radial-gradient(ellipse 62% 58% at 42% 38%, black, transparent)",
            }}
          />
          <div
            className="absolute inset-0 opacity-[0.035] mix-blend-soft-light"
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)'/%3E%3C/svg%3E\")",
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#05060b] via-[#05060b]/20 to-[#05060b]/60" />
        </div>

        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <BrandMark name={panelName} className="[&_span]:text-white" />

          <div className="flex max-w-md flex-col gap-7">
            <h1 className="font-heading text-[2.15rem] font-semibold leading-[1.18] tracking-tight">
              {t("home.title")}
            </h1>
            <ul className="flex flex-col gap-3.5 text-sm leading-relaxed text-white/65">
              {points.map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <CheckIcon className="mt-0.5 size-4 shrink-0 text-[#7ea2ff]" />
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-white/40">{t("footer.copyright")}</p>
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
      </div>
    </div>
  )
}
