import Editor from "@monaco-editor/react"
import type { MonacoSettings } from "@/lib/editor-settings"

function languageFor(fileName: string): string {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? ""
  const map: Record<string, string> = {
    json: "json",
    json5: "json",
    js: "javascript",
    jsx: "javascript",
    mjs: "javascript",
    cjs: "javascript",
    ts: "typescript",
    tsx: "typescript",
    html: "html",
    htm: "html",
    xml: "xml",
    svg: "xml",
    vue: "html",
    css: "css",
    scss: "scss",
    less: "less",
    md: "markdown",
    markdown: "markdown",
    mdx: "markdown",
    yml: "yaml",
    yaml: "yaml",
    properties: "ini",
    sh: "shell",
    bat: "bat",
    py: "python",
    java: "java",
    sql: "sql",
  }
  return map[extension] ?? "plaintext"
}

type MonacoEditorProps = {
  value: string
  fileName: string
  isDark: boolean
  settings: MonacoSettings
  onChange?: (value: string) => void
}

export function MonacoEditor({
  value,
  fileName,
  isDark,
  settings,
  onChange,
}: MonacoEditorProps) {
  return (
    <Editor
      height="100%"
      language={languageFor(fileName)}
      path={`file:///${fileName}`}
      value={value}
      onChange={(next) => onChange?.(next ?? "")}
      theme={isDark ? "vs-dark" : "light"}
      loading={<div className="p-4 text-sm text-muted-foreground">Loading…</div>}
      options={{
        fontSize: settings.fontSize,
        fontFamily:
          "JetBrains Mono, Fira Code, Menlo, Monaco, Consolas, monospace",
        fontLigatures: true,
        lineHeight: 22,
        scrollBeyondLastLine: false,
        automaticLayout: true,
        insertSpaces: true,
        detectIndentation: false,
        wordWrap: settings.wordWrap,
        lineNumbers: settings.lineNumbers ? "on" : "off",
        tabSize: settings.tabSize,
        minimap: { enabled: settings.minimap },
        bracketPairColorization: { enabled: settings.bracketMatching },
        autoClosingBrackets: settings.autoCloseBrackets ? "always" : "never",
        renderLineHighlight: settings.highlightSelection ? "all" : "none",
        occurrencesHighlight: settings.highlightSelection ? "singleFile" : "off",
      }}
    />
  )
}
