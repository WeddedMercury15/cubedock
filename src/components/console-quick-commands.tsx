import { useEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import {
  BanIcon,
  ChevronRightIcon,
  ClockIcon,
  CloudSunIcon,
  CommandIcon,
  EraserIcon,
  FlaskConicalIcon,
  Gamepad2Icon,
  GaugeIcon,
  ListIcon,
  ListTreeIcon,
  MapPinIcon,
  MegaphoneIcon,
  HistoryIcon,
  PackageIcon,
  PowerIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SaveIcon,
  ScrollTextIcon,
  ShieldIcon,
  SkullIcon,
  SparklesIcon,
  SproutIcon,
  UserCheckIcon,
  UserCogIcon,
  UserMinusIcon,
  UserPlusIcon,
  UserXIcon,
  type LucideIcon,
} from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { cn } from "cn"

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { useI18n, type MessageKey } from "@/i18n"
import {
  filterQuickCommandGroups,
  getQuickCommandGroups,
  isInstantQuickCommand,
  type QuickCommandAction,
  type QuickCommandParamValues,
  type QuickCommandSelect,
} from "@/lib/console/quick-commands"

const QUICK_COMMAND_ICONS: Record<string, LucideIcon> = {
  broadcast: MegaphoneIcon,
  announce: MegaphoneIcon,
  list: ListIcon,
  kick: UserXIcon,
  ban: BanIcon,
  unban: UserCheckIcon,
  op: UserCogIcon,
  deop: UserMinusIcon,
  whitelist: ShieldIcon,
  whitelistAdd: UserPlusIcon,
  whitelistRemove: UserMinusIcon,
  save: SaveIcon,
  time: ClockIcon,
  weather: CloudSunIcon,
  difficulty: GaugeIcon,
  gamemode: Gamepad2Icon,
  shutdown: PowerIcon,
  regenerate: RefreshCwIcon,
  rollback: RotateCcwIcon,
  give: PackageIcon,
  spawn: PackageIcon,
  clear: EraserIcon,
  xp: SparklesIcon,
  tp: MapPinIcon,
  effect: FlaskConicalIcon,
  gamerule: ScrollTextIcon,
  seed: SproutIcon,
  reload: RefreshCwIcon,
  kill: SkullIcon,
  god: ShieldIcon,
}

type ConfirmRequest = {
  action: QuickCommandAction
  command: string
}

export function ConsoleQuickCommands({
  gameSlug,
  canSend,
  triggerColor,
  history,
  historyLabel,
  historyEmptyLabel,
  useCommandLabel,
  onExecute,
  onFill,
}: {
  gameSlug?: string | null
  canSend: boolean
  triggerColor?: string
  history: string[]
  historyLabel: string
  historyEmptyLabel: string
  useCommandLabel: string
  onExecute: (command: string) => boolean
  onFill: (command: string) => void
}) {
  const { t, te } = useI18n()
  const groups = useMemo(() => getQuickCommandGroups(gameSlug), [gameSlug])
  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [action, setAction] = useState<QuickCommandAction | null>(null)
  const [actionOpen, setActionOpen] = useState(false)
  const [values, setValues] = useState<QuickCommandParamValues>({})
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [entryOpen, setEntryOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const commandInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!menuOpen) {
      return
    }
    const id = window.setTimeout(() => {
      commandInputRef.current?.focus()
    }, 0)
    return () => window.clearTimeout(id)
  }, [menuOpen])

  const tr = (key: string, fallback = "") => {
    if (!te(key)) {
      return fallback || key
    }
    return t(key as MessageKey)
  }

  const actionLabel = (item: QuickCommandAction) =>
    te(item.labelKey) ? t(item.labelKey as MessageKey) : item.id

  const groupLabel = (group: string) => {
    const key = `server.console.quickCommands.groups.${group}`
    return te(key) ? t(key as MessageKey) : group
  }

  const paramLabel = (param: string) =>
    tr(`server.console.quickCommands.params.${param}`, param)

  const paramPlaceholder = (param: string) =>
    tr(`server.console.quickCommands.paramPlaceholders.${param}`, "")

  const selectLabel = (select: QuickCommandSelect) =>
    te(select.labelKey) ? t(select.labelKey as MessageKey) : select.key

  const optionLabel = (option: QuickCommandSelect["options"][number]) =>
    te(option.labelKey) ? t(option.labelKey as MessageKey) : option.value

  const isOptional = (item: QuickCommandAction, param: string) =>
    (item.optionalParams ?? []).includes(param)

  const isComplete = (
    item: QuickCommandAction,
    currentValues: QuickCommandParamValues
  ) => {
    for (const param of item.params ?? []) {
      if (
        !isOptional(item, param) &&
        !String(currentValues[param] ?? "").trim()
      ) {
        return false
      }
    }
    for (const select of item.selects ?? []) {
      if (!String(currentValues[select.key] ?? "").trim()) {
        return false
      }
    }
    return true
  }

  const buildCommand = (
    item: QuickCommandAction,
    currentValues: QuickCommandParamValues
  ) => {
    if (!isComplete(item, currentValues)) {
      return ""
    }
    try {
      return item.build({ ...currentValues }).trim()
    } catch {
      return ""
    }
  }

  const preview = action ? buildCommand(action, values) : ""

  if (groups.length === 0) {
    return null
  }

  function resetMenu() {
    setQuery("")
    setExpanded({})
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  function openMenu() {
    if (groups.length === 0) {
      toast.add({
        title: tr("server.console.quickCommands.empty"),
        type: "info",
      })
      return
    }
    resetMenu()
    setMenuOpen(true)
  }

  function handleMenuOpenChange(open: boolean) {
    setMenuOpen(open)
  }

  function resetAction() {
    setActionOpen(false)
  }

  function clearAction() {
    setAction(null)
    setValues({})
  }

  function openAction(next: QuickCommandAction) {
    const initial: QuickCommandParamValues = {}
    for (const select of next.selects ?? []) {
      const first = select.options[0]
      if (first) {
        initial[select.key] = first.value
      }
    }
    setAction(next)
    setValues(initial)
    setActionOpen(true)
  }

  function executeAction(command: string) {
    if (!canSend) {
      toast.add({
        title: tr("server.console.quickCommands.cannotSend"),
        type: "warning",
      })
      return
    }
    onExecute(command)
    resetAction()
    closeMenu()
  }

  function chooseAction(next: QuickCommandAction) {
    if (isInstantQuickCommand(next) && canSend) {
      const command = next.build({}).trim()
      if (!command) {
        return
      }
      closeMenu()
      onExecute(command)
      return
    }
    closeMenu()
    openAction(next)
  }

  function currentCommand() {
    if (!action || !isComplete(action, values)) {
      toast.add({
        title: tr("server.console.quickCommands.paramsIncomplete"),
        type: "warning",
      })
      return null
    }
    const command = buildCommand(action, values)
    return command || null
  }

  function handleFill() {
    const command = currentCommand()
    if (!action || !command) {
      return
    }
    onFill(command)
    resetAction()
  }

  function handleExecute() {
    const command = currentCommand()
    if (!action || !command) {
      return
    }
    if (!canSend) {
      toast.add({
        title: tr("server.console.quickCommands.cannotSend"),
        type: "warning",
      })
      return
    }
    if (action.risk === "confirm" || action.risk === "destructive") {
      setConfirm({ action, command })
      setConfirmOpen(true)
      return
    }
    executeAction(command)
  }

  function setValue(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  const filteredGroups = filterQuickCommandGroups(groups, query, actionLabel)

  function updateQuery(next: string) {
    setQuery(next)
    setExpanded({})
  }

  return (
    <>
      <Popover
        open={entryOpen}
        onOpenChange={(open) => {
          setEntryOpen(open)
          if (!open) {
            setHistoryOpen(false)
          }
        }}
      >
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              data-testid="console-quick-commands-open"
              aria-label={tr("server.console.quickCommands.title")}
              title={tr("server.console.quickCommands.title")}
              className="shrink-0 opacity-70 transition-opacity hover:text-current hover:opacity-100"
              style={triggerColor ? { color: triggerColor } : undefined}
            />
          }
        >
          <CommandIcon />
        </PopoverTrigger>
        <PopoverContent className="w-44 p-1" align="start">
          <Command>
            <CommandList>
              <CommandGroup>
                <CommandItem
                  onSelect={() => {
                    setEntryOpen(false)
                    openMenu()
                  }}
                >
                  <ListTreeIcon aria-hidden="true" />
                  {tr("server.console.quickCommands.title")}
                </CommandItem>
                <CommandItem
                  onSelect={() => {
                    setEntryOpen(false)
                    setHistoryOpen(true)
                  }}
                >
                  <HistoryIcon aria-hidden="true" />
                  {historyLabel}
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <Dialog
        open={menuOpen}
        onOpenChange={handleMenuOpenChange}
        onOpenChangeComplete={(open) => {
          if (!open) {
            resetMenu()
          }
        }}
      >
        <DialogContent
          className="w-[min(96vw,400px)] max-w-none"
          data-testid="console-quick-commands-menu"
        >
          <DialogHeader>
            <DialogTitle>{tr("server.console.quickCommands.title")}</DialogTitle>
          </DialogHeader>

          <Command shouldFilter={false}>
            <CommandInput
              ref={commandInputRef}
              value={query}
              onValueChange={updateQuery}
              placeholder={tr(
                "server.console.quickCommands.searchPlaceholder"
              )}
              data-testid="console-quick-search"
            />
            <CommandList>
              {filteredGroups.length === 0 && (
                <CommandEmpty>
                  {tr("server.console.quickCommands.searchEmpty")}
                </CommandEmpty>
              )}
              {filteredGroups.map((group) => {
                const open =
                  Boolean(expanded[group.group]) || Boolean(query.trim())
                return (
                  <div key={group.group}>
                    <Collapsible
                      open={open}
                      onOpenChange={(next) =>
                        setExpanded((current) => ({
                          ...current,
                          [group.group]: next,
                        }))
                      }
                    >
                      <CollapsibleTrigger
                        render={
                          <Button
                            variant="ghost"
                            className="w-full justify-start"
                          />
                        }
                      >
                        <ChevronRightIcon
                          className={cn(
                            "transition-transform",
                            open && "rotate-90"
                          )}
                        />
                        {groupLabel(group.group)}
                      </CollapsibleTrigger>
                      <AnimatePresence initial={false}>
                        {open && (
                          <motion.div
                            key="content"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{
                              duration: 0.18,
                              ease: [0.16, 1, 0.3, 1],
                            }}
                            className="overflow-hidden"
                          >
                            <CommandGroup>
                              {group.actions.map((item) => {
                                const Icon =
                                  QUICK_COMMAND_ICONS[item.icon] ?? ListIcon
                                return (
                                  <CommandItem
                                    key={item.id}
                                    value={`${item.id} ${actionLabel(item)}`}
                                    onSelect={() => chooseAction(item)}
                                    data-testid={`console-quick-action-${item.id}`}
                                  >
                                    <Icon aria-hidden="true" />
                                    {actionLabel(item)}
                                  </CommandItem>
                                )
                              })}
                            </CommandGroup>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </Collapsible>
                  </div>
                )
              })}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>

      <Dialog
        open={actionOpen}
        onOpenChange={(open) => {
          if (!open) {
            resetAction()
          }
        }}
        onOpenChangeComplete={(open) => {
          if (!open) {
            clearAction()
          }
        }}
      >
        <DialogContent
          className="w-[min(96vw,400px)] max-w-none"
          data-testid="console-quick-commands-dialog"
        >
          <DialogHeader>
            <DialogTitle>{action ? actionLabel(action) : ""}</DialogTitle>
          </DialogHeader>

          {action &&
            (action.params?.length || action.selects?.length) && (
              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  handleExecute()
                }}
                className="flex flex-col gap-3"
              >
                {(action.selects ?? []).map((select) => {
                  const items = select.options.map((option) => ({
                    label: optionLabel(option),
                    value: option.value,
                  }))
                  return (
                    <div key={select.key} className="flex flex-col gap-1.5">
                      <Label>{selectLabel(select)}</Label>
                      <Select
                        items={items}
                        value={values[select.key] ?? null}
                        onValueChange={(value) =>
                          setValue(select.key, value ?? "")
                        }
                      >
                        <SelectTrigger
                          className="w-full"
                          data-testid={`console-quick-select-${select.key}`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {select.options.map((option) => (
                            <SelectItem
                              key={option.value}
                              value={option.value}
                            >
                              {optionLabel(option)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )
                })}
                {(action.params ?? []).map((param) => (
                  <div key={param} className="flex flex-col gap-1.5">
                    <Label htmlFor={`console-quick-param-${param}`}>
                      {paramLabel(param)}
                    </Label>
                    {param === "message" ? (
                      <Textarea
                        id={`console-quick-param-${param}`}
                        rows={2}
                        value={values[param] ?? ""}
                        onChange={(event) =>
                          setValue(param, event.target.value)
                        }
                        placeholder={paramPlaceholder(param)}
                        data-testid={`console-quick-param-${param}`}
                      />
                    ) : (
                      <Input
                        id={`console-quick-param-${param}`}
                        value={values[param] ?? ""}
                        onChange={(event) =>
                          setValue(param, event.target.value)
                        }
                        placeholder={paramPlaceholder(param)}
                        data-testid={`console-quick-param-${param}`}
                      />
                    )}
                  </div>
                ))}
              </form>
            )}

          {preview && (
            <div
              className="rounded-lg border border-border bg-[#00000038] p-2.5 text-[0.8rem] break-all"
              data-testid="console-quick-preview"
            >
              <code className="font-mono">{preview}</code>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              data-testid="console-quick-cancel"
              onClick={() => setActionOpen(false)}
            >
              {tr("common.cancel")}
            </Button>
            <Button
              type="button"
              variant="outline"
              data-testid="console-quick-fill"
              onClick={handleFill}
            >
              {tr("server.console.quickCommands.fillOnly")}
            </Button>
            <Button
              type="button"
              data-testid="console-quick-execute"
              disabled={!canSend || !action || !isComplete(action, values)}
              onClick={handleExecute}
            >
              {tr("server.console.quickCommands.execute")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmOpen(false)
          }
        }}
        onOpenChangeComplete={(open) => {
          if (!open) {
            setConfirm(null)
          }
        }}
      >
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm ? actionLabel(confirm.action) : ""}
            </AlertDialogTitle>
            <AlertDialogDescription>
              <code className="block rounded-lg bg-black/[0.06] px-2.5 py-2 text-left font-mono text-[0.85em] break-all text-foreground">
                {confirm?.command}
              </code>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tr("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant={
                confirm?.action.risk === "destructive"
                  ? "destructive"
                  : "default"
              }
              onClick={() => {
                if (confirm) {
                  executeAction(confirm.command)
                }
              }}
            >
              {tr("common.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={historyOpen}
        onOpenChange={(open) => {
          setHistoryOpen(open)
        }}
      >
        <DialogContent
          className="w-[min(96vw,400px)] max-w-none"
          data-testid="console-quick-history-dialog"
        >
          <DialogHeader>
            <DialogTitle>{historyLabel}</DialogTitle>
          </DialogHeader>
          <Command shouldFilter={false}>
            <CommandList className="max-h-[60vh]">
              {history.length === 0 ? (
                <CommandEmpty>{historyEmptyLabel}</CommandEmpty>
              ) : (
                <CommandGroup>
                  {[...history].reverse().map((item, index) => (
                    <CommandItem
                      key={`${history.length - 1 - index}-${item}`}
                      value={`${history.length - 1 - index}-${item}`}
                      onSelect={() => {
                        onFill(item)
                        setHistoryOpen(false)
                      }}
                    >
                      <span className="truncate font-mono">{item}</span>
                      <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                        {useCommandLabel}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  )
}
