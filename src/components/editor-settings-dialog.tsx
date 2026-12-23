import { useEffect, useState, type ReactNode } from "react"
import {
  BadgeAlertIcon,
  BracketsIcon,
  DiffIcon,
  FolderIcon,
  HighlighterIcon,
  InfoIcon,
  KeyboardIcon,
  ListOrderedIcon,
  MonitorIcon,
  PanelRightIcon,
  ParenthesesIcon,
  PilcrowIcon,
  RotateCcwIcon,
  SaveIcon,
  SmartphoneIcon,
  TerminalIcon,
  WrapTextIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { useI18n } from "@/i18n"
import {
  CODEMIRROR_DEFAULTS,
  MONACO_DEFAULTS,
  useEditorSettings,
  type ActiveEditor,
  type CodeMirrorSettings,
  type KeymapScheme,
  type MonacoSettings,
} from "@/lib/editor-settings"

const sliderValue = (value: number | readonly number[]) =>
  Array.isArray(value) ? (value[0] ?? 14) : value

function SettingRow({
  icon,
  label,
  children,
  description,
}: {
  icon?: ReactNode
  label: string
  children: ReactNode
  description?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {icon && <span className="shrink-0 text-muted-foreground">{icon}</span>}
          <span className="shrink-0 text-sm font-medium">{label}</span>
        </div>
        <div className="flex min-w-0 shrink-0 items-center">{children}</div>
      </div>
      {description && (
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
      )}
    </div>
  )
}

const KEYMAP_COMPARE: {
  actionKey: string
  default: string[]
  vscode: string[]
  emacs: string[]
}[] = [
  { actionKey: "keymapActionFind", default: ["Ctrl-F"], vscode: ["Ctrl-F"], emacs: ["Ctrl-S"] },
  { actionKey: "keymapActionReplace", default: ["Ctrl-Shift-F"], vscode: ["Ctrl-H"], emacs: ["Alt-%"] },
  { actionKey: "keymapActionGotoLine", default: ["Ctrl-G"], vscode: ["Ctrl-G"], emacs: ["Alt-G"] },
  { actionKey: "keymapActionUndo", default: ["Ctrl-Z"], vscode: ["Ctrl-Z"], emacs: ["Ctrl-/"] },
  { actionKey: "keymapActionRedo", default: ["Ctrl-Y"], vscode: ["Ctrl-Shift-Z"], emacs: ["Ctrl-?"] },
  { actionKey: "keymapActionToggleComment", default: ["Ctrl-/"], vscode: ["Ctrl-/"], emacs: [] },
  { actionKey: "keymapActionSelectAll", default: ["Ctrl-A"], vscode: ["Ctrl-A"], emacs: ["Ctrl-A"] },
  { actionKey: "keymapActionIndent", default: ["Tab"], vscode: ["Tab"], emacs: [] },
  { actionKey: "keymapActionMoveLine", default: ["Alt-↑/↓"], vscode: ["Alt-↑/↓"], emacs: [] },
  { actionKey: "keymapActionFold", default: ["Ctrl-Shift-["], vscode: ["Ctrl-Shift-["], emacs: [] },
]

export function EditorSettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useI18n()
  const store = useEditorSettings()
  const [active, setActive] = useState<ActiveEditor>(store.activeEditor)
  const [cm, setCm] = useState<CodeMirrorSettings>({ ...store.codemirror })
  const [monaco, setMonaco] = useState<MonacoSettings>({ ...store.monaco })
  const [keepOpen, setKeepOpen] = useState(store.keepOpenAfterSave)
  const [compareOpen, setCompareOpen] = useState(false)

  useEffect(() => {
    if (open) {
      setActive(store.activeEditor)
      setCm({ ...store.codemirror })
      setMonaco({ ...store.monaco })
      setKeepOpen(store.keepOpenAfterSave)
      setCompareOpen(false)
    }
  }, [open]) // eslint-disable-next-line react-hooks/exhaustive-deps

  const tr = (key: string) => t(`server.files.editorSettings.${key}` as never)

  const keymapItems: Record<string, string> = {
    default: tr("keymapDefault"),
    vscode: tr("keymapVscode"),
    emacs: tr("keymapEmacs"),
  }

  const keymapDesc: Record<KeymapScheme, string> = {
    default: tr("keymapDescDefault"),
    vscode: tr("keymapDescVscode"),
    emacs: tr("keymapDescEmacs"),
  }

  const editorCards: {
    value: ActiveEditor
    label: string
    hint: string
    icon: ReactNode
  }[] = [
    {
      value: "codemirror",
      label: "CodeMirror",
      hint: tr("editorHintCodemirror"),
      icon: <SmartphoneIcon className="size-4 text-primary" />,
    },
    {
      value: "monaco",
      label: "Monaco",
      hint: tr("editorHintMonaco"),
      icon: <MonitorIcon className="size-4 text-blue-500" />,
    },
  ]

  const keymapSelect = (
    value: KeymapScheme,
    onChange: (value: KeymapScheme) => void
  ) => (
    <Select value={value} items={keymapItems} onValueChange={(v) => onChange((v ?? "default") as KeymapScheme)}>
      <SelectTrigger className="w-24 sm:w-32">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(["default", "vscode", "emacs"] as const).map((k) => (
          <SelectItem key={k} value={k}>
            {keymapItems[k]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-3xl [&>div]:flex [&>div]:min-h-0 [&>div]:min-w-0 [&>div]:flex-1 [&>div]:flex-col">
          <DialogHeader className="shrink-0 min-w-0">
            <DialogTitle>{tr("title")}</DialogTitle>
            <DialogDescription>{tr("description")}</DialogDescription>
          </DialogHeader>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-6 overflow-x-hidden overflow-y-auto pr-1">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-bold">{tr("activeEditor")}</span>
              <div className="grid grid-cols-2 gap-2">
                {editorCards.map((card) => (
                  <button
                    key={card.value}
                    type="button"
                    onClick={() => setActive(card.value)}
                    className={`flex flex-col gap-1 rounded-lg border p-2.5 text-left transition-all ${
                      active === card.value
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                        : "border-muted hover:border-foreground/30"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      {card.icon}
                      {card.label}
                    </span>
                    <span className="text-[11px] leading-relaxed text-muted-foreground">
                      {card.hint}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="text-sm font-semibold text-muted-foreground">
              {tr("globalSettings")}
            </div>
            <SettingRow
              icon={<SaveIcon className="size-4" />}
              label={tr("keepOpenAfterSave")}
            >
              <Switch checked={keepOpen} onCheckedChange={setKeepOpen} />
            </SettingRow>

            {active === "codemirror" ? (
              <>
                <div className="text-sm font-semibold text-muted-foreground">
                  {tr("codemirrorSettings")}
                </div>
                <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2">
                  <div className="flex flex-col gap-6">
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{tr("fontSize")}</span>
                        <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                          {cm.fontSize}px
                        </span>
                      </div>
                      <Slider
                        min={10}
                        max={24}
                        step={1}
                        value={[cm.fontSize]}
                        onValueChange={(v) => setCm({ ...cm, fontSize: sliderValue(v) })}
                      />
                    </div>
                    <SettingRow icon={<KeyboardIcon className="size-4" />} label={tr("keymapScheme")}>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="px-2"
                          onClick={() => setCompareOpen(true)}
                        >
                          <InfoIcon data-icon />
                          {tr("keymapCompare")}
                        </Button>
                        {keymapSelect(cm.keymapScheme, (v) => setCm({ ...cm, keymapScheme: v }))}
                      </div>
                    </SettingRow>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {keymapDesc[cm.keymapScheme]}
                    </p>
                    <SettingRow icon={<WrapTextIcon className="size-4" />} label={tr("wordWrap")}>
                      <Switch
                        checked={cm.wordWrap === "on"}
                        onCheckedChange={(v) => setCm({ ...cm, wordWrap: v ? "on" : "off" })}
                      />
                    </SettingRow>
                    <SettingRow icon={<ListOrderedIcon className="size-4" />} label={tr("lineNumbers")}>
                      <Switch
                        checked={cm.lineNumbers}
                        onCheckedChange={(v) => setCm({ ...cm, lineNumbers: v })}
                      />
                    </SettingRow>
                    <SettingRow icon={<BracketsIcon className="size-4" />} label={tr("bracketMatching")}>
                      <Switch
                        checked={cm.bracketMatching}
                        onCheckedChange={(v) => setCm({ ...cm, bracketMatching: v })}
                      />
                    </SettingRow>
                    <SettingRow icon={<HighlighterIcon className="size-4" />} label={tr("highlightSelection")}>
                      <Switch
                        checked={cm.highlightSelection}
                        onCheckedChange={(v) => setCm({ ...cm, highlightSelection: v })}
                      />
                    </SettingRow>
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{tr("tabSize")}</span>
                        <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                          {cm.tabSize}
                        </span>
                      </div>
                      <Slider
                        min={2}
                        max={8}
                        step={2}
                        value={[cm.tabSize]}
                        onValueChange={(v) => setCm({ ...cm, tabSize: sliderValue(v) })}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-6">
                    <SettingRow icon={<DiffIcon className="size-4" />} label={tr("diffView")}>
                      <Switch
                        checked={cm.diffView}
                        onCheckedChange={(v) => setCm({ ...cm, diffView: v })}
                      />
                    </SettingRow>
                    <p className="text-xs leading-relaxed text-muted-foreground">{tr("diffViewDesc")}</p>
                    <SettingRow icon={<TerminalIcon className="size-4" />} label={tr("vimMode")}>
                      <Switch
                        checked={cm.vimMode}
                        onCheckedChange={(v) => setCm({ ...cm, vimMode: v })}
                      />
                    </SettingRow>
                    <SettingRow icon={<FolderIcon className="size-4" />} label={tr("codeFolding")}>
                      <Switch
                        checked={cm.codeFolding}
                        onCheckedChange={(v) => setCm({ ...cm, codeFolding: v })}
                      />
                    </SettingRow>
                    <SettingRow icon={<BadgeAlertIcon className="size-4" />} label={tr("linter")}>
                      <Switch
                        checked={cm.linter}
                        onCheckedChange={(v) => setCm({ ...cm, linter: v })}
                      />
                    </SettingRow>
                    <SettingRow icon={<PilcrowIcon className="size-4" />} label={tr("showWhitespace")}>
                      <Switch
                        checked={cm.showWhitespace}
                        onCheckedChange={(v) => setCm({ ...cm, showWhitespace: v })}
                      />
                    </SettingRow>
                    <SettingRow icon={<ParenthesesIcon className="size-4" />} label={tr("autoCloseBrackets")}>
                      <Switch
                        checked={cm.autoCloseBrackets}
                        onCheckedChange={(v) => setCm({ ...cm, autoCloseBrackets: v })}
                      />
                    </SettingRow>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="text-sm font-semibold text-muted-foreground">
                  {tr("monacoSettings")}
                </div>
                <div className="flex flex-col gap-6">
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{tr("fontSize")}</span>
                      <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                        {monaco.fontSize}px
                      </span>
                    </div>
                    <Slider
                      min={10}
                      max={24}
                      step={1}
                      value={[monaco.fontSize]}
                      onValueChange={(v) => setMonaco({ ...monaco, fontSize: sliderValue(v) })}
                    />
                  </div>
                  <SettingRow icon={<WrapTextIcon className="size-4" />} label={tr("wordWrap")}>
                    <Switch
                      checked={monaco.wordWrap === "on"}
                      onCheckedChange={(v) => setMonaco({ ...monaco, wordWrap: v ? "on" : "off" })}
                    />
                  </SettingRow>
                  <SettingRow icon={<ListOrderedIcon className="size-4" />} label={tr("lineNumbers")}>
                    <Switch
                      checked={monaco.lineNumbers}
                      onCheckedChange={(v) => setMonaco({ ...monaco, lineNumbers: v })}
                    />
                  </SettingRow>
                  <SettingRow icon={<PanelRightIcon className="size-4" />} label={tr("minimap")}>
                    <Switch
                      checked={monaco.minimap}
                      onCheckedChange={(v) => setMonaco({ ...monaco, minimap: v })}
                    />
                  </SettingRow>
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{tr("tabSize")}</span>
                      <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                        {monaco.tabSize}
                      </span>
                    </div>
                    <Slider
                      min={2}
                      max={8}
                      step={2}
                      value={[monaco.tabSize]}
                      onValueChange={(v) => setMonaco({ ...monaco, tabSize: sliderValue(v) })}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          <DialogFooter className="-mx-4 -mb-4 flex-row flex-nowrap items-center justify-between gap-2 shrink-0 min-w-0 sm:justify-between">
            <Button
              variant="ghost"
              className="shrink-0"
              onClick={() => {
                setCm({ ...CODEMIRROR_DEFAULTS })
                setMonaco({ ...MONACO_DEFAULTS })
              }}
            >
              <RotateCcwIcon data-icon />
              {tr("reset")}
            </Button>
            <div className="flex shrink-0 gap-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                onClick={() => {
                  store.setActiveEditor(active)
                  store.saveCodeMirror(cm)
                  store.saveMonaco(monaco)
                  store.setKeepOpenAfterSave(keepOpen)
                  onOpenChange(false)
                }}
              >
                {tr("save")}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-2xl [&>div]:flex [&>div]:min-h-0 [&>div]:min-w-0 [&>div]:flex-1 [&>div]:flex-col">
          <DialogHeader className="shrink-0 min-w-0">
            <DialogTitle>{tr("keymapCompareTitle")}</DialogTitle>
            <DialogDescription>{tr("keymapCompareDesc")}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto rounded-lg border">
            <div className="grid grid-cols-4 bg-muted text-xs font-bold">
              <div className="px-3 py-2">{tr("keymapColAction")}</div>
              <div className="px-3 py-2">{tr("keymapDefault")}</div>
              <div className="px-3 py-2">{tr("keymapVscode")}</div>
              <div className="px-3 py-2">{tr("keymapEmacs")}</div>
            </div>
            <div className="max-h-[420px] overflow-auto">
              {KEYMAP_COMPARE.map((row) => (
                <div key={row.actionKey} className="grid grid-cols-4 text-xs">
                  <div className="border-t px-3 py-2">{tr(row.actionKey)}</div>
                  {(["default", "vscode", "emacs"] as const).map((scheme) => (
                    <div key={scheme} className="flex flex-wrap gap-1 border-t px-3 py-2">
                      {row[scheme].map((key) => (
                        <span key={key} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                          {key}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
