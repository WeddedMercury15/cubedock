import { useEffect, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import {
  ArrowRightIcon,
  ArrowUpIcon,
  CalendarClockIcon,
  CheckIcon,
  FileIcon,
  HardDriveIcon,
  RocketIcon,
  ServerIcon,
  SparklesIcon,
  TerminalIcon,
  Undo2Icon,
  WrenchIcon,
} from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  CodeBlock,
  CodeBlockContent,
} from "@/components/ui/code-block"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import {
  Message,
  MessageContent,
} from "@/components/ui/message"
import { Marquee } from "@/components/ui/marquee"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"
import { useSite } from "@/hooks/use-site"
import { assetUrl } from "@/lib/api/client"
import { useI18n } from "@/i18n"
import { publicApi } from "@/lib/api/public"
import { formatMemory, formatMoney } from "@/lib/format"

export function HomePage() {
  const { t } = useI18n()
  const { site } = useSite()
  const catalog = useQuery({
    queryKey: ["public", "catalog"],
    queryFn: publicApi.catalog,
    staleTime: 5 * 60_000,
  })

  const games = catalog.data?.games?.slice(0, 6) ?? []
  const plans =
    catalog.data?.plans?.filter((plan) => !plan.comingSoon).slice(0, 3) ?? []

  const features = [
    {
      icon: RocketIcon,
      title: t("home.featureDeployTitle"),
      description: t("home.featureDeployDescription"),
    },
    {
      icon: HardDriveIcon,
      title: t("home.featureDataTitle"),
      description: t("home.featureDataDescription"),
    },
    {
      icon: ServerIcon,
      title: t("home.featureOpsTitle"),
      description: t("home.featureOpsDescription"),
    },
  ]

  const comparisonRows = [
    {
      label: t("home.vsRow1Label"),
      old: t("home.vsRow1Old"),
      new: t("home.vsRow1New"),
    },
    {
      label: t("home.vsRow2Label"),
      old: t("home.vsRow2Old"),
      new: t("home.vsRow2New"),
    },
    {
      label: t("home.vsRow3Label"),
      old: t("home.vsRow3Old"),
      new: t("home.vsRow3New"),
    },
    {
      label: t("home.vsRow4Label"),
      old: t("home.vsRow4Old"),
      new: t("home.vsRow4New"),
    },
    {
      label: t("home.vsRow5Label"),
      old: t("home.vsRow5Old"),
      new: t("home.vsRow5New"),
    },
  ]

  const faqs = [
    { question: t("home.faq1Question"), answer: t("home.faq1Answer") },
    { question: t("home.faq2Question"), answer: t("home.faq2Answer") },
    { question: t("home.faq3Question"), answer: t("home.faq3Answer") },
    { question: t("home.faq4Question"), answer: t("home.faq4Answer") },
    { question: t("home.faq5Question"), answer: t("home.faq5Answer") },
    { question: t("home.faq6Question"), answer: t("home.faq6Answer") },
  ]

  const reviews = [
    {
      text: t("home.review1Text"),
      name: t("home.review1Name"),
      meta: t("home.review1Meta"),
      avatar: "/reviews/limu.png",
    },
    {
      text: t("home.review2Text"),
      name: t("home.review2Name"),
      meta: t("home.review2Meta"),
      avatar: "/reviews/fenghui.png",
    },
    {
      text: t("home.review3Text"),
      name: t("home.review3Name"),
      meta: t("home.review3Meta"),
      avatar: "/reviews/winner.png",
    },
    {
      text: t("home.review4Text"),
      name: t("home.review4Name"),
      meta: t("home.review4Meta"),
      avatar: "/reviews/yunxi.png",
    },
    {
      text: t("home.review5Text"),
      name: t("home.review5Name"),
      meta: t("home.review5Meta"),
      avatar: "/reviews/yuangu.png",
    },
    {
      text: t("home.review6Text"),
      name: t("home.review6Name"),
      meta: t("home.review6Meta"),
      avatar: "/reviews/suo.png",
    },
  ]

  return (
    <div className="flex flex-col">
      <section className="relative overflow-hidden border-b">
        <img
          src="/backgrounds/hero.webp"
          alt=""
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/90 to-background/30" />
        <div className="relative mx-auto w-full max-w-6xl px-4 py-20 lg:py-28">
          <div className="flex max-w-2xl flex-col items-start gap-5">
            <Badge
              variant="outline"
              className="h-6 gap-1.5 rounded-4xl bg-background/60 px-2.5 text-[13px] [&>svg]:size-3.5!"
            >
              <SparklesIcon />
              {t("home.badge")}
            </Badge>
            <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              {t("home.title")}
            </h1>
            <p className="max-w-xl text-base text-muted-foreground">
              {t("home.description")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="lg" render={<Link to="/game-list" />}>
                {t("home.primaryCta")}
                <ArrowRightIcon data-icon="inline-end" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                render={<Link to="/pricing" />}
              >
                {t("home.secondaryCta")}
              </Button>
            </div>
            <div className="mt-6 grid w-full max-w-lg grid-cols-3 gap-3">
              <Stat
                value={catalog.data ? String(catalog.data.games.length) : "—"}
                label={t("home.statGames")}
              />
              <Stat
                value={catalog.data ? String(catalog.data.plans.length) : "—"}
                label={t("home.statPlans")}
              />
              <Stat
                value={
                  site?.dataRetentionDays ? String(site.dataRetentionDays) : "—"
                }
                label={t("home.statRetention")}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              {t("home.aiSectionTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("home.aiSectionDescription")}
            </p>
          </div>
        </div>

        <AiRunTranscript />
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              {t("home.featuredTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("home.featuredDescription")}
            </p>
          </div>
          <Button variant="ghost" size="sm" render={<Link to="/game-list" />}>
            {t("common.viewAll")}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
        {catalog.isLoading ? (
          <LoadingState />
        ) : catalog.isError ? (
          <ErrorState onRetry={() => void catalog.refetch()} />
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {games.map((game) => (
              <Card key={game.id} className="overflow-hidden pt-0">
                <img
                  src={assetUrl(game.iconUrl)}
                  alt={game.name}
                  loading="lazy"
                  className="aspect-[16/9] w-full object-cover"
                />
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-2">
                    <span className="truncate">{game.name}</span>
                    <Badge variant="secondary">
                      {t("games.templates", { count: game.templateCount })}
                    </Badge>
                  </CardTitle>
                  <CardDescription className="line-clamp-2">
                    {game.description}
                  </CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="border-y bg-muted/30">
        <div className="mx-auto w-full max-w-6xl px-4 py-16">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              {t("home.featuresTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("home.featuresDescription")}
            </p>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <Card key={feature.title}>
                <CardHeader>
                  <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-muted">
                    <feature.icon className="size-4" />
                  </div>
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y bg-muted/30">
        <div className="mx-auto w-full max-w-6xl px-4 py-16">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              {t("home.vsTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("home.vsSubtitle")}
            </p>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Card className="bg-muted/40">
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  <span>{t("home.vsOldTitle")}</span>
                  <Badge variant="secondary">{t("home.vsOldBadge")}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {comparisonRows.map((row) => (
                  <div key={row.label} className="flex flex-col gap-0.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      {row.label}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {row.old}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="border-foreground/25">
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  <span>{t("home.vsNewTitle")}</span>
                  <Badge>{t("home.vsNewBadge")}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {comparisonRows.map((row) => (
                  <div key={row.label} className="flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">
                      {row.label}
                    </span>
                    <span className="flex items-start gap-2 text-sm font-medium">
                      <CheckIcon className="mt-0.5 size-4 shrink-0" />
                      {row.new}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              {t("home.pricingTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("home.pricingDescription")}
            </p>
          </div>
          <Button variant="ghost" size="sm" render={<Link to="/pricing" />}>
            {t("common.viewAll")}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => (
            <Card key={plan.id}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  <span>{plan.name}</span>
                  {plan.isRecommended && (
                    <Badge>{t("common.recommended")}</Badge>
                  )}
                </CardTitle>
                <CardDescription className="line-clamp-2">
                  {plan.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex items-baseline gap-1">
                  <span className="font-heading text-2xl font-semibold">
                    {formatMoney(plan.priceMonthly)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("common.perMonth")}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline">{formatMemory(plan.memoryMb)}</Badge>
                  <Badge variant="outline">{formatMemory(plan.diskMb)}</Badge>
                  <Badge variant="outline">{plan.bandwidthMbps} Mbps</Badge>
                </div>
                <Button variant="outline" render={<Link to="/pricing" />}>
                  {t("pricing.start")}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              {t("home.faqTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("home.faqDescription")}
            </p>
          </div>
          <Button variant="ghost" size="sm" render={<Link to="/help" />}>
            {t("home.faqAskCta")}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
        <Accordion className="mx-auto mt-6 w-full max-w-3xl border-t">
          {faqs.map((faq) => (
            <AccordionItem key={faq.question} value={faq.question}>
              <AccordionTrigger className="py-4 hover:no-underline">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="pb-4">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {faq.answer}
                </p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      <section className="border-y bg-muted/30 py-16">
        <div className="mx-auto w-full max-w-6xl px-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              {t("home.reviewsTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("home.reviewsSubtitle")}
            </p>
          </div>
        </div>
        <div className="mt-8 flex flex-col gap-4 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
          {[reviews.slice(0, 3), reviews.slice(3)].map((row, rowIndex) => (
            <Marquee
              key={rowIndex}
              pauseOnHover
              reverse={rowIndex === 1}
              repeat={2}
              className={
                (rowIndex === 0 ? "[--duration:96s]" : "[--duration:104s]") +
                " [--gap:1rem] p-0"
              }
            >
              {[0, 1, 2].flatMap((repeat) =>
                row.map((review) => (
                  <ReviewCard
                    key={`${review.name}-${repeat}`}
                    review={review}
                  />
                ))
              )}
            </Marquee>
          ))}
        </div>
      </section>

      <section className="border-t bg-muted/30">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-4 px-4 py-16 text-center">
          <CalendarClockIcon className="size-6 text-muted-foreground" />
          <h2 className="font-heading text-2xl font-semibold tracking-tight">
            {t("home.ctaTitle")}
          </h2>
          <p className="max-w-lg text-sm text-muted-foreground">
            {t("home.ctaDescription")}
          </p>
          <Button size="lg" render={<Link to="/register" />}>
            {t("home.ctaAction")}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
      </section>
    </div>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-lg border bg-background/60 p-3 backdrop-blur">
      <div className="font-heading text-xl font-semibold">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}

function AiRunTranscript() {
  const { t } = useI18n()
  const ref = useRef<HTMLDivElement | null>(null)
  const [runId, setRunId] = useState(0)
  const [typed, setTyped] = useState(0)
  const [revealed, setRevealed] = useState(0)
  const [running, setRunning] = useState(false)
  const prompt = t("home.aiPrompt")
  const totalSteps = 6

  useEffect(() => {
    const element = ref.current
    if (!element) {
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRunId((current) => current + 1)
        }
      },
      { threshold: 0.35 }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (runId === 0) {
      return
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTyped(prompt.length)
      setRevealed(totalSteps)
      setRunning(false)
      return
    }

    setTyped(0)
    setRevealed(0)
    setRunning(true)

    const timers: number[] = []
    let clock = 0
    const schedule = (delay: number, action: () => void) => {
      clock += delay
      timers.push(window.setTimeout(action, clock))
    }

    for (let index = 1; index <= prompt.length; index += 1) {
      schedule(46, () => setTyped(index))
    }
    for (let step = 1; step <= totalSteps; step += 1) {
      schedule(step === 1 ? 320 : step === 2 ? 520 : 680, () =>
        setRevealed(step)
      )
    }
    schedule(600, () => setRunning(false))

    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId])

  const submitted = revealed >= 1
  const finished = !running && revealed >= totalSteps

  return (
    <div
      ref={ref}
      className="mt-6 overflow-hidden rounded-xl border bg-card text-card-foreground"
    >
      <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">
            {t("home.aiSessionTitle")}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {t("home.aiSessionSummary")}
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          title={t("server.ai.undo.headerHint")}
          disabled={!finished}
          className="shrink-0"
        >
          <Undo2Icon />
          <span className="hidden sm:inline">
            {t("server.ai.undo.headerButton")}
          </span>
        </Button>
      </div>

      <div className="flex min-h-[19rem] flex-col gap-3 px-4 py-4">
        {submitted && (
          <Message align="end">
            <MessageContent>
              <Bubble align="end" variant="muted">
                <BubbleContent className="whitespace-pre-wrap">
                  {prompt}
                </BubbleContent>
              </Bubble>
            </MessageContent>
          </Message>
        )}

        {revealed >= 2 && (
          <Message align="start">
            <MessageContent className="gap-3">
              <p className="text-sm leading-6">
                {t("home.aiAssistant1")}
              </p>
              {revealed >= 3 && (
                <Trace>
                  {[
                    {
                      icon: <FileIcon />,
                      title: t("home.aiToolRead"),
                      description: t("home.aiToolReadResult"),
                    },
                    {
                      icon: <WrenchIcon />,
                      title: t("home.aiToolConfig"),
                      description: t("home.aiToolConfigResult"),
                    },
                    {
                      icon: <TerminalIcon />,
                      title: t("home.aiToolRestart"),
                      description: t("home.aiToolRestartResult"),
                    },
                  ]
                    .slice(0, revealed - 2)
                    .map((tool) => (
                      <TraceCollapsible key={tool.title}>
                        <TraceCollapsibleTrigger>
                          <TraceLine>
                            <TraceIcon>{tool.icon}</TraceIcon>
                            <TraceTitle>
                              {t("server.ai.toolStatus.completed")} {tool.title}
                            </TraceTitle>
                          </TraceLine>
                        </TraceCollapsibleTrigger>
                        <TraceCollapsibleContent>
                          <CodeBlock size="sm">
                            <CodeBlockContent wrap className="max-h-64">
                              {tool.description}
                            </CodeBlockContent>
                          </CodeBlock>
                        </TraceCollapsibleContent>
                      </TraceCollapsible>
                    ))}
                </Trace>
              )}
              {revealed >= 6 && (
                <p className="text-sm leading-6">
                  {t("home.aiAssistant2")}
                </p>
              )}
              {!finished && (
                <p className="text-sm text-muted-foreground">
                  <span className="shimmer">{t("server.ai.thinking")}</span>
                </p>
              )}
            </MessageContent>
          </Message>
        )}
        {submitted && revealed < 2 && (
          <Message align="start">
            <MessageContent className="gap-3">
              <p className="text-sm text-muted-foreground">
                <span className="shimmer">{t("server.ai.thinking")}</span>
              </p>
            </MessageContent>
          </Message>
        )}
      </div>

      <form
        className="border-t px-3 py-3"
        onSubmit={(event) => event.preventDefault()}
      >
        <InputGroup>
          <InputGroupTextarea
            readOnly
            rows={1}
            value={submitted ? "" : prompt.slice(0, typed)}
            placeholder={t("server.ai.placeholder")}
            className="max-h-40 px-3 py-2.5"
          />
          <InputGroupAddon align="block-end" className="pb-2">
            <InputGroupButton
              type="submit"
              size="icon-sm"
              variant="default"
              className="ml-auto rounded-full"
              aria-label={t("server.ai.send")}
            >
              <ArrowUpIcon />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </form>
    </div>
  )
}

function ReviewCard({
  review,
}: {
  review: { text: string; name: string; meta: string; avatar: string }
}) {
  return (
    <figure className="flex h-[11.5rem] w-[24rem] shrink-0 flex-col rounded-xl border bg-card p-5">
      <div
        className="text-xs tracking-[0.15em] text-amber-500"
        aria-hidden="true"
      >
        ★★★★★
      </div>
      <blockquote className="mt-3 line-clamp-4 text-sm leading-relaxed">
        {review.text}
      </blockquote>
      <figcaption className="mt-auto flex items-center gap-2.5 pt-3">
        <img
          src={review.avatar}
          alt=""
          loading="lazy"
          className="size-8 rounded-full object-cover"
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{review.name}</p>
          <p className="text-xs text-muted-foreground">{review.meta}</p>
        </div>
      </figcaption>
    </figure>
  )
}
