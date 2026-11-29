import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, relative, resolve } from 'node:path'
import mdContainer from 'markdown-it-container'

const SAFE_DEMO_PATH_RE = /^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/

function computeSafeFence(source: string): string {
  let maxRun = 2
  const matches = source.match(/`+/g)
  if (matches) {
    for (const run of matches) {
      if (run.length > maxRun) maxRun = run.length
    }
  }
  return '`'.repeat(maxRun + 1)
}

export function createDemoContainerPlugin(examplesDir: string) {
  const normalizedBase = resolve(examplesDir)

  return (md: any) => {
    md.use(mdContainer as any, 'demo', {
      validate(params: string) {
        return Boolean(params.trim().match(/^demo\s*(.*)$/))
      },
      render(tokens: any[], idx: number) {
        const m = tokens[idx].info.trim().match(/^demo\s*(.*)$/)
        if (tokens[idx].nesting === 1) {
          const description = m && m.length > 1 ? m[1] : ''
          const sourceFileToken = tokens[idx + 2]
          let source = ''
          const rawSourceFile = sourceFileToken?.children?.[0]?.content?.trim() ?? ''
          const isValidPath = SAFE_DEMO_PATH_RE.test(rawSourceFile)
          const safePath = isValidPath ? rawSourceFile : ''

          if (sourceFileToken?.type === 'inline' && safePath) {
            const fullPath = resolve(normalizedBase, `${safePath}.vue`)
            const rel = relative(normalizedBase, fullPath)
            if (!rel.startsWith('..') && !isAbsolute(rel) && existsSync(fullPath)) {
              try {
                source = readFileSync(fullPath, 'utf-8')
              } catch {
                source = `<!-- Failed to load example: ${safePath} -->`
              }
            }
          }

          const fence = computeSafeFence(source)
          const highlighted = md.render(`${fence}vue\n${source}\n${fence}`)

          return `<DemoBlock path="${encodeURIComponent(safePath)}" description="${encodeURIComponent(
            description,
          )}" raw-source="${encodeURIComponent(source)}">
            <template #source>${highlighted}</template>`
        }
        return '</DemoBlock>'
      },
    })
  }
}
