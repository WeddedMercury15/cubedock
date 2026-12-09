const ANSI_ESCAPE_SEQUENCE_PATTERN =
  /[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g
const LITERAL_ESCAPE_SEQUENCE_PATTERN = /\\(?:u001b|x1b|033)/gi
const TERMINAL_CONTROL_CHARACTER_PATTERN =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g
const TERMINAL_PROMPT_REDRAW_PATTERN = /^>\.*$/

export function convertTerminalOutputToPlainText(terminalOutput: string) {
  const decoded = terminalOutput.replace(
    LITERAL_ESCAPE_SEQUENCE_PATTERN,
    "\u001b"
  )
  const normalized = decoded.replace(/\r\n/g, "\n")

  return normalized
    .split("\n")
    .map((line) => {
      const lastCarriageReturn = line.lastIndexOf("\r")
      const visibleLine =
        lastCarriageReturn >= 0 ? line.slice(lastCarriageReturn + 1) : line

      return visibleLine
        .replace(ANSI_ESCAPE_SEQUENCE_PATTERN, "")
        .replace(TERMINAL_CONTROL_CHARACTER_PATTERN, "")
    })
    .filter((line) => !TERMINAL_PROMPT_REDRAW_PATTERN.test(line.trim()))
    .join("\n")
}
