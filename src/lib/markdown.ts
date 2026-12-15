/** Turn single line breaks into Markdown hard breaks, like the legacy `breaks: true`. */
export function withHardBreaks(source: string) {
  let inFence = false
  return source
    .split("\n")
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        inFence = !inFence
        return line
      }
      if (
        inFence ||
        !line.trim() ||
        line.endsWith("  ") ||
        line.endsWith("\\")
      ) {
        return line
      }
      return `${line}  `
    })
    .join("\n")
}
