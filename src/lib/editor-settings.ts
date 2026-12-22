import { create } from "zustand"

export type ActiveEditor = "codemirror" | "monaco"
export type KeymapScheme = "default" | "vscode" | "emacs"
export type WordWrap = "on" | "off"

export type CodeMirrorSettings = {
  fontSize: number
  wordWrap: WordWrap
  lineNumbers: boolean
  tabSize: number
  showWhitespace: boolean
  diffView: boolean
  keymapScheme: KeymapScheme
  bracketMatching: boolean
  autoCloseBrackets: boolean
  highlightSelection: boolean
  vimMode: boolean
  linter: boolean
  codeFolding: boolean
}

export type MonacoSettings = {
  fontSize: number
  wordWrap: WordWrap
  lineNumbers: boolean
  tabSize: number
  keymapScheme: KeymapScheme
  bracketMatching: boolean
  autoCloseBrackets: boolean
  highlightSelection: boolean
  minimap: boolean
}

const DEFAULT_CODEMIRROR: CodeMirrorSettings = {
  fontSize: 14,
  wordWrap: "on",
  lineNumbers: true,
  tabSize: 4,
  showWhitespace: false,
  diffView: false,
  keymapScheme: "default",
  bracketMatching: true,
  autoCloseBrackets: true,
  highlightSelection: true,
  vimMode: false,
  linter: true,
  codeFolding: true,
}

const DEFAULT_MONACO: MonacoSettings = {
  fontSize: 14,
  wordWrap: "on",
  lineNumbers: true,
  tabSize: 4,
  keymapScheme: "default",
  bracketMatching: true,
  autoCloseBrackets: true,
  highlightSelection: true,
  minimap: true,
}

const KEY_ACTIVE = "editor_active_editor"
const KEY_CODEMIRROR = "codemirror_settings"
const KEY_MONACO = "monaco_settings"
const KEY_KEEP_OPEN = "editor_keep_open_after_save"

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return { ...fallback, ...JSON.parse(raw) }
  } catch {
    return fallback
  }
}

function readActive(): ActiveEditor {
  try {
    const value = localStorage.getItem(KEY_ACTIVE)
    return value === "monaco" ? "monaco" : "codemirror"
  } catch {
    return "codemirror"
  }
}

function readKeepOpen(): boolean {
  try {
    const value = localStorage.getItem(KEY_KEEP_OPEN)
    return value === "true"
  } catch {
    return false
  }
}

type EditorState = {
  activeEditor: ActiveEditor
  codemirror: CodeMirrorSettings
  monaco: MonacoSettings
  keepOpenAfterSave: boolean
  setActiveEditor: (value: ActiveEditor) => void
  saveCodeMirror: (value: CodeMirrorSettings) => void
  saveMonaco: (value: MonacoSettings) => void
  setKeepOpenAfterSave: (value: boolean) => void
  reset: () => void
}

export const useEditorSettings = create<EditorState>((set, get) => ({
  activeEditor: readActive(),
  codemirror: readJson(KEY_CODEMIRROR, DEFAULT_CODEMIRROR),
  monaco: readJson(KEY_MONACO, DEFAULT_MONACO),
  keepOpenAfterSave: readKeepOpen(),

  setActiveEditor: (value) => {
    try {
      localStorage.setItem(KEY_ACTIVE, value)
    } catch {
      // ignore
    }
    set({ activeEditor: value })
  },

  saveCodeMirror: (value) => {
    try {
      localStorage.setItem(KEY_CODEMIRROR, JSON.stringify(value))
    } catch {
      // ignore
    }
    set({ codemirror: value })
  },

  saveMonaco: (value) => {
    try {
      localStorage.setItem(KEY_MONACO, JSON.stringify(value))
    } catch {
      // ignore
    }
    set({ monaco: value })
  },

  setKeepOpenAfterSave: (value) => {
    try {
      localStorage.setItem(KEY_KEEP_OPEN, String(value))
    } catch {
      // ignore
    }
    set({ keepOpenAfterSave: value })
  },

  reset: () => {
    get().saveCodeMirror(DEFAULT_CODEMIRROR)
    get().saveMonaco(DEFAULT_MONACO)
    get().setKeepOpenAfterSave(false)
  },
}))

export const CODEMIRROR_DEFAULTS = DEFAULT_CODEMIRROR
export const MONACO_DEFAULTS = DEFAULT_MONACO
