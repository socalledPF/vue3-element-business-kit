import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import mdContainer from 'markdown-it-container'

export function createDemoContainerPlugin(examplesDir: string) {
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
          const sourceFile = sourceFileToken?.children?.[0]?.content?.trim() ?? ''

          if (sourceFileToken?.type === 'inline' && sourceFile) {
            const fullPath = resolve(examplesDir, `${sourceFile}.vue`)
            source = readFileSync(fullPath, 'utf-8')
          }

          const highlighted = md.render(`\`\`\`vue\n${source}\n\`\`\``)

          return `<DemoBlock path="${sourceFile}" description="${encodeURIComponent(
            description,
          )}" raw-source="${encodeURIComponent(source)}">
            <template #source>${highlighted}</template>`
        }
        return '</DemoBlock>'
      },
    })
  }
}
