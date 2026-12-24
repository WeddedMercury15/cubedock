const ESC = "\x1b"
const BEL = "\x07"
const RESET = "\x1b[0m"
const ANSI_ESCAPE_PATTERN = `${ESC}\\[[0-9;?]*[A-Za-z]`
const PURE_ANSI_COLOR = new RegExp(`^(?:${ESC}\\[[0-9;]*m)+$`)
const ANSI_ESCAPE = new RegExp(`${ESC}\\[[0-9;?]*[A-Za-z]`, "g")
const SGR_COLOR = new RegExp(`${ESC}\\[[0-9;]*m`, "g")
const OSC_ESCAPE = new RegExp(`${ESC}\\][^${BEL}${ESC}]*(?:${BEL}|${ESC}\\\\)`, "g")
const PROMPT_ONLY = new RegExp(`^(?:${ESC}\\[[0-9;]*m)*>\\s*$`, "u")
const CURSOR_VISIBILITY = new RegExp(`${ESC}\\[\\?25[lh]`, "g")
const ERASE_LINE = new RegExp(`${ESC}\\[K`, "g")
const CONTROL_CHARACTER = new RegExp("\\^[A-Z@\\[\\\\\\]^_]", "g")
const CR_CR_LF = "\uE000"

function stripAnsi(value: string) {
  return value.replace(OSC_ESCAPE, "").replace(ANSI_ESCAPE, "").replace(/[\r\n\t]/g, "").trim()
}

function visibleText(value: string) {
  return stripAnsi(value).replace(/^>\s*/u, "").trim()
}

function isPromptOnlyLine(value: string) {
  return PROMPT_ONLY.test(value.replace(/[\r\n]/g, ""))
}

function normalizeCarriageReturnOverwrite(value: string) {
  if (!value.includes("\r")) {
    return value
  }

  return value
    .replace(/\r\r\n/g, CR_CR_LF)
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => {
      if (!line.includes(CR_CR_LF)) {
        return line
      }
      const parts = line.split(CR_CR_LF)
      let pending = parts[0] ?? ""
      for (let index = 1; index < parts.length; index += 1) {
        const fragment = parts[index] ?? ""
        const cleaned = fragment.replace(new RegExp(`^(?:${ANSI_ESCAPE_PATTERN})+`), "")
        if (isPromptOnlyLine(cleaned) || cleaned.startsWith(">") || /^[ \t]{2,}/.test(cleaned)) {
          pending += fragment
        } else {
          pending = `${pending}\n${fragment}`
        }
      }
      return pending
    })
    .join("\n")
}

function applyCarriageReturnOverwrite(value: string) {
  if (!value.includes("\r")) {
    return value
  }

  return value
    .split("\n")
    .map((line) => {
      if (!line.includes("\r")) {
        return line
      }
      const parts = line.split("\r")
      const visible = parts[parts.length - 1] ?? ""
      const colors = parts
        .slice(0, -1)
        .join("")
        .match(SGR_COLOR)
      return colors?.length ? `${colors.join("")}${visible}` : visible
    })
    .join("\n")
}

function shouldColorizeLog(value: string) {
  if (!value || value.includes("\x1b[")) {
    return false
  }
  return /(?:^|[\s/[])(?:ERROR|FATAL|SEVERE)(?:[\s\]:]|$)/.test(value) ||
    /(?:^|[\s/[])WARN(?:ING)?(?:[\s\]:]|$)/.test(value) ||
    /^\s*at\s+\S/.test(value) ||
    /^\s*Caused by:/.test(value) ||
    /^\s*Suppressed:/.test(value) ||
    /^[a-z][a-z0-9_]*\.[A-Za-z][\w.$]*(?:Exception|Error)\b/.test(value.trimStart())
}

function colorizeLog(value: string) {
  if (!shouldColorizeLog(value)) {
    return value
  }
  const colored = value.split("\n").map((line) => {
    if (!line || line.includes("\x1b[")) {
      return line
    }
    if (/(?:^|[\s/[])(?:ERROR|FATAL|SEVERE)(?:[\s\]:]|$)/.test(line) ||
      /^[a-z][a-z0-9_]*\.[A-Za-z][\w.$]*(?:Exception|Error)\b/.test(line.trimStart())) {
      return `\x1b[31;1m${line}${RESET}`
    }
    if (/(?:^|[\s/[])WARN(?:ING)?(?:[\s\]:]|$)/.test(line)) {
      return `\x1b[33;1m${line}${RESET}`
    }
    return `\x1b[31m${line}${RESET}`
  })
  return colored.join("\n")
}

function isEmptyFrame(value: string) {
  if (!value) {
    return true
  }
  if (PURE_ANSI_COLOR.test(value.replace(/[\r\n\t ]/g, ""))) {
    return false
  }
  const visible = stripAnsi(value)
  const cursorPair = new RegExp(`${ESC}\\[\\?25l`).test(value) && new RegExp(`${ESC}\\[\\?25h`).test(value)
  return !visible ||
    (cursorPair && visible.length <= 3 && !/\[|INFO|WARN|ERROR|install|\d{2}:\d{2}/i.test(visible)) ||
    (visible.length <= 1 && !/\d|\[/.test(visible))
}

function isTimestampFrame(value: string) {
  if (PURE_ANSI_COLOR.test(value.replace(/[\r\n\t ]/g, ""))) {
    return false
  }
  const visible = stripAnsi(value)
  return !visible ||
    /^\d{2}:\d{2}:\d{2}\.\d{3}$/.test(visible) ||
    /^(?:INFO|WARN|WARNING|ERROR|DEBUG|TRACE)$/i.test(visible) ||
    /^\d{2}:\d{2}:\d{2}\.\d{3}\s+INFO\s+\[[^\]]+\]\s*$/i.test(visible)
}

function cleanLineBreaks(value: string) {
  if (!value || /[\r\n]/.test(value)) {
    return value
  }
  if (/^\[(?:install|newpanel|daemon|agent|NP)(?:\s|\]|:)/i.test(value.trimStart()) ||
    /^\[NewPanel Daemon\]/i.test(value.trimStart())) {
    return `${value}\n`
  }
  const visible = stripAnsi(value)
  if (visible.length > 0 && visible.length <= 24 &&
    /(?:^|[\s/[])(?:INFO|WARN(?:ING)?|ERROR|DEBUG|TRACE|FATAL|SEVERE)(?:[\s\]:]|$)/i.test(visible) ||
    /^\s*at\s+\S/.test(visible) ||
    /^\s*Caused by:/.test(visible) ||
    /^\s*\.\.\.\s+\d+\s+more/.test(visible)) {
    return `${value}\n`
  }
  return value
}

function removePromptRedraws(value: string) {
  if (!value) {
    return value
  }
  const trimmed = value.replace(/[\r\n]/g, "")
  if (PROMPT_ONLY.test(trimmed)) {
    return ""
  }
  return value.replace(new RegExp(`(?:\\r?\\n)((?:${ESC}\\[[0-9;]*m)*)>\\s*(?=\\r?\\n|$)`, "gu"), (match, color: string, _prefix: string, offset: number, full: string) => {
    return offset + match.length >= full.length
      ? (color ? `\n${color}` : "")
      : (color ? `\n${color}` : "\n")
  })
}

export function cleanConsoleOutputChunk(value: string) {
  if (!value) {
    return ""
  }
  let text = normalizeCarriageReturnOverwrite(value)
  text = text.replace(CONTROL_CHARACTER, "")
  text = text.replace(CURSOR_VISIBILITY, "").replace(ERASE_LINE, "")
  text = applyCarriageReturnOverwrite(text)
  if (PURE_ANSI_COLOR.test(text.replace(/[\r\n\t ]/g, ""))) {
    return cleanLineBreaks(text.replace(/[\r\n]+$/g, "") || text)
  }
  if (isEmptyFrame(text) || isTimestampFrame(text)) {
    return ""
  }
  const withoutEscape = text.replace(ANSI_ESCAPE, "").replace(OSC_ESCAPE, "")
  const visible = stripAnsi(withoutEscape)
  if (visible.length > 0 && visible.length <= 24 && !/[\r\n]/.test(withoutEscape) &&
    !/\[|INFO|WARN|ERROR|install|\d{2}:\d{2}/i.test(visible)) {
    return cleanLineBreaks(visible)
  }
  text = cleanLineBreaks(text)
  text = removePromptRedraws(text)
  if (!text || /^>\s*$/u.test(text.replace(/[\r\n]/g, "").trimEnd())) {
    return ""
  }
  return colorizeLog(text)
}

export function splitConsoleOutputLines(value: unknown): string[] {
  const text = typeof value === "string"
    ? value
    : value && typeof value === "object"
      ? (() => {
          const record = value as Record<string, unknown>
          if (typeof record.line === "string") {
            return record.line
          }
          if (typeof record.text === "string") {
            return record.text
          }
          return JSON.stringify(value)
        })()
      : JSON.stringify(value)

  const cleaned = cleanConsoleOutputChunk(text)
  if (!cleaned) {
    return []
  }
  return cleaned.replace(/\r/g, "\n").split("\n")
    .map((line) => line.replace(/\s+$/u, ""))
    .filter((line) => line.length > 0)
}

export function isConsoleEchoMatch(line: string, inputs: string[]) {
  const candidate = visibleText(line)
  if (
    !candidate ||
    /\d{2}:\d{2}/.test(candidate) ||
    /\[[^\]]+\]/.test(candidate) ||
    /\b(?:INFO|WARN|ERROR|DEBUG)\b/i.test(candidate) ||
    /Incorrect argument|Unknown (?:or incomplete|command|game rule)|<-\[HERE\]/i.test(candidate)
  ) {
    return false
  }

  return inputs.some((rawInput) => {
    const input = visibleText(rawInput)
    if (!input) {
      return false
    }
    if (candidate === input || (candidate.length >= 1 && input.startsWith(candidate))) {
      return true
    }
    const inputWords = input.split(/\s+/).filter(Boolean)
    if (inputWords.length === 0) {
      return false
    }
    const candidateWords = candidate.split(/\s+/).filter(Boolean)
    const isSubsequence = (short: string, long: string) => {
      if (!short || !long || short.length > long.length) {
        return false
      }
      let matched = 0
      for (let index = 0; index < long.length && matched < short.length; index += 1) {
        if (short[matched] === long[index]) {
          matched += 1
        }
      }
      return matched === short.length
    }
    const dedupe = (value: string) => value.replace(/(.)\1+/g, "$1")

    if (
      inputWords.includes(candidate) ||
      candidateWords.some((word) => inputWords.includes(word) && word.length >= 3) ||
      candidateWords.some((word) =>
        inputWords.some(
          (other) =>
            (other.length >= 4 && word.includes(other)) ||
            (word.length >= 4 && other.includes(word))
        )
      ) ||
      inputWords.some((word) => word.length > candidate.length && word.startsWith(candidate)) ||
      (/^[0-9]{1,4}$/.test(candidate) && inputWords.some((word) => word.includes(candidate))) ||
      (candidate.length >= 3 && inputWords.some((word) => word.includes(candidate)))
    ) {
      return true
    }
    for (let index = 1; index < inputWords.length; index += 1) {
      if (inputWords.slice(0, index).join(" ") === candidate) {
        return true
      }
    }
    if (
      candidate.length >= 2 &&
      candidate.length <= 16 &&
      /^[A-Za-z0-9:_./+-]+$/.test(candidate) &&
      inputWords.some(
        (word) =>
          word.length >= candidate.length &&
          isSubsequence(candidate.toLowerCase(), word.toLowerCase())
      )
    ) {
      return true
    }
    const collapsed = dedupe(candidate)
    if (
      collapsed !== candidate &&
      collapsed.length >= 2 &&
      inputWords.some(
        (word) =>
          word === collapsed ||
          word.startsWith(collapsed) ||
          collapsed.startsWith(word) ||
          (collapsed.length >= 3 && word.includes(collapsed))
      )
    ) {
      return true
    }
    for (const word of inputWords) {
      if (candidate.length > word.length && candidate.length <= word.length + 4 && candidate.endsWith(word)) {
        const prefix = candidate.slice(0, candidate.length - word.length)
        if (prefix.length >= 1 && word.startsWith(prefix)) {
          return true
        }
      }
    }
    return false
  })
}

export function isConsoleEchoExactMatch(first: string, second: string) {
  const left = visibleText(first)
  const right = visibleText(second)
  return Boolean(left && right && left === right)
}

export function diffConsoleHistory(previous: string[], next: string[]) {
  if (next.length === 0) {
    return { action: previous.length === 0 ? "skip" : "clear", texts: [] as string[] }
  }
  if (previous.length === 0) {
    return { action: "replace", texts: [...next] }
  }
  if (previous.length === next.length && previous.every((line, index) => line === next[index])) {
    return { action: "skip", texts: [] as string[] }
  }
  if (next.length > previous.length && previous.every((line, index) => line === next[index])) {
    return { action: "append", texts: next.slice(previous.length) }
  }
  if (previous.length > next.length && (
    next.every((line, index) => line === previous[index]) ||
    next.every((line, index) => line === previous[previous.length - next.length + index])
  )) {
    return { action: "skip", texts: [] as string[] }
  }
  return { action: "replace", texts: [...next] }
}
