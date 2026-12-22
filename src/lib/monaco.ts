import * as monaco from "monaco-editor"
import { loader } from "@monaco-editor/react"
import editorWorker from "monaco-editor/editor/editor.worker?worker"
import cssWorker from "monaco-editor/language/css/css.worker?worker"
import htmlWorker from "monaco-editor/language/html/html.worker?worker"
import jsonWorker from "monaco-editor/language/json/json.worker?worker"
import tsWorker from "monaco-editor/language/typescript/ts.worker?worker"

type MonacoEnvironmentGetter = (
  moduleId: string,
  label: string
) => Worker

type MonacoGlobal = typeof globalThis & {
  MonacoEnvironment?: { getWorker: MonacoEnvironmentGetter }
}

// 0.57+ exposes these short worker paths through the package exports map.
// Vite's `?worker` suffix bundles each worker as its own chunk.
;(globalThis as MonacoGlobal).MonacoEnvironment = {
  getWorker(_moduleId: string, label: string) {
    if (label === "json") return new jsonWorker()
    if (label === "css" || label === "scss" || label === "less") {
      return new cssWorker()
    }
    if (label === "html" || label === "handlebars" || label === "razor") {
      return new htmlWorker()
    }
    if (label === "typescript" || label === "javascript") {
      return new tsWorker()
    }
    return new editorWorker()
  },
}

// Point @monaco-editor/react at the locally bundled monaco instead of a CDN.
loader.config({ monaco })
