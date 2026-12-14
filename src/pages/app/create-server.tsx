import { useEffect, useMemo, useRef, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useNavigate, useSearch } from "@tanstack/react-router"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BotIcon,
  CheckIcon,
  Gamepad2Icon,
  SendIcon,
  SparklesIcon,
} from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group"
import { useI18n } from "@/i18n"
import type { MessageKey } from "@/i18n"
import { assetUrl } from "@/lib/api/client"
import { publicApi } from "@/lib/api/public"
import { serversApi } from "@/lib/api/servers"
import type { CatalogPlan } from "@/lib/api/types"
import { formatCpu, formatMemory, formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

type Step = 1 | 2

type CycleOption = {
  cycle: string
  months: number
  price: number
  monthlyEquivalent: number
  discountPercent: number
}

const HIDDEN_VARIABLES = new Set([
  "SERVER_MEMORY",
  "JAVA_VERSION",
  "SERVER_PORT",
])

const MINECRAFT_VERSION_FALLBACK = [
  "26.2",
  "26.1.2",
  "1.21.11",
  "1.21.4",
  "1.20.6",
  "1.20.1",
  "1.19.2",
  "1.18.2",
  "1.16.5",
  "1.12.2",
  "1.8.8",
]

type TemplateMeta = {
  copy: MessageKey
  long: MessageKey
  badges: MessageKey[]
}

const TEMPLATE_META: { test: RegExp; meta: TemplateMeta }[] = [
  {
    test: /levilamina|liteloader/,
    meta: {
      copy: "create.distroLeviLamina",
      long: "create.templateLongLeviLamina",
      badges: ["create.badgePlugins"],
    },
  },
  {
    test: /pocketmine/,
    meta: {
      copy: "create.distroPocketMine",
      long: "create.templateLongPocketMine",
      badges: ["create.badgePlugins"],
    },
  },
  {
    test: /nukkit/,
    meta: {
      copy: "create.distroNukkit",
      long: "create.templateLongNukkit",
      badges: ["create.badgePlugins"],
    },
  },
  {
    test: /bds|bedrock/,
    meta: {
      copy: "create.distroBds",
      long: "create.templateLongBds",
      badges: ["create.badgeVanilla"],
    },
  },
  {
    test: /folia/,
    meta: {
      copy: "create.distroFolia",
      long: "create.templateLongFolia",
      badges: ["create.badgePerformance", "create.badgePlugins"],
    },
  },
  {
    test: /paper/,
    meta: {
      copy: "create.distroPaper",
      long: "create.templateLongPaper",
      badges: ["create.badgePerformance", "create.badgePlugins"],
    },
  },
  {
    test: /purpur/,
    meta: {
      copy: "create.distroPurpur",
      long: "create.templateLongPurpur",
      badges: ["create.badgePerformance", "create.badgePlugins"],
    },
  },
  {
    test: /vanilla|官方/,
    meta: {
      copy: "create.distroVanilla",
      long: "create.templateLongVanilla",
      badges: ["create.badgeVanilla"],
    },
  },
  {
    test: /arclight|mohist|catserver/,
    meta: {
      copy: "create.distroArclight",
      long: "create.templateLongArclight",
      badges: ["create.badgePlugins", "create.badgeMods"],
    },
  },
  {
    test: /neoforge/,
    meta: {
      copy: "create.distroNeoForge",
      long: "create.templateLongNeoForge",
      badges: ["create.badgeMods"],
    },
  },
  {
    test: /forge/,
    meta: {
      copy: "create.distroForge",
      long: "create.templateLongForge",
      badges: ["create.badgeMods"],
    },
  },
  {
    test: /fabric|quilt/,
    meta: {
      copy: "create.distroFabric",
      long: "create.templateLongFabric",
      badges: ["create.badgeMods", "create.badgeLightweight"],
    },
  },
  {
    test: /spigot|bukkit/,
    meta: {
      copy: "create.distroSpigot",
      long: "create.templateLongSpigot",
      badges: ["create.badgePlugins"],
    },
  },
  {
    test: /custom-(terminal|graphical)/,
    meta: {
      copy: "create.distroEmptyServer",
      long: "create.templateLongEmptyServer",
      badges: ["create.badgeCustom"],
    },
  },
  {
    test: /custom|modpack|empty|自定义|整合包/,
    meta: {
      copy: "create.distroCustom",
      long: "create.templateLongCustom",
      badges: ["create.badgeCustom", "create.badgeMods"],
    },
  },
  {
    test: /tshock/,
    meta: {
      copy: "create.serverTypeTShock",
      long: "create.templateLongTShock",
      badges: ["create.badgePlugins"],
    },
  },
  {
    test: /tmodloader/,
    meta: {
      copy: "create.serverTypeTModLoader",
      long: "create.templateLongTModLoader",
      badges: ["create.badgeMods"],
    },
  },
]

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-48 truncate text-right font-medium">{value}</span>
    </div>
  )
}

export function CreateServerPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const search = useSearch({ strict: false }) as {
    plan?: string
    game?: string
  }
  const catalog = useQuery({
    queryKey: ["public", "catalog"],
    queryFn: publicApi.catalog,
    staleTime: 5 * 60_000,
  })
  const createPlans = useQuery({
    queryKey: ["client", "plans", "create"],
    queryFn: serversApi.createPlans,
    staleTime: 5 * 60_000,
    retry: false,
  })

  const [mode, setMode] = useState<"manual" | "ai">("manual")
  const [step, setStep] = useState<Step>(1)
  const [maxStep, setMaxStep] = useState<Step>(1)
  const [planTier, setPlanTier] = useState("")
  const [gameSlug, setGameSlug] = useState(search.game ?? "")
  const [templateId, setTemplateId] = useState("")
  const [planSlug, setPlanSlug] = useState(search.plan ?? "")
  const [billingCycle, setBillingCycle] = useState("monthly")
  const [name, setName] = useState("")
  const [variables, setVariables] = useState<Record<string, string>>({})
  const [error, setError] = useState("")
  const [playerCount, setPlayerCount] = useState("")
  const [aiInput, setAiInput] = useState("")
  const [aiMessages, setAiMessages] = useState<
    Array<{ role: "user" | "assistant" | "system"; text: string }>
  >([])

  const templateDetail = useQuery({
    queryKey: ["server-template", templateId],
    queryFn: () => serversApi.template(templateId),
    enabled: Boolean(templateId),
    staleTime: 5 * 60_000,
  })

  useEffect(() => {
    const list = templateDetail.data?.variables ?? []
    if (list.length === 0) {
      setVariables({})
      return
    }
    const next: Record<string, string> = {}
    for (const variable of list) {
      if (variable.userEditable === false) {
        continue
      }
      next[variable.key] = String(variable.defaultValue ?? "")
    }
    setVariables(next)
  }, [templateDetail.data])

  const games = catalog.data?.games ?? []
  const plans = useMemo(
    () => catalog.data?.plans.filter((plan) => !plan.comingSoon) ?? [],
    [catalog.data]
  )
  const templates = useMemo(
    () =>
      catalog.data?.templates.filter(
        (template) => !gameSlug || template.gameTypeSlug === gameSlug
      ) ?? [],
    [catalog.data, gameSlug]
  )
  const selectedGame = games.find((game) => game.slug === gameSlug)
  const selectedTemplate = templates.find(
    (template) => template.id === templateId
  )
  const selectedPlan = plans.find((plan) => plan.slug === planSlug)

  function resolvePlanPricing(plan?: CatalogPlan) {
    if (!plan) {
      return null
    }
    const remote = createPlans.data?.results.find(
      (item) =>
        String(item.id) === String(plan.id) ||
        (item.slug && item.slug === plan.slug)
    )
    const promotion = remote?.promotion
    const listMonthly = Number(remote?.priceMonthly ?? plan.priceMonthly ?? 0)
    const monthly = Number(
      promotion?.prices?.monthly?.promo ?? remote?.priceMonthly ?? plan.priceMonthly ?? 0
    )
    return {
      listMonthly,
      monthly,
      discounted: monthly > 0 && monthly < listMonthly,
      quarterly: promotion?.prices?.quarterly?.promo ?? remote?.priceQuarterly,
      yearly: promotion?.prices?.yearly?.promo ?? remote?.priceYearly,
      promotionLabel: promotion?.label,
    }
  }

  const cycleOptions = useMemo<CycleOption[]>(() => {
    const pricing = resolvePlanPricing(selectedPlan)
    if (!pricing) {
      return []
    }
    const monthly = pricing.monthly
    const options: CycleOption[] = [
      {
        cycle: "monthly",
        months: 1,
        price: monthly,
        monthlyEquivalent: monthly,
        discountPercent: 0,
      },
    ]
    const push = (cycle: string, months: number, value?: string | number) => {
      if (value === undefined || value === null || value === "") {
        return
      }
      const price = Number(value)
      if (!Number.isFinite(price) || price <= 0) {
        return
      }
      const monthlyEquivalent = price / months
      const discountPercent =
        monthly > 0
          ? Math.max(Math.round((1 - monthlyEquivalent / monthly) * 100), 0)
          : 0
      options.push({
        cycle,
        months,
        price,
        monthlyEquivalent,
        discountPercent,
      })
    }
    push("quarterly", 3, pricing.quarterly)
    push("yearly", 12, pricing.yearly)
    return options
  }, [createPlans.data, selectedPlan])

  useEffect(() => {
    if (
      cycleOptions.length > 0 &&
      !cycleOptions.some((option) => option.cycle === billingCycle)
    ) {
      setBillingCycle("monthly")
    }
  }, [billingCycle, cycleOptions])

  const selectedCycle =
    cycleOptions.find((option) => option.cycle === billingCycle) ??
    cycleOptions[0]

  const tiers = useMemo(
    () =>
      plans
        .filter((plan) => plan.cpuTier?.slug)
        .filter(
          (plan, index, list) =>
            list.findIndex(
              (item) => item.cpuTier?.slug === plan.cpuTier?.slug
            ) === index
        )
        .map((plan) => plan.cpuTier!),
    [plans]
  )
  const visiblePlans = planTier
    ? plans.filter((plan) => plan.cpuTier?.slug === planTier)
    : plans
  const planGroups = useMemo(() => {
    const groups = planTier
      ? [
          {
            slug: planTier,
            name:
              tiers.find((tier) => tier.slug === planTier)?.name ??
              t("create.plan"),
            pitch: "",
            plans: visiblePlans,
          },
        ]
      : tiers
          .map((tier) => ({
            slug: tier.slug,
            name: tier.name,
            pitch: tier.cpuModels?.length
              ? tier.cpuModels.join(" / ")
              : tier.vendor?.toLowerCase() === "mixed"
                ? t("create.planTierMixed")
                : tier.vendor || "",
            plans: plans.filter(
              (plan) => plan.cpuTier?.slug === tier.slug
            ),
          }))
          .filter((group) => group.plans.length > 0)

    if (!planTier) {
      const others = plans.filter((plan) => !plan.cpuTier?.slug)
      if (others.length > 0) {
        groups.push({
          slug: "",
          name: t("create.planTierOther"),
          pitch: "",
          plans: others,
        })
      }
    }

    return groups
  }, [planTier, plans, t, tiers, visiblePlans])
  const editableVariables = (templateDetail.data?.variables ?? []).filter(
    (variable) =>
      variable.userEditable !== false && !HIDDEN_VARIABLES.has(variable.key)
  )
  const serverTypeVariable = editableVariables.find(
    (variable) => variable.key === "SERVER_TYPE"
  )
  const serverTypeValue = serverTypeVariable
    ? String(
        variables[serverTypeVariable.key] ??
          serverTypeVariable.defaultValue ??
          ""
      )
    : ""
  const versionVariable = editableVariables.find(
    (variable) =>
      variable.key !== "SERVER_TYPE" &&
      (variable.semanticHint === "game_version" ||
        variable.semanticHint === "gameVersion" ||
        /(mc|game)[_-]?version/i.test(variable.key) ||
        /(minecraft|game)\s*version/i.test(variable.label ?? "") ||
        (/version/i.test(variable.key) && !/loader/i.test(variable.key)))
  )
  const versionValue = versionVariable
    ? String(variables[versionVariable.key] ?? "")
    : ""
  const loaderVariable = editableVariables.find(
    (variable) =>
      variable.key === "LOADER_VERSION" ||
      /loader[_-]?version/i.test(variable.key)
  )
  const loaderValue = loaderVariable
    ? String(variables[loaderVariable.key] ?? "")
    : ""
  const versionCatalog = useQuery({
    queryKey: [
      "game-versions",
      gameSlug,
      selectedTemplate?.slug,
      serverTypeValue,
    ],
    queryFn: () =>
      serversApi.gameVersions({
        game: gameSlug,
        distribution: serverTypeValue || selectedTemplate?.slug,
      }),
    enabled: Boolean(gameSlug && selectedTemplate && versionVariable),
    staleTime: 5 * 60_000,
    retry: false,
  })
  const versionOptions = useMemo(() => {
    if (!versionVariable) {
      return []
    }
    const values = new Set<string>(versionCatalog.data?.versions ?? [])
    if (values.size === 0 && gameSlug === "minecraft") {
      for (const value of MINECRAFT_VERSION_FALLBACK) {
        values.add(value)
      }
    }
    if (versionValue) {
      values.add(versionValue)
    }
    const branches = new Map(
      (versionCatalog.data?.branches ?? [])
        .filter((branch) => branch.description)
        .map((branch) => [branch.name, branch.description as string])
    )
    const compatible = versionCatalog.data?.compatibleVersions ?? {}
    return Array.from(values).map((value) => {
      const parts = [value]
      if (compatible[value]) {
        parts.push(
          t("create.versionHintCompatible", { version: compatible[value] })
        )
      }
      if (value === versionCatalog.data?.latest) {
        parts.push(t("create.versionHintLatest"))
      } else if (branches.has(value)) {
        parts.push(branches.get(value) as string)
      }
      return { value, label: parts.join(" · ") }
    })
  }, [gameSlug, t, versionCatalog.data, versionValue, versionVariable])

  const templateKey =
    `${selectedTemplate?.slug ?? ""} ${selectedTemplate?.name ?? ""}`.toLowerCase()
  const isCustomTemplate = /custom|modpack|empty|自定义|整合包/.test(templateKey)
  const supportsLoader =
    /neoforge|forge|fabric|quilt/.test(templateKey) ||
    Boolean(versionCatalog.data?.supportsLoaderVersions)

  const versionAdopted = useRef<unknown>(null)
  useEffect(() => {
    const data = versionCatalog.data
    if (!versionVariable || !data || versionAdopted.current === data) {
      return
    }
    versionAdopted.current = data
    if (!data.latest || data.source === "fallback" || isCustomTemplate) {
      return
    }
    const current = String(
      variables[versionVariable.key] ?? versionVariable.defaultValue ?? ""
    )
    const versions = data.versions ?? []
    const invalid =
      versions.length > 0 && current !== "" && !versions.includes(current)
    if (
      (current === String(versionVariable.defaultValue ?? "") || invalid) &&
      current !== data.latest
    ) {
      setVariables((previous) => {
        const next = {
          ...previous,
          [versionVariable.key]: data.latest ?? "",
        }
        if (loaderVariable) {
          next[loaderVariable.key] = ""
        } else if ("LOADER_VERSION" in next) {
          next.LOADER_VERSION = ""
        }
        return next
      })
    }
  }, [
    isCustomTemplate,
    loaderVariable,
    variables,
    versionCatalog.data,
    versionVariable,
  ])

  const showLoaderPicker = Boolean(
    versionVariable &&
    versionValue &&
    loaderVariable &&
    (supportsLoader || isCustomTemplate)
  )
  const loaderCatalog = useQuery({
    queryKey: [
      "game-versions-loader",
      gameSlug,
      selectedTemplate?.slug,
      serverTypeValue,
      versionValue,
    ],
    queryFn: () =>
      serversApi.gameVersions({
        game: gameSlug,
        distribution: serverTypeValue || selectedTemplate?.slug,
        mcVersion: versionValue,
      }),
    enabled: Boolean(showLoaderPicker && gameSlug && selectedTemplate),
    staleTime: 5 * 60_000,
    retry: false,
  })
  const loaderOptions = useMemo(() => {
    if (!showLoaderPicker) {
      return []
    }
    const values = new Set<string>(loaderCatalog.data?.versions ?? [])
    if (loaderValue) {
      values.add(loaderValue)
    }
    return [
      { value: "auto", label: t("create.loaderVersionAuto") },
      ...Array.from(values).map((value) => ({
        value,
        label:
          value === loaderCatalog.data?.latest
            ? `${value} · ${t("create.versionHintLatest")}`
            : value,
      })),
    ]
  }, [loaderCatalog.data, loaderValue, showLoaderPicker, t])

  const loaderAdopted = useRef<unknown>(null)
  useEffect(() => {
    const data = loaderCatalog.data
    if (
      !showLoaderPicker ||
      !loaderVariable ||
      !data ||
      loaderAdopted.current === data
    ) {
      return
    }
    loaderAdopted.current = data
    if (!data.latest) {
      return
    }
    const current = String(
      variables[loaderVariable.key] ?? loaderVariable.defaultValue ?? ""
    )
    const versions = data.versions ?? []
    const invalid =
      versions.length > 0 && current !== "" && !versions.includes(current)
    if (!current || invalid) {
      setVariables((previous) => ({
        ...previous,
        [loaderVariable.key]: data.latest ?? "",
      }))
    }
  }, [loaderCatalog.data, loaderVariable, showLoaderPicker, variables])

  useEffect(() => {
    if (!catalog.data) {
      return
    }

    if (!gameSlug && catalog.data.defaultGameSlug) {
      setGameSlug(catalog.data.defaultGameSlug)
    }
    if (!planSlug && catalog.data.recommendedPlanSlug) {
      setPlanSlug(catalog.data.recommendedPlanSlug)
    }
  }, [catalog.data, gameSlug, planSlug])

  useEffect(() => {
    if (!catalog.data) {
      return
    }

    const current = catalog.data.templates.find(
      (template) => template.id === templateId
    )
    if (current && (!gameSlug || current.gameTypeSlug === gameSlug)) {
      return
    }

    const next =
      catalog.data.templates.find(
        (template) =>
          template.id === selectedGame?.primaryTemplateId ||
          template.slug === selectedGame?.primaryTemplateSlug
      ) ??
      catalog.data.templates.find(
        (template) => template.gameTypeSlug === gameSlug
      )

    setTemplateId(next?.id ?? "")
  }, [catalog.data, gameSlug, templateId, selectedGame])

  const create = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        templateId,
        planId: selectedPlan?.id,
        memoryMb: selectedPlan?.memoryMb,
        diskMb: selectedPlan?.diskMb,
        cpuPercent: selectedPlan?.cpuPercent,
        billingCycle,
        variables,
      }
      const preflight = await serversApi.preflight(payload)
      if (preflight.errors) {
        for (const value of Object.values(preflight.errors)) {
          throw new Error(Array.isArray(value) ? value[0] : value)
        }
      }
      if (preflight.ok === false && preflight.message) {
        throw new Error(preflight.message)
      }
      return serversApi.create(payload)
    },
    onSuccess: async (result) => {
      const uuid = result.server?.uuid ?? result.uuid
      if (uuid) {
        await navigate({
          to: "/servers/$uuid/console",
          params: { uuid },
        })
        return
      }

      const orderId = result.orderId ?? result.id
      if (orderId) {
        await navigate({
          to: "/checkout/$orderId",
          params: { orderId },
        })
        return
      }

      await navigate({ to: "/servers" })
    },
    onError: (cause) => {
      setError(cause instanceof Error ? cause.message : t("error.generic"))
    },
  })

  function applyDraftPatch(patch?: Record<string, unknown>) {
    if (!patch) {
      return
    }
    if (typeof patch.gameSlug === "string") {
      setGameSlug(patch.gameSlug)
    }
    if (typeof patch.templateId === "string") {
      setTemplateId(patch.templateId)
    }
    if (patch.planId !== undefined) {
      const matched = plans.find(
        (plan) => String(plan.id) === String(patch.planId)
      )
      if (matched) {
        setPlanSlug(matched.slug)
      }
    }
    if (typeof patch.name === "string") {
      setName(patch.name)
    }
    if (patch.playerCount !== undefined) {
      const count = Number(patch.playerCount)
      if (Number.isFinite(count) && count > 0) {
        setPlayerCount(String(count))
      }
    }
    if (patch.variables && typeof patch.variables === "object") {
      const entries = Object.entries(
        patch.variables as Record<string, unknown>
      ).map(([key, value]) => [key, String(value ?? "")])
      setVariables((current) => ({
        ...current,
        ...Object.fromEntries(entries),
      }))
    }
  }

  const assistant = useMutation({
    mutationFn: async (message: string) => {
      const draft = {
        gameSlug,
        templateId,
        planId: selectedPlan?.id,
        name: name.trim() || undefined,
        memoryMb: selectedPlan?.memoryMb,
        diskMb: selectedPlan?.diskMb,
        cpuPercent: selectedPlan?.cpuPercent,
        playerCount: Number(playerCount) || undefined,
        variables,
      }
      let result = await serversApi.createAssistantChat({
        message,
        draft,
        history: aiMessages.map((item) => ({
          role: item.role,
          text: item.text,
        })),
        locale: document.documentElement.lang || "zh-CN",
      })
      if (result.async && result.taskId) {
        const taskId = result.taskId
        const deadline = Date.now() + 120_000
        while (Date.now() < deadline) {
          await new Promise((resolve) => setTimeout(resolve, 2500))
          const task = await serversApi.createAssistantTask(taskId)
          if (
            task.message ||
            task.draftPatch ||
            task.questions?.length ||
            task.routeToCheckout
          ) {
            result = { ...task, async: false }
            break
          }
        }
        if (result.async) {
          throw new Error(t("create.aiTimeout"))
        }
      }
      return result
    },
    onMutate: (message) => {
      setAiMessages((current) => [...current, { role: "user", text: message }])
      setAiInput("")
    },
    onSuccess: async (result) => {
      applyDraftPatch(result.draftPatch)
      const questions = (result.questions ?? [])
        .map((question) =>
          typeof question === "string" ? question : question.text
        )
        .filter(Boolean)
        .join("\n")
      const text = [result.message, questions].filter(Boolean).join("\n")
      if (text) {
        setAiMessages((current) => [...current, { role: "assistant", text }])
      }
      if (result.routeToCheckout?.orderId) {
        const orderId = result.routeToCheckout.orderId
        await navigate({
          to: "/checkout/$orderId",
          params: { orderId },
        })
      }
    },
    onError: (cause) => {
      setAiMessages((current) => [
        ...current,
        {
          role: "system",
          text: cause instanceof Error ? cause.message : t("error.generic"),
        },
      ])
    },
  })

  if (catalog.isLoading) {
    return <LoadingState />
  }

  if (catalog.isError) {
    return <ErrorState onRetry={() => void catalog.refetch()} />
  }

  const step1Valid = Boolean(gameSlug && templateId)
  const step2Valid = Boolean(planSlug) && Boolean(name.trim())
  const canSubmit = step1Valid && step2Valid

  function cycleLabel(cycle: string) {
    return t(`common.billingCycle.${cycle}` as MessageKey)
  }

  function ensureDefaultName() {
    if (!name.trim() && gameSlug) {
      setName(t("create.defaultServerName"))
    }
  }

  function goStep(next: Step) {
    setStep(next)
    setMaxStep((current) => (next > current ? next : current))
    if (next === 2) {
      ensureDefaultName()
    }
  }

  function goNext() {
    if (step === 1 && !step1Valid) {
      return
    }
    if (step === 2 && !step2Valid) {
      return
    }
    goStep(Math.min(step + 1, 2) as Step)
  }

  const steps: { value: Step; label: string }[] = [
    { value: 1, label: t("create.stepGame") },
    { value: 2, label: t("create.stepLaunch") },
  ]

  function resolveTemplateMeta(template: {
    slug: string
    name: string
  }): TemplateMeta | undefined {
    const key = `${template.slug} ${template.name}`.toLowerCase()
    if (gameSlug === "terraria" && /vanilla|官方/.test(key)) {
      return {
        copy: "create.serverTypeVanilla",
        long: "create.templateLongTerrariaVanilla",
        badges: ["create.badgeVanilla"],
      }
    }
    return TEMPLATE_META.find((item) => item.test.test(key))?.meta
  }

  function renderPlanCard(plan: CatalogPlan) {
    const active = plan.slug === planSlug
    const pricing = resolvePlanPricing(plan)
    return (
      <button
        key={plan.id}
        type="button"
        onClick={() => setPlanSlug(plan.slug)}
        className={cn(
          "flex flex-col gap-2 rounded-xl border p-4 text-left transition-colors",
          active
            ? "border-primary bg-primary/5"
            : "hover:border-primary/40"
        )}
      >
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium">{plan.name}</span>
          <span className="flex shrink-0 items-center gap-1">
            {plan.isRecommended && (
              <Badge variant="secondary">{t("create.recommended")}</Badge>
            )}
            {active && (
              <Badge>
                <CheckIcon className="size-3" />
                {t("create.selected")}
              </Badge>
            )}
          </span>
        </span>
        <span className="text-xs text-muted-foreground">
          {formatMemory(plan.memoryMb)} · {formatMemory(plan.diskMb)} ·{" "}
          {formatCpu(plan.cpuPercent)}
          {plan.bandwidthMbps ? ` · ${plan.bandwidthMbps} Mbps` : ""}
        </span>
        <span className="min-h-4 text-xs text-muted-foreground">
          {plan.recommendedPlayers
            ? t("create.fitPlayers", { players: plan.recommendedPlayers })
            : plan.description || ""}
        </span>
        <span className="mt-1 flex items-baseline justify-between gap-2 border-t pt-3">
          <span className="font-heading text-lg font-semibold">
            {pricing?.discounted && (
              <span className="mr-1 text-xs font-normal text-muted-foreground line-through">
                {formatMoney(pricing.listMonthly)}
              </span>
            )}
            {formatMoney(pricing?.monthly ?? plan.priceMonthly)}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              {t("common.perMonth")}
            </span>
          </span>
          {(pricing?.promotionLabel || plan.badge) && (
            <span
              className={cn(
                "text-xs",
                pricing?.promotionLabel
                  ? "text-destructive"
                  : "text-muted-foreground"
              )}
            >
              {pricing?.promotionLabel || plan.badge}
            </span>
          )}
        </span>
      </button>
    )
  }

  const orderSummary = (
    <Card className="h-fit lg:sticky lg:top-4">
      <CardHeader>
        <CardTitle className="text-base">{t("create.orderSummary")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <SummaryRow
          label={t("create.summaryGame")}
          value={selectedGame?.name ?? "—"}
        />
        <SummaryRow
          label={t("create.summaryTemplate")}
          value={selectedTemplate?.name ?? "—"}
        />
        <SummaryRow
          label={t("create.summaryName")}
          value={name.trim() || "—"}
        />
        <SummaryRow
          label={t("create.plan")}
          value={selectedPlan?.name ?? "—"}
        />
        {selectedPlan && (
          <p className="text-xs text-muted-foreground">
            {formatMemory(selectedPlan.memoryMb)} ·{" "}
            {formatMemory(selectedPlan.diskMb)} ·{" "}
            {formatCpu(selectedPlan.cpuPercent)}
            {selectedPlan.bandwidthMbps
              ? ` · ${selectedPlan.bandwidthMbps} Mbps`
              : ""}
          </p>
        )}
        <Separator />
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-muted-foreground">
            {selectedPlan
              ? cycleLabel(selectedCycle?.cycle ?? "monthly")
              : t("create.monthly")}
          </span>
          <span className="font-heading text-2xl font-semibold">
            {selectedPlan
              ? formatMoney(selectedCycle?.price ?? selectedPlan.priceMonthly)
              : "—"}
            {(selectedCycle?.months ?? 1) === 1 && (
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                {t("common.perMonth")}
              </span>
            )}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {selectedCycle && selectedCycle.months > 1
            ? t("create.cycleEquivalent", {
                price: formatMoney(selectedCycle.monthlyEquivalent),
              })
            : t("create.cycleMonthlyHint")}
        </p>
        {mode === "ai" && (
          <Button
            variant="outline"
            size="sm"
            className="mt-1"
            onClick={() => setMode("manual")}
          >
            {t("create.aiEditManual")}
          </Button>
        )}
      </CardContent>
    </Card>
  )

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {t("create.heroTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("create.heroSubtitle")}
        </p>
      </div>

      {mode === "manual" ? (
        <button
          type="button"
          onClick={() => setMode("ai")}
          className="group flex w-full flex-wrap items-center gap-3 rounded-lg border bg-muted/40 px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-muted/60"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <SparklesIcon className="size-4" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm font-medium">
              {t("create.modeAiTitle")}
            </span>
            <span className="text-xs text-muted-foreground">
              {t("create.modeAiHint")}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
            {t("create.modeAiAction")}
            <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className="self-start text-muted-foreground"
          onClick={() => setMode("manual")}
        >
          <ArrowLeftIcon />
          {t("create.modeBackManual")}
        </Button>
      )}

      {mode === "manual" ? (
        <Card className="min-w-0">
            <CardHeader className="border-b">
              <ol className="flex items-center gap-3">
                {steps.map((item, index) => {
                  const done = item.value < step
                  const active = item.value === step
                  const reachable = item.value <= maxStep
                  return (
                    <li
                      key={item.value}
                      className="flex min-w-0 flex-1 items-center gap-3"
                    >
                      <button
                        type="button"
                        disabled={!reachable}
                        onClick={() => reachable && goStep(item.value)}
                        className={cn(
                          "flex min-w-0 items-center gap-2 text-sm transition-colors",
                          reachable ? "cursor-pointer" : "cursor-default",
                          active
                            ? "font-medium text-foreground"
                            : "text-muted-foreground"
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                            active || done
                              ? "border-primary bg-primary text-primary-foreground"
                              : "bg-background"
                          )}
                        >
                          {done ? <CheckIcon className="size-3.5" /> : index + 1}
                        </span>
                        <span className="hidden truncate sm:inline">
                          {item.label}
                        </span>
                      </button>
                      {index < steps.length - 1 && (
                        <span className="h-px flex-1 bg-border" />
                      )}
                    </li>
                  )
                })}
              </ol>
            </CardHeader>
            <CardContent className="pt-5">
              {step === 1 && (
                <div className="flex flex-col gap-6">
                  <div className="flex flex-col gap-3">
                    <p className="text-sm font-medium">
                      {t("create.stepGame")}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {games.map((game) => {
                        const active = game.slug === gameSlug
                        return (
                          <button
                            key={game.id}
                            type="button"
                            onClick={() => setGameSlug(game.slug)}
                            className={cn(
                              "flex flex-col overflow-hidden rounded-xl border text-left transition-colors",
                              active
                                ? "border-primary bg-primary/5"
                                : "hover:border-primary/40"
                            )}
                          >
                            {game.iconUrl ? (
                              <span
                                className="block aspect-[460/215] w-full bg-cover bg-center"
                                style={{
                                  backgroundImage: `url(${assetUrl(game.iconUrl)})`,
                                }}
                              />
                            ) : (
                              <span className="flex aspect-[460/215] w-full items-center justify-center bg-muted text-muted-foreground">
                                <Gamepad2Icon className="size-8" />
                              </span>
                            )}
                            <span className="flex flex-1 flex-col gap-1.5 p-3">
                              <span className="flex items-center justify-between gap-2">
                                <span className="truncate font-medium">
                                  {game.name}
                                </span>
                                {active && (
                                  <Badge className="shrink-0">
                                    <CheckIcon className="size-3" />
                                    {t("create.selected")}
                                  </Badge>
                                )}
                              </span>
                              <span className="line-clamp-2 text-xs text-muted-foreground">
                                {game.description || t("create.noDescription")}
                              </span>
                              {game.recommendedPlayers && (
                                <span className="text-xs text-muted-foreground">
                                  {t("create.fitPlayers", {
                                    players: game.recommendedPlayers,
                                  })}
                                </span>
                              )}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {gameSlug && (
                    <div className="flex flex-col gap-3">
                      <p className="text-sm font-medium">
                        {t("create.template")}
                      </p>
                      {templates.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          {t("create.noTemplates")}
                        </p>
                      ) : (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                          {templates.map((template) => {
                            const active = template.id === templateId
                            const recommended =
                              template.id === selectedGame?.primaryTemplateId ||
                              template.slug ===
                                selectedGame?.primaryTemplateSlug
                            const meta = resolveTemplateMeta(template)
                            return (
                              <button
                                key={template.id}
                                type="button"
                                onClick={() => setTemplateId(template.id)}
                                className={cn(
                                  "flex flex-col gap-2.5 rounded-xl border p-3.5 text-left transition-colors",
                                  active
                                    ? "border-primary bg-primary/5"
                                    : "hover:border-primary/40"
                                )}
                              >
                                <span className="flex flex-wrap items-start justify-between gap-2">
                                  <span className="font-medium">
                                    {template.name}
                                  </span>
                                  <span className="flex shrink-0 items-center gap-1">
                                    {recommended && (
                                      <Badge variant="secondary">
                                        {t("create.recommended")}
                                      </Badge>
                                    )}
                                    {active && (
                                      <Badge>
                                        <CheckIcon className="size-3" />
                                        {t("create.selected")}
                                      </Badge>
                                    )}
                                  </span>
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  {meta
                                    ? t(meta.copy)
                                    : template.description ||
                                      t("create.noDescription")}
                                </span>
                                {meta && (
                                  <>
                                    <span className="flex flex-wrap gap-1.5">
                                      {meta.badges.map((badge) => (
                                        <Badge
                                          key={badge}
                                          variant="outline"
                                          className="font-normal text-muted-foreground"
                                        >
                                          {t(badge)}
                                        </Badge>
                                      ))}
                                    </span>
                                    <span className="line-clamp-3 text-xs leading-relaxed text-muted-foreground/90">
                                      {t(meta.long)}
                                    </span>
                                  </>
                                )}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {serverTypeVariable && (
                    <div className="flex max-w-md flex-col gap-1.5">
                      <p className="text-sm font-medium">
                        {t("create.varServerType")}
                      </p>
                      {serverTypeVariable.options?.length ? (
                        <Select
                          items={Object.fromEntries(
                            serverTypeVariable.options.map((option) => [
                              String(option.value ?? ""),
                              option.label ?? String(option.value ?? ""),
                            ])
                          )}
                          value={serverTypeValue}
                          onValueChange={(value) =>
                            setVariables((current) => ({
                              ...current,
                              [serverTypeVariable.key]: value ?? "",
                            }))
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue
                              placeholder={t("create.selectPlaceholder")}
                            />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {serverTypeVariable.options.map((option) => (
                                <SelectItem
                                  key={String(option.value ?? "")}
                                  value={String(option.value ?? "")}
                                >
                                  {option.label ?? String(option.value ?? "")}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          value={serverTypeValue}
                          onChange={(event) =>
                            setVariables((current) => ({
                              ...current,
                              [serverTypeVariable.key]: event.target.value,
                            }))
                          }
                        />
                      )}
                    </div>
                  )}

                  {versionVariable && (
                    <div className="flex max-w-md flex-col gap-1.5">
                      <p className="text-sm font-medium">
                        {t("create.gameVersion")}
                      </p>
                      <Select
                        items={Object.fromEntries(
                          versionOptions.map((option) => [
                            option.value,
                            option.label,
                          ])
                        )}
                        value={versionValue}
                        onValueChange={(value) =>
                          setVariables((current) => ({
                            ...current,
                            [versionVariable.key]: value ?? "",
                          }))
                        }
                        disabled={versionCatalog.isLoading}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue
                            placeholder={
                              versionCatalog.isLoading
                                ? t("common.loading")
                                : t("create.selectPlaceholder")
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {versionOptions.map((option) => (
                              <SelectItem
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {showLoaderPicker && (
                    <div className="flex max-w-md flex-col gap-1.5">
                      <p className="text-sm font-medium">
                        {t("create.loaderVersion")}
                      </p>
                      <Select
                        items={Object.fromEntries(
                          loaderOptions.map((option) => [
                            option.value,
                            option.label,
                          ])
                        )}
                        value={loaderValue || "auto"}
                        onValueChange={(value) => {
                          if (!loaderVariable) {
                            return
                          }
                          setVariables((current) => ({
                            ...current,
                            [loaderVariable.key]:
                              value === "auto" ? "" : (value ?? ""),
                          }))
                        }}
                        disabled={!loaderVariable || loaderCatalog.isLoading}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue
                            placeholder={
                              loaderCatalog.isLoading
                                ? t("common.loading")
                                : t("create.loaderVersionAuto")
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {loaderOptions.map((option) => (
                              <SelectItem
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        {t("create.loaderVersionHint")}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {step === 2 && (
                <div className="flex flex-col gap-6">
                  <div className="flex max-w-md flex-col gap-1.5">
                    <label
                      className="text-sm font-medium"
                      htmlFor="server-name"
                    >
                      {t("create.name")}
                    </label>
                    <Input
                      id="server-name"
                      maxLength={32}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder={t("create.namePlaceholder")}
                    />
                  </div>

                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">{t("create.plan")}</p>
                      {tiers.length > 1 && (
                        <ToggleGroup
                          aria-label={t("create.planTierFilterAria")}
                          value={[planTier || "all"]}
                          onValueChange={(value) =>
                            setPlanTier(
                              value[0] === "all" ? "" : (value[0] ?? "")
                            )
                          }
                          variant="outline"
                          size="sm"
                          spacing={1}
                          className="flex-wrap"
                        >
                          <ToggleGroupItem value="all">
                            {t("create.planTierAll")}
                          </ToggleGroupItem>
                          {tiers.map((tier) => (
                            <ToggleGroupItem
                              key={tier.slug}
                              value={tier.slug}
                            >
                              {tier.name}
                            </ToggleGroupItem>
                          ))}
                        </ToggleGroup>
                      )}
                    </div>

                    {planGroups.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {t("create.noPlans")}
                      </p>
                    ) : (
                      <div className="flex flex-col gap-5">
                        {planGroups.map((group) => (
                          <div
                            key={group.slug || "other"}
                            className="flex flex-col gap-3"
                          >
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="text-sm font-medium">
                                {group.name}
                              </span>
                              {group.pitch && (
                                <span className="text-xs text-muted-foreground">
                                  {group.pitch}
                                </span>
                              )}
                            </div>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
                              {group.plans.map(renderPlanCard)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {cycleOptions.length > 1 && (
                    <div className="flex flex-col gap-3">
                      <p className="text-sm font-medium">
                        {t("create.billingCycle")}
                      </p>
                      <div className="grid gap-3 sm:grid-cols-3">
                        {cycleOptions.map((option) => {
                          const active =
                            option.cycle ===
                            (selectedCycle?.cycle ?? "monthly")
                          return (
                            <button
                              key={option.cycle}
                              type="button"
                              onClick={() => setBillingCycle(option.cycle)}
                              className={cn(
                                "flex flex-col gap-1 rounded-xl border p-4 text-left transition-colors",
                                active
                                  ? "border-primary bg-primary/5"
                                  : "hover:border-primary/40"
                              )}
                            >
                              <span className="flex flex-wrap items-center justify-between gap-2">
                                <strong className="text-sm font-medium">
                                  {cycleLabel(option.cycle)}
                                </strong>
                                {option.discountPercent > 0 && (
                                  <Badge variant="secondary">
                                    {t("create.cycleSave", {
                                      percent: option.discountPercent,
                                    })}
                                  </Badge>
                                )}
                              </span>
                              <span className="font-heading text-lg font-semibold">
                                {formatMoney(option.price)}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {option.months > 1
                                  ? t("create.cycleEquivalent", {
                                      price: formatMoney(
                                        option.monthlyEquivalent
                                      ),
                                    })
                                  : t("create.cycleMonthlyHint")}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl border p-4">
                    <p className="mb-3 text-sm font-medium">
                      {t("create.orderSummary")}
                    </p>
                    <div className="flex flex-col gap-2 text-sm">
                      <SummaryRow
                        label={t("create.summaryGame")}
                        value={selectedGame?.name ?? "—"}
                      />
                      <SummaryRow
                        label={t("create.summaryTemplate")}
                        value={selectedTemplate?.name ?? "—"}
                      />
                      <SummaryRow
                        label={t("create.summaryName")}
                        value={name.trim() || "—"}
                      />
                      <SummaryRow
                        label={t("create.plan")}
                        value={selectedPlan?.name ?? "—"}
                      />
                      {selectedPlan && (
                        <p className="text-xs text-muted-foreground">
                          {formatMemory(selectedPlan.memoryMb)} ·{" "}
                          {formatMemory(selectedPlan.diskMb)} ·{" "}
                          {formatCpu(selectedPlan.cpuPercent)}
                          {selectedPlan.bandwidthMbps
                            ? ` · ${selectedPlan.bandwidthMbps} Mbps`
                            : ""}
                        </p>
                      )}
                    </div>
                    <Separator className="my-3" />
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm text-muted-foreground">
                        {selectedPlan
                          ? cycleLabel(selectedCycle?.cycle ?? "monthly")
                          : t("create.monthly")}
                      </span>
                      <span className="font-heading text-2xl font-semibold">
                        {selectedPlan
                          ? formatMoney(
                              selectedCycle?.price ?? selectedPlan.priceMonthly
                            )
                          : "—"}
                        {(selectedCycle?.months ?? 1) === 1 && (
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            {t("common.perMonth")}
                          </span>
                        )}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {selectedCycle && selectedCycle.months > 1
                        ? t("create.cycleEquivalent", {
                            price: formatMoney(selectedCycle.monthlyEquivalent),
                          })
                        : t("create.cycleMonthlyHint")}
                    </p>
                  </div>
                </div>
              )}

              {error && (
                <Alert variant="destructive" className="mt-4">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="mt-6 flex items-center justify-between gap-3 border-t pt-4">
                {step > 1 ? (
                  <Button
                    variant="ghost"
                    onClick={() => setStep((step - 1) as Step)}
                  >
                    <ArrowLeftIcon />
                    {t("create.back")}
                  </Button>
                ) : (
                  <span />
                )}
                {step < 2 ? (
                  <Button
                    disabled={step === 1 ? !step1Valid : !step2Valid}
                    onClick={goNext}
                  >
                    {t("create.next")}
                    <ArrowRightIcon />
                  </Button>
                ) : (
                  <Button
                    disabled={!canSubmit || create.isPending}
                    onClick={() => {
                      setError("")
                      create.mutate()
                    }}
                  >
                    {create.isPending && <Spinner data-icon="inline-start" />}
                    {create.isPending
                      ? t("create.submitting")
                      : t("create.submit")}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card className="flex min-h-[480px] min-w-0 flex-col">
            <div className="flex items-start justify-between gap-3 border-b p-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <BotIcon className="size-4" />
                </span>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-medium">
                    {t("create.aiTitle")}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("create.aiSubtitle")}
                  </span>
                </div>
              </div>
              {assistant.isPending && (
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                  <Spinner />
                  {t("create.aiThinking")}
                </span>
              )}
            </div>

            <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
              {aiMessages.length === 0 ? (
                <div className="m-auto flex max-w-xs flex-col items-center gap-3 text-center">
                  <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <BotIcon className="size-5" />
                  </span>
                  <p className="text-sm text-muted-foreground">
                    {t("create.aiEmpty")}
                  </p>
                </div>
              ) : (
                aiMessages.map((item, index) =>
                  item.role === "user" ? (
                    <div
                      key={index}
                      className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2.5 text-sm text-primary-foreground"
                    >
                      {item.text}
                    </div>
                  ) : item.role === "assistant" ? (
                    <div
                      key={index}
                      className="flex max-w-[90%] items-start gap-2"
                    >
                      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border text-primary">
                        <BotIcon className="size-3.5" />
                      </span>
                      <div className="rounded-2xl rounded-bl-sm border bg-muted/40 px-3.5 py-2.5 text-sm whitespace-pre-wrap">
                        {item.text}
                      </div>
                    </div>
                  ) : (
                    <p key={index} className="text-xs text-destructive">
                      {item.text}
                    </p>
                  )
                )
              )}
            </div>

            <div className="border-t p-3">
              <div className="flex items-end gap-2">
                <label className="flex w-24 shrink-0 flex-col gap-1">
                  <span className="text-xs text-muted-foreground">
                    {t("create.aiPlayerCount")}
                  </span>
                  <Input
                    type="number"
                    min={1}
                    max={500}
                    value={playerCount}
                    placeholder="10"
                    onChange={(event) => setPlayerCount(event.target.value)}
                  />
                </label>
                <Input
                  className="min-w-0 flex-1"
                  value={aiInput}
                  placeholder={t("create.aiPlaceholder")}
                  onChange={(event) => setAiInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && aiInput.trim()) {
                      assistant.mutate(aiInput.trim())
                    }
                  }}
                />
                <Button
                  size="icon"
                  disabled={!aiInput.trim() || assistant.isPending}
                  aria-label={t("create.aiSend")}
                  onClick={() => assistant.mutate(aiInput.trim())}
                >
                  {assistant.isPending ? <Spinner /> : <SendIcon />}
                </Button>
              </div>
            </div>
          </Card>

          {orderSummary}
        </div>
      )}
    </div>
  )
}
