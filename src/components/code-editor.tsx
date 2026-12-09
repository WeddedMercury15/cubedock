import { useEffect, useRef } from "react"
import { basicSetup, EditorView } from "codemirror"
import { css } from "@codemirror/lang-css"
import { html } from "@codemirror/lang-html"
import { javascript } from "@codemirror/lang-javascript"
import { json } from "@codemirror/lang-json"
import { markdown } from "@codemirror/lang-markdown"

function languageFor(fileName: string) {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? ""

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
  return []
}

type CodeEditorProps = {
  value: string
  fileName: string
  isDark: boolean
  onChange?: (value: string) => void
}

export function CodeEditor({
  value,
  fileName,
  isDark,
  onChange,
}: CodeEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    const parent = containerRef.current
    if (!parent) {
      return
    }

    const view = new EditorView({
      parent,
      doc: value,
      extensions: [
        basicSetup,
        languageFor(fileName),
        EditorView.lineWrapping,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current?.(update.state.doc.toString())
          }
        }),
        EditorView.theme(
          {
            "&": {
              height: "100%",
              backgroundColor: "transparent",
              fontSize: "13px",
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
      ],
    })

    return () => view.destroy()
    // value is only used as the initial document; remount with key to reset.
  }, [fileName, isDark])

  return <div ref={containerRef} className="h-full overflow-hidden" />
}
