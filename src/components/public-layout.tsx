import { useState, type ReactNode } from "react"
import { Link, Outlet } from "@tanstack/react-router"
import { MenuIcon } from "lucide-react"

import { BrandMark } from "@/components/brand-mark"
import { LanguageSwitcher } from "@/components/language-switcher"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { useSite } from "@/hooks/use-site"
import { useI18n } from "@/i18n"
import { useAuthStore } from "@/stores/auth"

const footerLink = "w-fit text-sm text-muted-foreground hover:text-foreground"

export function PublicLayout() {
  const { t } = useI18n()
  const { panelName } = useSite()
  const session = useAuthStore((state) => state.session)
  const [menuOpen, setMenuOpen] = useState(false)

  const navItems = [
    { to: "/", label: t("nav.home") },
    { to: "/game-list", label: t("nav.games") },
    { to: "/pricing", label: t("nav.pricing") },
    { to: "/help", label: t("nav.help") },
    { to: "/status", label: t("nav.status") },
  ] as const

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4">
          <BrandMark name={panelName} />
          <nav className="ml-4 hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.to === "/" }}
                className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                activeProps={{ className: "bg-muted text-foreground" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
            <Separator
              orientation="vertical"
              className="mx-1 hidden h-5 sm:block"
            />
            {session ? (
              <Button size="sm" render={<Link to="/servers" />}>
                {t("nav.console")}
              </Button>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="hidden sm:inline-flex"
                  render={<Link to="/login" />}
                >
                  {t("common.login")}
                </Button>
                <Button
                  size="sm"
                  className="hidden sm:inline-flex"
                  render={<Link to="/register" />}
                >
                  {t("common.register")}
                </Button>
              </>
            )}
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="md:hidden"
                    aria-label="Menu"
                  />
                }
              >
                <MenuIcon />
              </SheetTrigger>
              <SheetContent side="right" className="w-72">
                <SheetHeader className="border-b">
                  <SheetTitle>
                    <BrandMark name={panelName} />
                  </SheetTitle>
                </SheetHeader>
                <nav className="flex flex-col gap-1 px-3">
                  {navItems.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMenuOpen(false)}
                      activeOptions={{ exact: item.to === "/" }}
                      className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                      activeProps={{ className: "bg-muted text-foreground" }}
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
                <Separator />
                <div className="flex flex-col gap-2 px-3 pb-4">
                  {session ? (
                    <Button render={<Link to="/servers" />}>
                      {t("nav.console")}
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="outline"
                        render={<Link to="/login" />}
                      >
                        {t("common.login")}
                      </Button>
                      <Button render={<Link to="/register" />}>
                        {t("common.register")}
                      </Button>
                    </>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t bg-muted/30">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-3">
            <BrandMark name={panelName} />
            <p className="max-w-64 text-sm text-muted-foreground">
              {t("footer.tagline")}
            </p>
          </div>
          <FooterGroup title={t("footer.product")}>
            <Link to="/game-list" className={footerLink}>
              {t("footer.games")}
            </Link>
            <Link to="/pricing" className={footerLink}>
              {t("footer.pricing")}
            </Link>
            <Link to="/status" className={footerLink}>
              {t("footer.status")}
            </Link>
          </FooterGroup>
          <FooterGroup title={t("footer.resources")}>
            <Link to="/help" className={footerLink}>
              {t("footer.help")}
            </Link>
            <Link to="/status" className={footerLink}>
              {t("footer.status")}
            </Link>
          </FooterGroup>
          <FooterGroup title={t("footer.legal")}>
            <Link
              to="/legal/$slug"
              params={{ slug: "terms-of-service" }}
              className={footerLink}
            >
              {t("footer.terms")}
            </Link>
            <Link
              to="/legal/$slug"
              params={{ slug: "privacy-policy" }}
              className={footerLink}
            >
              {t("footer.privacy")}
            </Link>
            <Link
              to="/legal/$slug"
              params={{ slug: "refund-policy" }}
              className={footerLink}
            >
              {t("footer.refund")}
            </Link>
          </FooterGroup>
        </div>
        <div className="border-t py-6 text-center text-xs text-muted-foreground">
          {t("footer.copyright")}
        </div>
      </footer>
    </div>
  )
}

function FooterGroup({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium text-muted-foreground">{title}</span>
      {children}
    </div>
  )
}
