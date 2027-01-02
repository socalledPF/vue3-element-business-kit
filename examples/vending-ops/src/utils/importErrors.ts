const LINE_SPLIT_RE = /<br\s*\/?>|\r?\n/i

/**
 * Safely splits backend RuoYi import error messages (`<br/>`-joined plain text containing
 * raw cell values) into individual display lines. Always render lines as plain text, never `v-html`.
 */
export function parseImportErrorLines(rawMessage?: string | null): string[] {
  if (!rawMessage) return []
  return rawMessage
    .split(LINE_SPLIT_RE)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}
