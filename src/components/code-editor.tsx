import { useEffect, useRef } from "react"
import { Compartment, EditorState, type Extension } from "@codemirror/state"
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
  rectangularSelection,
  crosshairCursor,
  highlightSpecialChars,
  highlightWhitespace,
} from "@codemirror/view"
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands"
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentUnit,
  syntaxHighlighting,
  HighlightStyle,
  StreamLanguage,
} from "@codemirror/language"
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from "@codemirror/autocomplete"
import { search, searchKeymap, highlightSelectionMatches } from "@codemirror/search"
import { linter, lintGutter, lintKeymap } from "@codemirror/lint"
import { json, jsonParseLinter } from "@codemirror/lang-json"
import { css } from "@codemirror/lang-css"
import { html } from "@codemirror/lang-html"
import { javascript } from "@codemirror/lang-javascript"
import { markdown } from "@codemirror/lang-markdown"
import { yaml } from "@codemirror/lang-yaml"
import { tags as cmTags } from "@lezer/highlight"
import { properties } from "@codemirror/legacy-modes/mode/properties"
import { shell } from "@codemirror/legacy-modes/mode/shell"
import { lua } from "@codemirror/legacy-modes/mode/lua"
import { toml } from "@codemirror/legacy-modes/mode/toml"
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile"
import { powerShell } from "@codemirror/legacy-modes/mode/powershell"
import { vscodeKeymap } from "@replit/codemirror-vscode-keymap"
import { emacs } from "@replit/codemirror-emacs"
import { vim } from "@replit/codemirror-vim"
import type { CodeMirrorSettings } from "@/lib/editor-settings"

// VS Code Dark+ / Light+ style syntax highlighting (aligned with Simpfun).
const darkHighlightStyle = HighlightStyle.define([
  { tag: [cmTags.keyword, cmTags.modifier], color: "#569cd6" },
  { tag: [cmTags.controlKeyword], color: "#c586c0" },
  { tag: [cmTags.variableName, cmTags.propertyName, cmTags.labelName], color: "#9cdcfe" },
  { tag: [cmTags.function(cmTags.variableName), cmTags.function(cmTags.propertyName)], color: "#dcdcaa" },
  { tag: cmTags.self, color: "#569cd6" },
  { tag: [cmTags.string, cmTags.inserted, cmTags.special(cmTags.string)], color: "#ce9178" },
  { tag: [cmTags.number, cmTags.integer, cmTags.float], color: "#b5cea8" },
  { tag: [cmTags.bool, cmTags.null, cmTags.atom], color: "#569cd6" },
  { tag: cmTags.constant(cmTags.variableName), color: "#4fc1ff" },
  { tag: [cmTags.typeName, cmTags.className, cmTags.namespace, cmTags.macroName], color: "#4ec9b0" },
  { tag: [cmTags.operator, cmTags.punctuation, cmTags.separator, cmTags.bracket, cmTags.angleBracket], color: "#d4d4d4" },
  { tag: cmTags.operatorKeyword, color: "#569cd6" },
  { tag: [cmTags.comment, cmTags.lineComment, cmTags.blockComment], color: "#6a9955" },
  { tag: [cmTags.meta, cmTags.processingInstruction], color: "#569cd6" },
  { tag: cmTags.regexp, color: "#d16969" },
  { tag: cmTags.escape, color: "#d7ba7d" },
  { tag: cmTags.tagName, color: "#569cd6" },
  { tag: cmTags.attributeName, color: "#9cdcfe" },
  { tag: cmTags.heading, fontWeight: "bold", color: "#569cd6" },
  { tag: cmTags.emphasis, fontStyle: "italic", color: "#c586c0" },
  { tag: cmTags.strong, fontWeight: "bold", color: "#569cd6" },
  { tag: cmTags.strikethrough, textDecoration: "line-through" },
  { tag: [cmTags.link, cmTags.url], color: "#569cd6", textDecoration: "underline" },
  { tag: cmTags.invalid, color: "#f44747" },
])

const lightHighlightStyle = HighlightStyle.define([
  { tag: [cmTags.keyword, cmTags.modifier], color: "#0000ff" },
  { tag: [cmTags.controlKeyword], color: "#af00db" },
  { tag: [cmTags.variableName, cmTags.propertyName, cmTags.labelName], color: "#001080" },
  { tag: [cmTags.function(cmTags.variableName), cmTags.function(cmTags.propertyName)], color: "#795e26" },
  { tag: cmTags.self, color: "#0000ff" },
  { tag: [cmTags.string, cmTags.inserted, cmTags.special(cmTags.string)], color: "#a31515" },
  { tag: [cmTags.number, cmTags.integer, cmTags.float], color: "#098658" },
  { tag: [cmTags.bool, cmTags.null, cmTags.atom], color: "#0000ff" },
  { tag: cmTags.constant(cmTags.variableName), color: "#0070c1" },
  { tag: [cmTags.typeName, cmTags.className, cmTags.namespace, cmTags.macroName], color: "#267f99" },
  { tag: [cmTags.operator, cmTags.punctuation, cmTags.separator, cmTags.bracket, cmTags.angleBracket], color: "#000000" },
  { tag: cmTags.operatorKeyword, color: "#0000ff" },
  { tag: [cmTags.comment, cmTags.lineComment, cmTags.blockComment], color: "#008000" },
  { tag: [cmTags.meta, cmTags.processingInstruction], color: "#0000ff" },
  { tag: cmTags.regexp, color: "#811f3f" },
  { tag: cmTags.escape, color: "#ee0000" },
  { tag: cmTags.tagName, color: "#800000" },
  { tag: cmTags.attributeName, color: "#e50000" },
  { tag: cmTags.heading, fontWeight: "bold", color: "#800000" },
  { tag: cmTags.emphasis, fontStyle: "italic", color: "#800080" },
  { tag: cmTags.strong, fontWeight: "bold", color: "#000080" },
  { tag: cmTags.strikethrough, textDecoration: "line-through" },
  { tag: [cmTags.link, cmTags.url], color: "#0451a5", textDecoration: "underline" },
  { tag: cmTags.invalid, color: "#cd3131" },
])

function languageFor(fileName: string) {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? ""
  const baseName = fileName.split(/[/\\]/).pop()?.toLowerCase() ?? ""

  if (extension === "json" || extension === "json5") {
    return json()
  }
  if (["js", "jsx", "mjs", "cjs", "ts", "tsx"].includes(extension)) {
    return javascript({
      typescript: extension.startsWith("t"),
      jsx: extension.endsWith("x"),
    })
  }
  if (["html", "htm", "xml", "svg", "vue"].includes(extension)) {
    return html()
  }
  if (["css", "scss", "less"].includes(extension)) {
    return css()
  }
  if (["md", "markdown", "mdx"].includes(extension)) {
    return markdown()
  }
  if (["yaml", "yml"].includes(extension)) {
    return yaml()
  }
  if (["properties", "ini"].includes(extension)) {
    return StreamLanguage.define(properties)
  }
  if (["sh", "bash", "bat", "cmd"].includes(extension)) {
    return StreamLanguage.define(shell)
  }
  if (extension === "lua") {
    return StreamLanguage.define(lua)
  }
  if (extension === "toml") {
    return StreamLanguage.define(toml)
  }
  if (extension === "ps1") {
    return StreamLanguage.define(powerShell)
  }
  if (baseName === "dockerfile") {
    return StreamLanguage.define(dockerFile)
  }
  return []
}

type CodeEditorProps = {
  value: string
  fileName: string
  isDark: boolean
  settings?: CodeMirrorSettings
  onChange?: (value: string) => void
}

export function CodeEditor({
  value,
  fileName,
  isDark,
  settings,
  onChange,
}: CodeEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const settingsRef = useRef({ settings, isDark })
  settingsRef.current = { settings, isDark }
  const configKey = JSON.stringify([settings ?? null, isDark])
  const compartmentRef = useRef<{
    settings: Compartment
    theme: Compartment
  } | null>(null)

  useEffect(() => {
    const parent = containerRef.current
    if (!parent) return

    const compartments = { settings: new Compartment(), theme: new Compartment() }
    compartmentRef.current = compartments

    const extensions: Extension[] = [
      history(),
      drawSelection(),
      rectangularSelection(),
      crosshairCursor(),
      highlightSpecialChars(),
      highlightActiveLine(),
      languageFor(fileName),
      EditorView.contentAttributes.of({
        autocapitalize: "off",
        autocorrect: "off",
        spellcheck: "false",
        inputmode: "text",
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          onChangeRef.current?.(update.state.doc.toString())
        }
      }),
      compartments.theme.of(themeExtensions(isDark)),
      compartments.settings.of(settingsExtensions(settings, fileName)),
    ]

    const view = new EditorView({ parent, doc: value, extensions })
    viewRef.current = view
    return () => {
      view.destroy()
      viewRef.current = null
      compartmentRef.current = null
    }
    // value is only used as the initial document; remount with key to reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileName])

  useEffect(() => {
    const view = viewRef.current
    const compartments = compartmentRef.current
    if (!view || !compartments) return
    const current = settingsRef.current
    view.dispatch({
      effects: [
        compartments.theme.reconfigure(themeExtensions(current.isDark)),
        compartments.settings.reconfigure(
          settingsExtensions(current.settings, fileName)
        ),
      ],
    })
  }, [configKey, fileName])

  return <div ref={containerRef} className="h-full overflow-hidden" />
}

function themeExtensions(isDark: boolean): Extension[] {
  return [
    syntaxHighlighting(isDark ? darkHighlightStyle : lightHighlightStyle),
    EditorView.theme(
      {
        "&": {
          height: "100%",
          backgroundColor: "transparent",
        },
        ".cm-scroller": {
          fontFamily:
            '"JetBrains Mono", "Fira Code", "Consolas", "Menlo", monospace',
          lineHeight: "1.7",
        },
        ".cm-gutters": {
          backgroundColor: "transparent",
          border: "none",
          color: "var(--muted-foreground)",
        },
        ".cm-content": { padding: "12px 0" },
        ".cm-activeLine": { backgroundColor: "var(--muted)" },
        ".cm-activeLineGutter": { backgroundColor: "transparent" },
        "&.cm-focused": { outline: "none" },
      },
      { dark: isDark }
    ),
  ]
}

function settingsExtensions(
  s: CodeMirrorSettings | undefined,
  fileName: string
): Extension[] {
  const tabSize = s?.tabSize ?? 4
  const extensions: Extension[] = [
    EditorView.theme({
      "&": { fontSize: `${s?.fontSize ?? 13}px` },
    }),
    EditorState.tabSize.of(tabSize),
    indentUnit.of(" ".repeat(tabSize)),
  ]

  if (s?.lineNumbers !== false) {
    extensions.push(lineNumbers(), highlightActiveLineGutter())
  }
  if (s?.codeFolding !== false) {
    extensions.push(foldGutter(), keymap.of(foldKeymap))
  }
  if (s?.bracketMatching !== false) {
    extensions.push(bracketMatching())
  }
  if (s?.autoCloseBrackets !== false) {
    extensions.push(closeBrackets(), keymap.of(closeBracketsKeymap))
  }
  extensions.push(autocompletion(), keymap.of(completionKeymap))
  extensions.push(search(), keymap.of(searchKeymap))
  if (s?.highlightSelection !== false) {
    extensions.push(highlightSelectionMatches())
  }
  if (s?.showWhitespace) {
    extensions.push(highlightWhitespace())
  }
  if (s?.wordWrap !== "off") {
    extensions.push(EditorView.lineWrapping)
  }
  if (
    s?.linter !== false &&
    (fileName.endsWith(".json") || fileName.endsWith(".json5"))
  ) {
    extensions.push(lintGutter(), linter(jsonParseLinter()), keymap.of(lintKeymap))
  }

  if (s?.vimMode) {
    extensions.push(vim())
  } else if (s?.keymapScheme === "vscode") {
    extensions.push(keymap.of([...vscodeKeymap, indentWithTab]))
  } else if (s?.keymapScheme === "emacs") {
    extensions.push(emacs(), keymap.of([indentWithTab]))
  } else {
    extensions.push(
      keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab])
    )
  }

  return extensions
}
