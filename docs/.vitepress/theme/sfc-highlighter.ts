export interface TextEditResult {
  code: string
  selectionStart: number
  selectionEnd: number
}

const TS_KEYWORDS = new Set([
  'as',
  'async',
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'default',
  'delete',
  'do',
  'else',
  'enum',
  'export',
  'extends',
  'false',
  'finally',
  'for',
  'from',
  'function',
  'if',
  'implements',
  'import',
  'in',
  'instanceof',
  'interface',
  'let',
  'new',
  'null',
  'of',
  'private',
  'protected',
  'public',
  'readonly',
  'return',
  'static',
  'super',
  'switch',
  'this',
  'throw',
  'true',
  'try',
  'type',
  'typeof',
  'undefined',
  'var',
  'void',
  'while',
])

const VUE_MACROS = new Set([
  'computed',
  'defineEmits',
  'defineExpose',
  'defineModel',
  'defineOptions',
  'defineProps',
  'h',
  'nextTick',
  'onBeforeUnmount',
  'onMounted',
  'provide',
  'inject',
  'reactive',
  'ref',
  'shallowRef',
  'watch',
  'watchEffect',
  'withDefaults',
])

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function wrapToken(cls: string, text: string): string {
  return `<span class="vebk-tok-${cls}">${escapeHtml(text)}</span>`
}

function highlightScript(code: string): string {
  const tokenRe =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|`(?:\\[\s\S]|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][A-Za-z0-9_$]*\b)/g

  let out = ''
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tokenRe.exec(code)) !== null) {
    if (match.index > lastIndex) {
      out += escapeHtml(code.slice(lastIndex, match.index))
    }
    const token = match[0]
    if (token.startsWith('//') || token.startsWith('/*')) {
      out += wrapToken('comment', token)
    } else if (token.startsWith("'") || token.startsWith('"') || token.startsWith('`')) {
      out += wrapToken('string', token)
    } else if (/^\d/.test(token)) {
      out += wrapToken('number', token)
    } else if (TS_KEYWORDS.has(token)) {
      out += wrapToken('keyword', token)
    } else if (VUE_MACROS.has(token)) {
      out += wrapToken('fn', token)
    } else if (/^[A-Z][A-Za-z0-9_$]*$/.test(token)) {
      out += wrapToken('type', token)
    } else {
      out += escapeHtml(token)
    }
    lastIndex = tokenRe.lastIndex
  }

  if (lastIndex < code.length) {
    out += escapeHtml(code.slice(lastIndex))
  }
  return out
}

function highlightTagInner(tag: string): string {
  const openMatch = tag.match(/^(<\/?)([A-Za-z0-9_:-]+)([\s\S]*?)(\/?>)$/)
  if (!openMatch) return escapeHtml(tag)

  const [, openBracket, tagName, attrsRaw, closeBracket] = openMatch
  const attrRe = /([:@#]?[A-Za-z0-9_.:-]+)(\s*=\s*)("[^"]*"|'[^']*')|([:@#]?[A-Za-z0-9_.:-]+)/g

  let attrsHtml = ''
  let last = 0
  let m: RegExpExecArray | null
  while ((m = attrRe.exec(attrsRaw)) !== null) {
    if (m.index > last) {
      attrsHtml += escapeHtml(attrsRaw.slice(last, m.index))
    }
    if (m[1]) {
      const name = m[1]
      const eq = m[2]
      const val = m[3]
      const isDirective =
        name.startsWith(':') ||
        name.startsWith('@') ||
        name.startsWith('#') ||
        name.startsWith('v-')
      attrsHtml += wrapToken(isDirective ? 'directive' : 'attr', name)
      attrsHtml += escapeHtml(eq)
      attrsHtml += wrapToken('string', val)
    } else if (m[4]) {
      const name = m[4]
      const isDirective =
        name.startsWith(':') ||
        name.startsWith('@') ||
        name.startsWith('#') ||
        name.startsWith('v-')
      attrsHtml += wrapToken(isDirective ? 'directive' : 'attr', name)
    }
    last = attrRe.lastIndex
  }
  if (last < attrsRaw.length) {
    attrsHtml += escapeHtml(attrsRaw.slice(last))
  }

  return (
    wrapToken('punct', openBracket) +
    wrapToken('tag', tagName) +
    attrsHtml +
    wrapToken('punct', closeBracket)
  )
}

function highlightTemplate(code: string): string {
  const tplRe = /(<!--[\s\S]*?-->|<\/?[A-Za-z](?:"[^"]*"|'[^']*'|[^'">])*>|\{\{[\s\S]*?\}\})/g
  let out = ''
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tplRe.exec(code)) !== null) {
    if (match.index > lastIndex) {
      out += escapeHtml(code.slice(lastIndex, match.index))
    }
    const token = match[0]
    if (token.startsWith('<!--')) {
      out += wrapToken('comment', token)
    } else if (token.startsWith('{{')) {
      out += wrapToken('mustache', token)
    } else {
      out += highlightTagInner(token)
    }
    lastIndex = tplRe.lastIndex
  }

  if (lastIndex < code.length) {
    out += escapeHtml(code.slice(lastIndex))
  }
  return out
}

function highlightStyle(code: string): string {
  const cssRe = /(\/\*[\s\S]*?\*\/|@[a-z-]+|#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s|ms)?\b|([a-z-]+)(\s*:))/g
  let out = ''
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = cssRe.exec(code)) !== null) {
    if (match.index > lastIndex) {
      out += escapeHtml(code.slice(lastIndex, match.index))
    }
    const token = match[0]
    if (token.startsWith('/*')) {
      out += wrapToken('comment', token)
    } else if (token.startsWith('@')) {
      out += wrapToken('keyword', token)
    } else if (token.startsWith('#') || /^\d/.test(token)) {
      out += wrapToken('number', token)
    } else if (match[2]) {
      out += wrapToken('attr', match[2]) + escapeHtml(match[3])
    } else {
      out += escapeHtml(token)
    }
    lastIndex = cssRe.lastIndex
  }

  if (lastIndex < code.length) {
    out += escapeHtml(code.slice(lastIndex))
  }
  return out
}

/**
 * Lightweight, zero-CDN, XSS-safe syntax highlighter for Vue 3 SFC files.
 * Tokenizes <script>, <template>, and <style> blocks with deterministic span classes.
 */
export function highlightVueSfc(source: string): string {
  const blockRe = /(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi
  let out = ''
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = blockRe.exec(source)) !== null) {
    if (match.index > lastIndex) {
      out += highlightTemplate(source.slice(lastIndex, match.index))
    }
    const [, openTag, tagName, inner, closeTag] = match
    out += highlightTagInner(openTag)
    out += tagName.toLowerCase() === 'script' ? highlightScript(inner) : highlightStyle(inner)
    out += highlightTagInner(closeTag)
    lastIndex = blockRe.lastIndex
  }

  if (lastIndex < source.length) {
    out += highlightTemplate(source.slice(lastIndex))
  }

  // Ensure a trailing newline always occupies a visual line matching <textarea>
  return source.endsWith('\n') ? `${out} ` : out
}

export function getCursorLineColumn(source: string, offset: number): { line: number; col: number } {
  const clamped = Math.max(0, Math.min(offset, source.length))
  const before = source.slice(0, clamped)
  const lastNewline = before.lastIndexOf('\n')
  const line = before.split('\n').length
  const col = lastNewline === -1 ? clamped + 1 : clamped - lastNewline
  return { line, col }
}

export function applyTabIndent(
  code: string,
  selectionStart: number,
  selectionEnd: number,
  outdent: boolean,
  indentUnit = '  ',
): TextEditResult {
  const isMultiLine = selectionStart !== selectionEnd && code.slice(selectionStart, selectionEnd).includes('\n')

  if (!isMultiLine && !outdent) {
    return {
      code: `${code.slice(0, selectionStart)}${indentUnit}${code.slice(selectionEnd)}`,
      selectionStart: selectionStart + indentUnit.length,
      selectionEnd: selectionStart + indentUnit.length,
    }
  }

  const lineStart = code.lastIndexOf('\n', Math.max(0, selectionStart - 1)) + 1
  const nextNewline = code.indexOf('\n', selectionEnd)
  const blockEnd = nextNewline === -1 ? code.length : nextNewline
  const block = code.slice(lineStart, blockEnd)
  const lines = block.split('\n')

  let firstLineDelta = 0
  let totalDelta = 0

  const nextLines = lines.map((line, idx) => {
    if (outdent) {
      if (line.startsWith(indentUnit)) {
        if (idx === 0) firstLineDelta = -indentUnit.length
        totalDelta -= indentUnit.length
        return line.slice(indentUnit.length)
      }
      if (line.startsWith(' ')) {
        if (idx === 0) firstLineDelta = -1
        totalDelta -= 1
        return line.slice(1)
      }
      return line
    }
    if (idx === 0) firstLineDelta = indentUnit.length
    totalDelta += indentUnit.length
    return `${indentUnit}${line}`
  })

  const nextCode = `${code.slice(0, lineStart)}${nextLines.join('\n')}${code.slice(blockEnd)}`
  const nextStart = Math.max(lineStart, selectionStart + firstLineDelta)
  const nextEnd = Math.max(nextStart, selectionEnd + totalDelta)

  return {
    code: nextCode,
    selectionStart: nextStart,
    selectionEnd: nextEnd,
  }
}

export function applyAutoEnter(
  code: string,
  selectionStart: number,
  selectionEnd: number,
  indentUnit = '  ',
): TextEditResult {
  const lineStart = code.lastIndexOf('\n', Math.max(0, selectionStart - 1)) + 1
  const currentLineBefore = code.slice(lineStart, selectionStart)
  const indentMatch = currentLineBefore.match(/^(\s*)/)
  const baseIndent = indentMatch ? indentMatch[1] : ''
  const prevChar = currentLineBefore.trimEnd().slice(-1)
  const nextChar = code.slice(selectionEnd, selectionEnd + 1)

  const opensBlock = prevChar === '{' || prevChar === '[' || prevChar === '('
  const closesBlock =
    (prevChar === '{' && nextChar === '}') ||
    (prevChar === '[' && nextChar === ']') ||
    (prevChar === '(' && nextChar === ')')

  if (closesBlock) {
    const innerIndent = `${baseIndent}${indentUnit}`
    const inserted = `\n${innerIndent}\n${baseIndent}`
    const cursor = selectionStart + 1 + innerIndent.length
    return {
      code: `${code.slice(0, selectionStart)}${inserted}${code.slice(selectionEnd)}`,
      selectionStart: cursor,
      selectionEnd: cursor,
    }
  }

  const extra = opensBlock ? indentUnit : ''
  const inserted = `\n${baseIndent}${extra}`
  const cursor = selectionStart + inserted.length
  return {
    code: `${code.slice(0, selectionStart)}${inserted}${code.slice(selectionEnd)}`,
    selectionStart: cursor,
    selectionEnd: cursor,
  }
}

function isInsideTemplate(code: string, offset: number): boolean {
  const before = code.slice(0, offset)
  const lastTplOpen = before.lastIndexOf('<template')
  const lastTplClose = before.lastIndexOf('</template>')
  return lastTplOpen !== -1 && lastTplOpen > lastTplClose
}

export function toggleLineComment(
  code: string,
  selectionStart: number,
  selectionEnd: number,
): TextEditResult {
  const lineStart = code.lastIndexOf('\n', Math.max(0, selectionStart - 1)) + 1
  const nextNewline = code.indexOf('\n', selectionEnd)
  const blockEnd = nextNewline === -1 ? code.length : nextNewline
  const lines = code.slice(lineStart, blockEnd).split('\n')
  const inTemplate = isInsideTemplate(code, lineStart)

  let nextLines: string[]
  if (inTemplate) {
    const allCommented = lines.every((l) => !l.trim() || /^\s*<!--.*-->\s*$/.test(l))
    nextLines = lines.map((l) => {
      if (!l.trim()) return l
      if (allCommented) {
        return l.replace(/^(\s*)<!--\s?/, '$1').replace(/\s?-->(\s*)$/, '$1')
      }
      return l.replace(/^(\s*)(.*)$/, '$1<!-- $2 -->')
    })
  } else {
    const allCommented = lines.every((l) => !l.trim() || /^\s*\/\//.test(l))
    nextLines = lines.map((l) => {
      if (!l.trim()) return l
      if (allCommented) {
        return l.replace(/^(\s*)\/\/\s?/, '$1')
      }
      return l.replace(/^(\s*)/, '$1// ')
    })
  }

  const replaced = nextLines.join('\n')
  const nextCode = `${code.slice(0, lineStart)}${replaced}${code.slice(blockEnd)}`
  return {
    code: nextCode,
    selectionStart: lineStart,
    selectionEnd: lineStart + replaced.length,
  }
}
