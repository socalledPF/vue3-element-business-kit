import { serializeScreenSchema } from './schema-protocol'
import type { GenerateScreenSfcOptions, ScreenNodeSchema, ScreenSchema } from './types'

const BUILTIN_WIDGET_COMPONENTS: Record<string, string> = {
  'metric-card': 'ScreenMetricCard',
  'number-flip': 'ScreenNumberFlip',
  'chart-card': 'ScreenChartCard',
  'scroll-board': 'ScreenScrollBoard',
  'rank-bar': 'ScreenRankBar',
  'map-stage': 'ScreenMapStage',
  'video-wall': 'ScreenVideoWall',
  decoration: 'ScreenDecoration',
}

function safeJson(value: unknown): string {
  return JSON.stringify(value, null, 2)
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<!--/g, '<\\!--')
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function singleQuoteJs(value: string): string {
  return `'${value
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/<\/script/gi, '<\\/script')}'`
}

function shouldWrapPanel(node: ScreenNodeSchema): boolean {
  if (node.panel !== undefined) return node.panel
  return node.type === 'scroll-board' || node.type === 'rank-bar' || node.type === 'video-wall'
}

export function generateScreenSfc(
  schema: ScreenSchema,
  options: GenerateScreenSfcOptions = {},
): string {
  const mode = options.mode ?? 'renderer'
  const includeCssImports = options.includeCssImports ?? true
  const includeMockDataSources = options.includeMockDataSources ?? true

  const cleanSchema = JSON.parse(serializeScreenSchema(schema, false)) as ScreenSchema
  const hasCharts = cleanSchema.nodes.some((n) => n.type === 'chart-card')
  const dataSourceKeys = Array.from(
    new Set(cleanSchema.nodes.map((n) => n.dataSourceKey).filter((k): k is string => Boolean(k))),
  )

  const cssImports: string[] = []
  if (includeCssImports) {
    if (hasCharts) cssImports.push("import '@vebk/charts/dist/index.css'")
    cssImports.push("import '@vebk/screen/dist/index.css'")
  }

  const dataSourceBlock =
    includeMockDataSources && dataSourceKeys.length > 0
      ? `\nconst dataSources: Record<string, UseScreenDataOptions<any>> = {\n${dataSourceKeys
          .map(
            (key) =>
              `  ${JSON.stringify(key)}: {\n    pollInterval: 30000,\n    fetcher: async () => [],\n    mockData: [],\n  },`,
          )
          .join('\n')}\n}\n`
      : ''

  if (mode === 'renderer') {
    const typeImports = ['ScreenSchema']
    if (dataSourceBlock) typeImports.push('UseScreenDataOptions')
    const lines = [
      '<script setup lang="ts">',
      ...(hasCharts ? ["import * as echarts from 'echarts'"] : []),
      "import { ScreenRenderer } from '@vebk/screen'",
      `import type { ${typeImports.join(', ')} } from '@vebk/screen'`,
      ...cssImports,
      '',
      `const schema: ScreenSchema = ${safeJson(cleanSchema)}`,
      ...(dataSourceBlock ? [dataSourceBlock.trimEnd()] : []),
      '</script>',
      '',
      '<template>',
      '  <ScreenRenderer',
      '    :schema="schema"',
      ...(hasCharts ? ['    :echarts="echarts"'] : []),
      ...(dataSourceBlock ? ['    :data-sources="dataSources"'] : []),
      '    height="100vh"',
      '  />',
      '</template>',
      '',
    ]
    return lines.join('\n')
  }

  // Explicit Pro-Code component tree mode
  const layoutMode = cleanSchema.layoutMode ?? 'grid'
  const screenImports = new Set<string>(['ScreenContainer', 'ScreenHeader'])
  if (layoutMode === 'grid') screenImports.add('ScreenGrid')

  const nodePropsMap: Record<string, Record<string, unknown>> = {}
  const bodyLines: string[] = []

  for (const node of cleanSchema.nodes) {
    const wrap = shouldWrapPanel(node)
    if (wrap) screenImports.add('ScreenPanel')
    const compName = BUILTIN_WIDGET_COMPONENTS[node.type]
    if (compName) screenImports.add(compName)

    const mergedProps: Record<string, unknown> = { ...(node.props ?? {}) }
    if (node.title && mergedProps.title === undefined) mergedProps.title = node.title
    if (node.type === 'chart-card') {
      const pv = node.panelVariant ?? cleanSchema.panelVariant
      if (pv && mergedProps.variant === undefined) mergedProps.variant = pv
    }
    if (
      cleanSchema.animated !== undefined &&
      mergedProps.animated === undefined &&
      (node.type === 'chart-card' || node.type === 'decoration')
    ) {
      mergedProps.animated = cleanSchema.animated
    }
    nodePropsMap[node.id] = mergedProps

    const itemStyle =
      layoutMode === 'canvas'
        ? `position: absolute; left: ${node.rect?.x ?? 0}px; top: ${node.rect?.y ?? 0}px; width: ${node.rect?.w ?? 420}px; height: ${node.rect?.h ?? 240}px; z-index: ${node.rect?.zIndex ?? 1}`
        : `grid-column: span ${node.grid?.colSpan ?? 8}; grid-row: span ${node.grid?.rowSpan ?? 1}`

    const extraBinds: string[] = []
    if (node.type === 'chart-card' && hasCharts) extraBinds.push(':echarts="echarts"')
    if (node.dataSourceKey && dataSourceBlock) {
      extraBinds.push(`:data-source="dataSources[${singleQuoteJs(node.dataSourceKey)}]"`)
    }
    const extraAttrStr = extraBinds.length > 0 ? ` ${extraBinds.join(' ')}` : ''
    const widgetTag = compName
      ? `<${compName} v-bind="nodeProps[${singleQuoteJs(node.id)}]"${extraAttrStr} />`
      : `<!-- Custom widget: ${escapeAttr(node.type)} -->\n            <div class="vebk-screen-renderer__unknown">${escapeAttr(node.title || node.type)}</div>`

    bodyLines.push(`        <div class="vebk-screen-renderer__item" style="${itemStyle}">`)
    if (wrap) {
      const pv = node.panelVariant ?? cleanSchema.panelVariant ?? 'tech'
      const animAttr = cleanSchema.animated ? ' :animated="true"' : ''
      const titleAttr = node.title ? ` title="${escapeAttr(node.title)}"` : ''
      bodyLines.push(`          <ScreenPanel${titleAttr} variant="${escapeAttr(pv)}"${animAttr}>`)
      bodyLines.push(`            ${widgetTag}`)
      bodyLines.push('          </ScreenPanel>')
    } else {
      bodyLines.push(`          ${widgetTag}`)
    }
    bodyLines.push('        </div>')
  }

  const themeTokensBind = cleanSchema.themeTokens ? '\n    :theme-tokens="themeTokens"' : ''
  const headerSubAttr = cleanSchema.subtitle ? `\n        subtitle="${escapeAttr(cleanSchema.subtitle)}"` : ''
  const headerAnimAttr = cleanSchema.animated ? '\n        :animated="true"' : ''
  const stageOpen =
    layoutMode === 'canvas'
      ? '      <div class="vebk-screen-renderer__canvas">'
      : `      <ScreenGrid :columns="${cleanSchema.gridColumns ?? 24}" :gap="${cleanSchema.gridGap ?? 14}">`
  const stageClose = layoutMode === 'canvas' ? '      </div>' : '      </ScreenGrid>'

  const scriptLines = [
    '<script setup lang="ts">',
    ...(hasCharts ? ["import * as echarts from 'echarts'"] : []),
    `import {\n  ${Array.from(screenImports).sort().join(',\n  ')},\n} from '@vebk/screen'`,
    ...(dataSourceBlock ? ["import type { UseScreenDataOptions } from '@vebk/screen'"] : []),
    ...cssImports,
    '',
    ...(cleanSchema.themeTokens
      ? [`const themeTokens: Record<string, string> = ${safeJson(cleanSchema.themeTokens)}`, '']
      : []),
    `const nodeProps: Record<string, Record<string, any>> = ${safeJson(nodePropsMap)}`,
    ...(dataSourceBlock ? [dataSourceBlock.trimEnd()] : []),
    '</script>',
    '',
    '<template>',
    '  <ScreenContainer',
    `    :design-width="${cleanSchema.designWidth ?? 1920}"`,
    `    :design-height="${cleanSchema.designHeight ?? 1080}"`,
    `    mode="${escapeAttr(cleanSchema.scaleMode ?? 'responsive')}"`,
    `    theme="${escapeAttr(cleanSchema.theme ?? 'cyber-dark')}"${themeTokensBind}`,
    '    height="100vh"',
    '  >',
    '    <template #default="{ toggleFullscreen }">',
    '      <ScreenHeader',
    `        title="${escapeAttr(cleanSchema.title)}"${headerSubAttr}`,
    `        variant="${escapeAttr(cleanSchema.headerVariant ?? 'tech')}"${headerAnimAttr}`,
    '        @fullscreen="toggleFullscreen"',
    '      />',
    '',
    stageOpen,
    ...bodyLines,
    stageClose,
    '    </template>',
    '  </ScreenContainer>',
    '</template>',
    '',
  ]

  return scriptLines.join('\n')
}
