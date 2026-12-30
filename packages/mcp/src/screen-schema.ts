export type McpScreenTheme = 'cyber-dark' | 'ops-graphite' | 'executive-light'
export type McpScreenScaleMode = 'fit' | 'fill' | 'scroll-y' | 'responsive'
export type McpScreenLayoutMode = 'grid' | 'canvas'

export type McpScreenHeaderVariant =
  | 'tech'
  | 'bordered'
  | 'minimal'
  | 'cyber-wing'
  | 'arc-horizon'
  | 'mecha-bracket'
  | 'command-ribbon'
  | 'pulse-wave'
  | 'holo-crest'

export type McpScreenPanelVariant =
  | 'tech'
  | 'glass'
  | 'clean'
  | 'chamfer-hud'
  | 'title-notch'
  | 'scan-beam'
  | 'cyber-corners'
  | 'grid-blueprint'
  | 'executive-ridge'

export type McpScreenIndustry =
  | 'auto'
  | 'smart-energy'
  | 'smart-manufacturing'
  | 'financial-risk'
  | 'cloud-ops'
  | 'executive-bi'
  | 'smart-park'

export interface McpScreenNodeSchema {
  id: string
  type: string
  title?: string
  grid?: { colSpan: number; rowSpan?: number }
  rect?: { x: number; y: number; w: number; h: number; zIndex?: number }
  props?: Record<string, any>
  dataSourceKey?: string
  panel?: boolean
  panelVariant?: McpScreenPanelVariant
  slot?: string
  locked?: boolean
  groupId?: string
}

export interface McpScreenSchema {
  id: string
  title: string
  subtitle?: string
  designWidth?: number
  designHeight?: number
  scaleMode?: McpScreenScaleMode
  theme?: McpScreenTheme
  themeTokens?: Record<string, string>
  headerVariant?: McpScreenHeaderVariant
  panelVariant?: McpScreenPanelVariant
  animated?: boolean
  layoutMode?: McpScreenLayoutMode
  gridColumns?: number
  gridGap?: number
  gridRowTemplate?: string
  initialFilters?: Record<string, any>
  nodes: McpScreenNodeSchema[]
}

export interface GenerateScreenSchemaParams {
  prompt: string
  title?: string
  industry?: McpScreenIndustry
  theme?: McpScreenTheme
  layoutMode?: McpScreenLayoutMode
  headerVariant?: McpScreenHeaderVariant
  panelVariant?: McpScreenPanelVariant
  animated?: boolean
  includeDecorations?: boolean
}

export interface GeneratedScreenSchemaResult {
  industry: Exclude<McpScreenIndustry, 'auto'>
  schema: McpScreenSchema
  json: string
  studioImportTip: string
  validationSummary: {
    valid: boolean
    nodeCount: number
    errors: string[]
    warnings: string[]
  }
}

export interface McpScreenSchemaValidationResult {
  valid: boolean
  errors: string[]
  warnings: string[]
  strippedUnsafeKeys: string[]
  schema?: McpScreenSchema
  serializedJson?: string
}

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

const VALID_THEMES: readonly McpScreenTheme[] = ['cyber-dark', 'ops-graphite', 'executive-light']
const VALID_SCALE_MODES: readonly McpScreenScaleMode[] = ['fit', 'fill', 'scroll-y', 'responsive']
const VALID_LAYOUT_MODES: readonly McpScreenLayoutMode[] = ['grid', 'canvas']

const VALID_HEADER_VARIANTS: readonly McpScreenHeaderVariant[] = [
  'tech',
  'bordered',
  'minimal',
  'cyber-wing',
  'arc-horizon',
  'mecha-bracket',
  'command-ribbon',
  'pulse-wave',
  'holo-crest',
]

const VALID_PANEL_VARIANTS: readonly McpScreenPanelVariant[] = [
  'tech',
  'glass',
  'clean',
  'chamfer-hud',
  'title-notch',
  'scan-beam',
  'cyber-corners',
  'grid-blueprint',
  'executive-ridge',
]

const BUILTIN_WIDGET_TYPES = new Set([
  'metric-card',
  'number-flip',
  'chart-card',
  'scroll-board',
  'rank-bar',
  'map-stage',
  'video-wall',
  'decoration',
])

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function collectUnsafeKeyPaths(value: unknown, prefix: string, out: string[], depth = 0): void {
  if (depth > 12 || value === null || typeof value !== 'object') return
  if (Array.isArray(value)) {
    value.forEach((item, idx) => collectUnsafeKeyPaths(item, `${prefix}[${idx}]`, out, depth + 1))
    return
  }
  for (const key of Object.keys(value)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (UNSAFE_KEYS.has(key)) {
      out.push(path)
      continue
    }
    collectUnsafeKeyPaths((value as Record<string, unknown>)[key], path, out, depth + 1)
  }
}

function cloneSafePlain(value: unknown, depth = 0): any {
  if (depth > 12 || value === null || value === undefined || typeof value !== 'object') {
    return value
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneSafePlain(item, depth + 1))
  }
  const out: Record<string, any> = {}
  for (const [k, v] of Object.entries(value)) {
    if (UNSAFE_KEYS.has(k)) continue
    out[k] = cloneSafePlain(v, depth + 1)
  }
  return out
}

function sanitizeThemeTokens(
  input: unknown,
  warnings: string[],
): Record<string, string> | undefined {
  if (!isRecord(input)) return undefined
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(input)) {
    if (UNSAFE_KEYS.has(k)) continue
    if (!k.startsWith('--vebk-screen-')) {
      warnings.push(`Ignored non-screen CSS token "${k}" (must start with --vebk-screen-)`)
      continue
    }
    if (typeof v === 'string' && v.trim()) {
      out[k] = v.trim()
    }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

export function validateScreenSchemaForMcp(input: unknown): McpScreenSchemaValidationResult {
  const errors: string[] = []
  const warnings: string[] = []
  const strippedUnsafeKeys: string[] = []

  let rawObj: unknown = input
  if (typeof input === 'string') {
    if (!input.trim()) {
      return {
        valid: false,
        errors: ['Input JSON string must not be empty'],
        warnings,
        strippedUnsafeKeys,
      }
    }
    try {
      rawObj = JSON.parse(input)
    } catch (err) {
      return {
        valid: false,
        errors: [`JSON parse failed: ${err instanceof Error ? err.message : String(err)}`],
        warnings,
        strippedUnsafeKeys,
      }
    }
  }

  if (!isRecord(rawObj)) {
    return {
      valid: false,
      errors: ['Schema root must be a JSON object'],
      warnings,
      strippedUnsafeKeys,
    }
  }

  collectUnsafeKeyPaths(rawObj, '', strippedUnsafeKeys)
  if (strippedUnsafeKeys.length > 0) {
    warnings.push(`Stripped unsafe prototype-chain keys: ${strippedUnsafeKeys.join(', ')}`)
  }

  if (typeof rawObj.id !== 'string' || !rawObj.id.trim()) {
    errors.push('Missing valid root id (non-empty string required)')
  }
  if (typeof rawObj.title !== 'string' || !rawObj.title.trim()) {
    errors.push('Missing valid root title (non-empty string required)')
  }
  if (!Array.isArray(rawObj.nodes)) {
    errors.push('nodes must be an array')
  }

  if (rawObj.theme !== undefined && !VALID_THEMES.includes(rawObj.theme)) {
    errors.push(`Invalid theme "${String(rawObj.theme)}"`)
  }
  if (rawObj.themeTokens !== undefined && !isRecord(rawObj.themeTokens)) {
    errors.push('themeTokens must be a plain object mapping --vebk-screen-* tokens')
  }
  if (rawObj.scaleMode !== undefined && !VALID_SCALE_MODES.includes(rawObj.scaleMode)) {
    errors.push(`Invalid scaleMode "${String(rawObj.scaleMode)}"`)
  }
  if (rawObj.headerVariant !== undefined && !VALID_HEADER_VARIANTS.includes(rawObj.headerVariant)) {
    errors.push(`Invalid headerVariant "${String(rawObj.headerVariant)}"`)
  }
  if (rawObj.panelVariant !== undefined && !VALID_PANEL_VARIANTS.includes(rawObj.panelVariant)) {
    errors.push(`Invalid panelVariant "${String(rawObj.panelVariant)}"`)
  }
  if (rawObj.animated !== undefined && typeof rawObj.animated !== 'boolean') {
    errors.push('animated must be a boolean')
  }
  if (rawObj.layoutMode !== undefined && !VALID_LAYOUT_MODES.includes(rawObj.layoutMode)) {
    errors.push(`Invalid layoutMode "${String(rawObj.layoutMode)}"`)
  }
  if (
    rawObj.designWidth !== undefined &&
    (typeof rawObj.designWidth !== 'number' || !Number.isFinite(rawObj.designWidth) || rawObj.designWidth <= 0)
  ) {
    errors.push('designWidth must be a positive number')
  }
  if (
    rawObj.designHeight !== undefined &&
    (typeof rawObj.designHeight !== 'number' || !Number.isFinite(rawObj.designHeight) || rawObj.designHeight <= 0)
  ) {
    errors.push('designHeight must be a positive number')
  }
  if (
    rawObj.gridColumns !== undefined &&
    (typeof rawObj.gridColumns !== 'number' || rawObj.gridColumns < 1 || rawObj.gridColumns > 48)
  ) {
    errors.push('gridColumns must be a number between 1 and 48')
  }
  if (rawObj.gridGap !== undefined && (typeof rawObj.gridGap !== 'number' || rawObj.gridGap < 0)) {
    errors.push('gridGap must be a non-negative number')
  }

  const seenIds = new Set<string>()
  const normalizedNodes: McpScreenNodeSchema[] = []

  if (Array.isArray(rawObj.nodes)) {
    rawObj.nodes.forEach((rawNode, index) => {
      if (!isRecord(rawNode)) {
        errors.push(`nodes[${index}] must be an object`)
        return
      }
      if (typeof rawNode.id !== 'string' || !rawNode.id.trim()) {
        errors.push(`nodes[${index}].id must be a non-empty string`)
      } else if (seenIds.has(rawNode.id)) {
        errors.push(`Duplicate node id "${rawNode.id}" at nodes[${index}]`)
      } else {
        seenIds.add(rawNode.id)
      }

      if (typeof rawNode.type !== 'string' || !rawNode.type.trim()) {
        errors.push(`nodes[${index}].type must be a non-empty string`)
      } else if (!BUILTIN_WIDGET_TYPES.has(rawNode.type)) {
        warnings.push(
          `nodes[${index}] uses custom widget type "${rawNode.type}" (register via registerScreenWidget() before mounting)`,
        )
      }

      if (rawNode.grid !== undefined) {
        if (!isRecord(rawNode.grid) || typeof rawNode.grid.colSpan !== 'number' || rawNode.grid.colSpan < 1) {
          errors.push(`nodes[${index}].grid.colSpan must be >= 1`)
        }
      }
      if (rawNode.rect !== undefined) {
        const r = rawNode.rect
        if (
          !isRecord(r) ||
          typeof r.x !== 'number' ||
          typeof r.y !== 'number' ||
          typeof r.w !== 'number' ||
          typeof r.h !== 'number' ||
          r.w <= 0 ||
          r.h <= 0
        ) {
          errors.push(`nodes[${index}].rect requires valid x, y, w(>0), h(>0)`)
        }
      }
      if (rawNode.props !== undefined && !isRecord(rawNode.props)) {
        errors.push(`nodes[${index}].props must be a plain object`)
      }
      if (rawNode.panelVariant !== undefined && !VALID_PANEL_VARIANTS.includes(rawNode.panelVariant)) {
        errors.push(`nodes[${index}].panelVariant "${String(rawNode.panelVariant)}" is invalid`)
      }
      if (rawNode.locked !== undefined && typeof rawNode.locked !== 'boolean') {
        errors.push(`nodes[${index}].locked must be a boolean`)
      }
      if (rawNode.groupId !== undefined && typeof rawNode.groupId !== 'string') {
        errors.push(`nodes[${index}].groupId must be a string`)
      }

      const cleanNode: McpScreenNodeSchema = {
        id: String(rawNode.id ?? ''),
        type: String(rawNode.type ?? ''),
      }
      if (rawNode.title !== undefined) cleanNode.title = String(rawNode.title)
      if (isRecord(rawNode.grid)) {
        cleanNode.grid = {
          colSpan: Math.max(1, Math.round(rawNode.grid.colSpan)),
          ...(rawNode.grid.rowSpan !== undefined
            ? { rowSpan: Math.max(1, Math.round(rawNode.grid.rowSpan)) }
            : {}),
        }
      }
      if (isRecord(rawNode.rect)) {
        cleanNode.rect = {
          x: Math.round(rawNode.rect.x),
          y: Math.round(rawNode.rect.y),
          w: Math.max(80, Math.round(rawNode.rect.w)),
          h: Math.max(60, Math.round(rawNode.rect.h)),
          ...(rawNode.rect.zIndex !== undefined ? { zIndex: Math.round(rawNode.rect.zIndex) } : {}),
        }
      }
      if (isRecord(rawNode.props)) {
        const cleanProps = cloneSafePlain(rawNode.props)
        if (Object.keys(cleanProps).length > 0) cleanNode.props = cleanProps
      }
      if (rawNode.dataSourceKey) cleanNode.dataSourceKey = String(rawNode.dataSourceKey)
      if (rawNode.panel !== undefined) cleanNode.panel = Boolean(rawNode.panel)
      if (rawNode.panelVariant) cleanNode.panelVariant = rawNode.panelVariant
      if (rawNode.slot) cleanNode.slot = String(rawNode.slot)
      if (rawNode.locked === true) cleanNode.locked = true
      if (typeof rawNode.groupId === 'string' && rawNode.groupId.trim()) {
        cleanNode.groupId = rawNode.groupId.trim()
      }
      normalizedNodes.push(cleanNode)
    })
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings, strippedUnsafeKeys }
  }

  const cleanTokens = sanitizeThemeTokens(rawObj.themeTokens, warnings)
  const schema: McpScreenSchema = {
    id: rawObj.id.trim(),
    title: rawObj.title.trim(),
    ...(typeof rawObj.subtitle === 'string' && rawObj.subtitle ? { subtitle: rawObj.subtitle } : {}),
    designWidth: rawObj.designWidth ?? 1920,
    designHeight: rawObj.designHeight ?? 1080,
    scaleMode: rawObj.scaleMode ?? 'responsive',
    theme: rawObj.theme ?? 'cyber-dark',
    ...(cleanTokens ? { themeTokens: cleanTokens } : {}),
    headerVariant: rawObj.headerVariant ?? 'tech',
    ...(rawObj.panelVariant ? { panelVariant: rawObj.panelVariant } : {}),
    ...(typeof rawObj.animated === 'boolean' ? { animated: rawObj.animated } : {}),
    layoutMode: rawObj.layoutMode ?? 'grid',
    gridColumns: rawObj.gridColumns ?? 24,
    gridGap: rawObj.gridGap ?? 14,
    ...(typeof rawObj.gridRowTemplate === 'string' && rawObj.gridRowTemplate
      ? { gridRowTemplate: rawObj.gridRowTemplate }
      : {}),
    ...(isRecord(rawObj.initialFilters) && Object.keys(rawObj.initialFilters).length > 0
      ? { initialFilters: cloneSafePlain(rawObj.initialFilters) }
      : {}),
    nodes: normalizedNodes,
  }

  return {
    valid: true,
    errors: [],
    warnings,
    strippedUnsafeKeys,
    schema,
    serializedJson: JSON.stringify(schema, null, 2),
  }
}

interface DomainBlueprint {
  id: Exclude<McpScreenIndustry, 'auto'>
  defaultTitle: string
  subtitle: string
  defaultTheme: McpScreenTheme
  defaultHeader: McpScreenHeaderVariant
  defaultPanel: McpScreenPanelVariant
  sectionTitle: string
  sectionCode: string
  badgeTitle: string
  badgeSub: string
  linkageDimension: string
  kpis: Array<{
    id: string
    title: string
    value: number
    unit: string
    decimals: number
    trend: number
    trendLabel: string
    severity: 'normal' | 'success' | 'warning' | 'danger'
    reverseTrendColor?: boolean
    sparkline: number[]
  }>
  rankTitle: string
  rankUnit: string
  rankItems: Array<{ id: string; label: string; value: number }>
  alertTitle: string
  alertColumns: Array<{ prop: string; label: string; width?: number; badge?: boolean }>
  alertData: Array<Record<string, string>>
  chartTitle: string
  chartCategories: string[]
  chartSeriesName: string
  chartSeriesData: number[]
  mapTitle: string
  mapPoints: Array<{ id: string; label: string; x: number; y: number; value: string; severity: string }>
}

const DOMAIN_BLUEPRINTS: Record<Exclude<McpScreenIndustry, 'auto'>, DomainBlueprint> = {
  'smart-energy': {
    id: 'smart-energy',
    defaultTitle: '智慧能源与零碳微网调度中心',
    subtitle: 'SMART ENERGY & MICROGRID IOC',
    defaultTheme: 'cyber-dark',
    defaultHeader: 'cyber-wing',
    defaultPanel: 'chamfer-hud',
    sectionTitle: '风光储一体化调度与绿电消纳态势',
    sectionCode: 'ENERGY-01',
    badgeTitle: 'SCADA 实时遥测',
    badgeSub: '50.00Hz',
    linkageDimension: 'station',
    kpis: [
      { id: 'kpi-gen', title: '今日总发电量', value: 486.4, unit: 'MWh', decimals: 1, trend: 11.6, trendLabel: '同比', severity: 'success', sparkline: [320, 358, 392, 424, 458, 486] },
      { id: 'kpi-green', title: '绿电消纳占比', value: 76.8, unit: '%', decimals: 1, trend: 4.3, trendLabel: '较昨日', severity: 'normal', sparkline: [68, 70, 72, 74, 75, 76.8] },
      { id: 'kpi-soc', title: '储能集群 SOC', value: 84.2, unit: '%', decimals: 1, trend: 2.1, trendLabel: '充电中', severity: 'normal', sparkline: [72, 75, 78, 80, 82, 84.2] },
      { id: 'kpi-co2', title: '累计减排二氧化碳', value: 318.6, unit: '吨', decimals: 1, trend: 9.4, trendLabel: '月度', severity: 'success', sparkline: [210, 232, 256, 278, 298, 318.6] },
    ],
    rankTitle: '场站实时出力排行',
    rankUnit: 'MW',
    rankItems: [
      { id: 'pv-north', label: '北区屋顶光伏一期', value: 142.6 },
      { id: 'wind-east', label: '东海分布式风电', value: 118.4 },
      { id: 'bess-central', label: '中心储能电站', value: 96.2 },
      { id: 'pv-south', label: '南区车棚光伏', value: 68.5 },
    ],
    alertTitle: '并网保护与设备告警流',
    alertColumns: [
      { prop: 'time', label: '时间', width: 76 },
      { prop: 'station', label: '场站事件' },
      { prop: 'level', label: '级别', width: 68, badge: true },
    ],
    alertData: [
      { time: '14:22:08', station: '南区 2# 逆变器散热偏高', level: '告警' },
      { time: '14:19:41', station: '中心储能 BMS 均衡完成', level: '正常' },
      { time: '14:15:03', station: '东海风电 04 机组并网运行', level: '正常' },
      { time: '14:09:50', station: '北区并网点无功轻微波动', level: 'P2' },
    ],
    chartTitle: '24 小时绿电出力趋势',
    chartCategories: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'],
    chartSeriesName: '绿电出力(MW)',
    chartSeriesData: [128, 116, 265, 438, 396, 212],
    mapTitle: '区域微网场站空间态势',
    mapPoints: [
      { id: 'pv-north', label: '北区光伏', x: 30, y: 28, value: '142.6 MW', severity: 'success' },
      { id: 'wind-east', label: '东海风电', x: 74, y: 36, value: '118.4 MW', severity: 'normal' },
      { id: 'bess-central', label: '中心储能', x: 50, y: 56, value: '84.2% SOC', severity: 'success' },
      { id: 'sub-south', label: '南区升压站', x: 64, y: 74, value: '温度偏高', severity: 'warning' },
    ],
  },
  'smart-manufacturing': {
    id: 'smart-manufacturing',
    defaultTitle: '智能制造数字化产线智控中心',
    subtitle: 'MES & OEE MANUFACTURING CONTROL TOWER',
    defaultTheme: 'ops-graphite',
    defaultHeader: 'mecha-bracket',
    defaultPanel: 'grid-blueprint',
    sectionTitle: '产线 OEE、一次良率与安灯异常全景',
    sectionCode: 'MES-01',
    badgeTitle: 'PLC 采集链路',
    badgeSub: '20ms',
    linkageDimension: 'workshop',
    kpis: [
      { id: 'kpi-oee', title: '综合设备效率 OEE', value: 89.4, unit: '%', decimals: 1, trend: 2.8, trendLabel: '环比', severity: 'success', sparkline: [84, 85.6, 86.4, 87.9, 88.5, 89.4] },
      { id: 'kpi-yield', title: '当日一次良品率', value: 99.18, unit: '%', decimals: 2, trend: 0.35, trendLabel: '质量目标', severity: 'success', sparkline: [98.7, 98.82, 98.9, 99.02, 99.1, 99.18] },
      { id: 'kpi-takt', title: '产线平均节拍', value: 42.5, unit: '秒/件', decimals: 1, trend: -3.2, trendLabel: '提速', severity: 'normal', reverseTrendColor: true, sparkline: [46, 45.2, 44.5, 43.8, 43.1, 42.5] },
      { id: 'kpi-output', title: '当日完工产量', value: 12840, unit: '件', decimals: 0, trend: 6.4, trendLabel: '计划达成', severity: 'normal', sparkline: [8400, 9320, 10180, 11050, 11980, 12840] },
    ],
    rankTitle: '车间产能达成排行',
    rankUnit: '%',
    rankItems: [
      { id: 'ws-1', label: '精密冲压一车间', value: 96.4 },
      { id: 'ws-2', label: '智能焊装二车间', value: 93.8 },
      { id: 'ws-3', label: '柔性总装三车间', value: 91.2 },
      { id: 'ws-4', label: '环保涂装四车间', value: 88.5 },
    ],
    alertTitle: 'Andon 安灯异常与质检流',
    alertColumns: [
      { prop: 'time', label: '时间', width: 76 },
      { prop: 'event', label: '工位异常事件' },
      { prop: 'level', label: '状态', width: 68, badge: true },
    ],
    alertData: [
      { time: '14:26:12', event: '焊装 B2-07 冷却水流量低于阈值', level: 'P1' },
      { time: '14:21:05', event: '总装 C3-02 AGV 补料延迟 90s', level: '告警' },
      { time: '14:16:40', event: '冲压 A1-04 模具温度巡检正常', level: '正常' },
      { time: '14:11:19', event: 'AOI 质检口视觉校准完成', level: '正常' },
    ],
    chartTitle: '班次完工产能趋势',
    chartCategories: ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00'],
    chartSeriesName: '完工数(件)',
    chartSeriesData: [1820, 2140, 2060, 2290, 2310, 2220],
    mapTitle: '工厂产线工位态势图',
    mapPoints: [
      { id: 'ws-1', label: '冲压 A1', x: 25, y: 34, value: 'OEE 92%', severity: 'success' },
      { id: 'ws-2', label: '焊装 B2', x: 54, y: 40, value: '冷却预警', severity: 'warning' },
      { id: 'ws-3', label: '总装 C3', x: 76, y: 58, value: '正常运行', severity: 'success' },
    ],
  },
  'financial-risk': {
    id: 'financial-risk',
    defaultTitle: '金融风控与反欺诈实时监控大厅',
    subtitle: 'REAL-TIME TRANSACTION RISK & ANTI-FRAUD COMMAND CENTER',
    defaultTheme: 'executive-light',
    defaultHeader: 'command-ribbon',
    defaultPanel: 'executive-ridge',
    sectionTitle: '全渠道实时清算与反欺诈规则态势',
    sectionCode: 'RISK-01',
    badgeTitle: '风控引擎 P99',
    badgeSub: '8.4ms',
    linkageDimension: 'channel',
    kpis: [
      { id: 'kpi-gmv', title: '今日清算交易总额', value: 186.42, unit: '亿元', decimals: 2, trend: 12.4, trendLabel: '同比', severity: 'normal', sparkline: [132, 145, 156, 168, 177, 186.4] },
      { id: 'kpi-blocked', title: '拦截高危交易', value: 412, unit: '笔', decimals: 0, trend: -16.8, trendLabel: '较昨日', severity: 'danger', reverseTrendColor: true, sparkline: [520, 495, 470, 452, 430, 412] },
      { id: 'kpi-latency', title: '规则平均耗时', value: 6.2, unit: 'ms', decimals: 1, trend: -11.4, trendLabel: '优化', severity: 'success', reverseTrendColor: true, sparkline: [7.8, 7.4, 7.0, 6.7, 6.4, 6.2] },
      { id: 'kpi-precision', title: '反欺诈精准率', value: 99.45, unit: '%', decimals: 2, trend: 0.28, trendLabel: '模型 v4.2', severity: 'success', sparkline: [99.1, 99.18, 99.25, 99.32, 99.4, 99.45] },
    ],
    rankTitle: '渠道风险命中排行',
    rankUnit: '笔',
    rankItems: [
      { id: 'ch-mobile', label: '手机银行快捷支付', value: 158 },
      { id: 'ch-cross', label: '跨境收单通道', value: 112 },
      { id: 'ch-api', label: '企业 OpenAPI 代付', value: 69 },
      { id: 'ch-pos', label: '线下商户 POS 聚合', value: 46 },
    ],
    alertTitle: '高危交易拦截实时流水',
    alertColumns: [
      { prop: 'time', label: '时间', width: 76 },
      { prop: 'rule', label: '命中风控规则' },
      { prop: 'action', label: '处置', width: 68, badge: true },
    ],
    alertData: [
      { time: '14:28:11', rule: '异地设备高频大额试探', action: '高危' },
      { time: '14:25:44', rule: '疑似撞库代理 IP 批量下单', action: '高危' },
      { time: '14:22:19', rule: '跨境卡 BIN 异常短时连刷', action: '告警' },
      { time: '14:18:02', rule: '白名单账户二次核验放行', action: '正常' },
    ],
    chartTitle: '交易吞吐 (TPS) 实时曲线',
    chartCategories: ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00'],
    chartSeriesName: '交易吞吐(TPS)',
    chartSeriesData: [12400, 16800, 18950, 15200, 17400, 19620],
    mapTitle: '风险交易地域态势分布',
    mapPoints: [
      { id: 'sh', label: '华东清算中心', x: 74, y: 54, value: '142 笔', severity: 'normal' },
      { id: 'sz', label: '华南跨境枢纽', x: 68, y: 78, value: '118 笔', severity: 'warning' },
      { id: 'cd', label: '西南监测节点', x: 38, y: 62, value: '高危聚集', severity: 'danger' },
    ],
  },
  'cloud-ops': {
    id: 'cloud-ops',
    defaultTitle: '云原生集群 7x24 运维监控指挥舱',
    subtitle: 'SRE & CLOUD OBSERVABILITY COMMAND CENTER',
    defaultTheme: 'ops-graphite',
    defaultHeader: 'pulse-wave',
    defaultPanel: 'scan-beam',
    sectionTitle: '核心链路 SLA、吞吐延迟与异常告警总览',
    sectionCode: 'SRE-01',
    badgeTitle: 'Prometheus 遥测',
    badgeSub: '99.98%',
    linkageDimension: 'cluster',
    kpis: [
      { id: 'kpi-qps', title: '全站实时 QPS', value: 64280, unit: 'req/s', decimals: 0, trend: 9.2, trendLabel: '环比', severity: 'normal', sparkline: [48000, 52000, 55800, 59400, 61900, 64280] },
      { id: 'kpi-p99', title: '核心网关 P99', value: 24.6, unit: 'ms', decimals: 1, trend: -8.5, trendLabel: '优化', severity: 'success', reverseTrendColor: true, sparkline: [31, 29.4, 28, 26.8, 25.5, 24.6] },
      { id: 'kpi-sla', title: '可用性 SLA', value: 99.98, unit: '%', decimals: 2, trend: 0.02, trendLabel: '达标', severity: 'success', sparkline: [99.92, 99.94, 99.95, 99.96, 99.97, 99.98] },
      { id: 'kpi-alerts', title: '活跃 P1 告警', value: 2, unit: '条', decimals: 0, trend: -33.3, trendLabel: '较昨日', severity: 'warning', reverseTrendColor: true, sparkline: [6, 5, 4, 4, 3, 2] },
    ],
    rankTitle: '微服务集群负载排行',
    rankUnit: '%',
    rankItems: [
      { id: 'cn-east', label: '华东核心 K8s 集群', value: 78.4 },
      { id: 'cn-north', label: '华北异地容灾集群', value: 66.2 },
      { id: 'cn-south', label: '华南边缘接入集群', value: 58.9 },
      { id: 'ap-sg', label: '海外新加坡节点', value: 44.5 },
    ],
    alertTitle: '实时故障与自愈事件流',
    alertColumns: [
      { prop: 'time', label: '时间', width: 76 },
      { prop: 'msg', label: '告警内容' },
      { prop: 'level', label: '级别', width: 68, badge: true },
    ],
    alertData: [
      { time: '14:27:05', msg: '订单缓存 Redis 分片连接数偏高', level: 'P1' },
      { time: '14:23:18', msg: '华北网关自动扩容至 24 Pod', level: '正常' },
      { time: '14:19:44', msg: '支付回调链路 P99 瞬时抖动', level: '告警' },
      { time: '14:14:10', msg: '日志归档任务执行完成', level: '正常' },
    ],
    chartTitle: '全站吞吐量与响应时序',
    chartCategories: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'],
    chartSeriesName: 'QPS (req/s)',
    chartSeriesData: [24800, 19600, 44200, 61800, 64280, 52400],
    mapTitle: '全球算力集群节点态势',
    mapPoints: [
      { id: 'cn-east', label: '上海可用区', x: 74, y: 52, value: '78% 负载', severity: 'success' },
      { id: 'cn-north', label: '北京可用区', x: 64, y: 30, value: '66% 负载', severity: 'normal' },
      { id: 'cn-south', label: '深圳可用区', x: 68, y: 76, value: '缓存告警', severity: 'warning' },
    ],
  },
  'smart-park': {
    id: 'smart-park',
    defaultTitle: '智慧园区 IOC 综合运营指挥舱',
    subtitle: 'SMART CAMPUS IOC INTEGRATED OPERATIONS',
    defaultTheme: 'cyber-dark',
    defaultHeader: 'holo-crest',
    defaultPanel: 'title-notch',
    sectionTitle: '园区安防态势、能耗负荷与空间调度总览',
    sectionCode: 'IOC-01',
    badgeTitle: '物联中台在线',
    badgeSub: '12ms',
    linkageDimension: 'zone',
    kpis: [
      { id: 'kpi-people', title: '在园实时人数', value: 8420, unit: '人', decimals: 0, trend: 5.6, trendLabel: '环比', severity: 'normal', sparkline: [5200, 6400, 7200, 7800, 8150, 8420] },
      { id: 'kpi-power', title: '园区实时负荷', value: 642.8, unit: 'kW', decimals: 1, trend: -4.2, trendLabel: '节能', severity: 'success', reverseTrendColor: true, sparkline: [720, 704, 688, 672, 658, 642.8] },
      { id: 'kpi-iot', title: '物联设备在线率', value: 99.4, unit: '%', decimals: 1, trend: 0.3, trendLabel: '稳定', severity: 'success', sparkline: [98.9, 99.0, 99.1, 99.2, 99.3, 99.4] },
      { id: 'kpi-events', title: '待处置安防工单', value: 3, unit: '件', decimals: 0, trend: -25, trendLabel: '较昨日', severity: 'warning', reverseTrendColor: true, sparkline: [8, 7, 6, 5, 4, 3] },
    ],
    rankTitle: '楼宇能效指数排行',
    rankUnit: '分',
    rankItems: [
      { id: 'zone-a', label: 'A 栋研发总部大厦', value: 94.6 },
      { id: 'zone-b', label: 'B 栋智算数据中心', value: 91.2 },
      { id: 'zone-c', label: 'C 栋创新孵化中心', value: 87.8 },
      { id: 'zone-d', label: 'D 栋综合配套展厅', value: 85.4 },
    ],
    alertTitle: '安防巡检与门禁告警流',
    alertColumns: [
      { prop: 'time', label: '时间', width: 76 },
      { prop: 'msg', label: '事件详情' },
      { prop: 'level', label: '级别', width: 68, badge: true },
    ],
    alertData: [
      { time: '14:25:12', msg: '南门消防通道车辆临停超时', level: '告警' },
      { time: '14:18:30', msg: 'B 栋机房温湿度巡检正常', level: '正常' },
      { time: '14:12:04', msg: '地下车库 B2 照明节能模式启动', level: '正常' },
    ],
    chartTitle: '园区日间人流与能耗趋势',
    chartCategories: ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00'],
    chartSeriesName: '实时负荷(kW)',
    chartSeriesData: [420, 610, 695, 668, 642, 510],
    mapTitle: '园区空间地理态势舞台',
    mapPoints: [
      { id: 'zone-a', label: 'A 栋研发中心', x: 28, y: 34, value: '2480 人', severity: 'success' },
      { id: 'zone-b', label: 'B 栋智算中心', x: 56, y: 46, value: 'PUE 1.24', severity: 'normal' },
      { id: 'zone-c', label: '南门主出入口', x: 74, y: 74, value: '临停提醒', severity: 'warning' },
    ],
  },
  'executive-bi': {
    id: 'executive-bi',
    defaultTitle: '企业集团经营决策指挥中心',
    subtitle: 'EXECUTIVE BI OPERATIONS DASHBOARD',
    defaultTheme: 'cyber-dark',
    defaultHeader: 'arc-horizon',
    defaultPanel: 'title-notch',
    sectionTitle: '集团营收达成、订单转化与区域经营态势',
    sectionCode: 'BI-01',
    badgeTitle: 'BI 数据实时同步',
    badgeSub: 'LIVE',
    linkageDimension: 'region',
    kpis: [
      { id: 'kpi-rev', title: '今日累计营收', value: 4286.5, unit: '万元', decimals: 1, trend: 14.8, trendLabel: '同比', severity: 'success', sparkline: [3200, 3450, 3680, 3920, 4110, 4286] },
      { id: 'kpi-orders', title: '活跃成交订单', value: 18940, unit: '笔', decimals: 0, trend: 8.2, trendLabel: '较昨日', severity: 'normal', sparkline: [14200, 15400, 16200, 17100, 18050, 18940] },
      { id: 'kpi-margin', title: '综合毛利率', value: 38.6, unit: '%', decimals: 1, trend: 1.4, trendLabel: '环比', severity: 'success', sparkline: [36.2, 36.8, 37.1, 37.6, 38.1, 38.6] },
      { id: 'kpi-customers', title: '新增企业客户', value: 168, unit: '家', decimals: 0, trend: 19.5, trendLabel: '本月', severity: 'normal', sparkline: [108, 122, 134, 145, 156, 168] },
    ],
    rankTitle: '大区营收达成排行',
    rankUnit: '万元',
    rankItems: [
      { id: 'east', label: '华东大区', value: 1580 },
      { id: 'south', label: '华南大区', value: 1120 },
      { id: 'north', label: '华北大区', value: 896 },
      { id: 'west', label: '西南大区', value: 690 },
    ],
    alertTitle: '大单签约与经营动态播报',
    alertColumns: [
      { prop: 'time', label: '时间', width: 76 },
      { prop: 'msg', label: '经营动态' },
      { prop: 'level', label: '状态', width: 68, badge: true },
    ],
    alertData: [
      { time: '14:24:00', msg: '华东大区完成季度目标 108%', level: '正常' },
      { time: '14:15:10', msg: '星辰云战略续约回款 680 万', level: '正常' },
      { time: '14:06:35', msg: '西北渠道库存周转偏慢', level: '告警' },
    ],
    chartTitle: '月度营收与订单增长曲线',
    chartCategories: ['1月', '2月', '3月', '4月', '5月', '6月'],
    chartSeriesName: '营收(万元)',
    chartSeriesData: [2680, 2940, 3320, 3690, 3980, 4286],
    mapTitle: '全国大区业务布局态势',
    mapPoints: [
      { id: 'east', label: '华东大区', x: 74, y: 54, value: '1580 万', severity: 'success' },
      { id: 'south', label: '华南大区', x: 68, y: 76, value: '1120 万', severity: 'success' },
      { id: 'north', label: '华北大区', x: 64, y: 30, value: '896 万', severity: 'normal' },
    ],
  },
}

function detectIndustry(prompt: string, explicit?: McpScreenIndustry): Exclude<McpScreenIndustry, 'auto'> {
  if (explicit && explicit !== 'auto' && DOMAIN_BLUEPRINTS[explicit]) {
    return explicit
  }
  const p = prompt.toLowerCase()
  if (/(能源|光伏|储能|微网|风电|零碳|电力|energy|solar|grid)/.test(p)) return 'smart-energy'
  if (/(制造|产线|工厂|车间|oee|mes|良品|安灯|factory|manufacturing)/.test(p)) return 'smart-manufacturing'
  if (/(金融|风控|反欺诈|交易|清算|银行|fraud|risk|finance|bank)/.test(p)) return 'financial-risk'
  if (/(运维|集群|监控|sre|qps|k8s|微服务|云原生|ops|cloud|observability)/.test(p)) return 'cloud-ops'
  if (/(园区|安防|视频|物联|ioc|campus|park|cctv)/.test(p)) return 'smart-park'
  return 'executive-bi'
}

function detectTheme(prompt: string, fallback: McpScreenTheme, explicit?: McpScreenTheme): McpScreenTheme {
  if (explicit && VALID_THEMES.includes(explicit)) return explicit
  const p = prompt.toLowerCase()
  if (/(亮色|浅色|政企|light|executive)/.test(p)) return 'executive-light'
  if (/(石墨|高对比|graphite|ops)/.test(p)) return 'ops-graphite'
  if (/(暗夜|深海|科技|赛博|cyber|dark)/.test(p)) return 'cyber-dark'
  return fallback
}

function detectLayoutMode(prompt: string, explicit?: McpScreenLayoutMode): McpScreenLayoutMode {
  if (explicit && VALID_LAYOUT_MODES.includes(explicit)) return explicit
  const p = prompt.toLowerCase()
  if (/(自由画布|绝对坐标|1:1|canvas|figma)/.test(p)) return 'canvas'
  return 'grid'
}

function slugifyId(input: string, fallback: string): string {
  const ascii = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
  return ascii || fallback
}

export function generateScreenSchemaFromPrompt(
  params: GenerateScreenSchemaParams,
): GeneratedScreenSchemaResult {
  const prompt = params.prompt.trim()
  const industry = detectIndustry(prompt, params.industry)
  const bp = DOMAIN_BLUEPRINTS[industry]
  const theme = detectTheme(prompt, bp.defaultTheme, params.theme)
  const layoutMode = detectLayoutMode(prompt, params.layoutMode)
  const headerVariant = params.headerVariant ?? bp.defaultHeader
  const panelVariant = params.panelVariant ?? bp.defaultPanel
  const animated = params.animated === true
  const includeDecorations = params.includeDecorations !== false
  const wantsVideo = /(视频|监控|摄像头|cctv|video|camera|巡检)/.test(prompt.toLowerCase()) || industry === 'smart-park' || industry === 'smart-manufacturing'

  const title = params.title?.trim() || bp.defaultTitle
  const nodes: McpScreenNodeSchema[] = []
  let z = 1

  let currentY = 16
  if (includeDecorations) {
    nodes.push(
      {
        id: `${industry}-sec-title`,
        type: 'decoration',
        title: '核心分节标题',
        grid: { colSpan: 18, rowSpan: 1 },
        rect: { x: 20, y: currentY, w: 1380, h: 58, zIndex: z++ },
        props: {
          type: 'section-title',
          variant: theme === 'executive-light' ? 'badge' : 'slash-flag',
          title: bp.sectionTitle,
          subtitle: bp.sectionCode,
        },
      },
      {
        id: `${industry}-status-badge`,
        type: 'decoration',
        title: '遥测状态徽章',
        grid: { colSpan: 6, rowSpan: 1 },
        rect: { x: 1420, y: currentY, w: 480, h: 58, zIndex: z++ },
        props: {
          type: 'status-badge',
          variant: industry === 'financial-risk' ? 'fps' : 'live',
          title: bp.badgeTitle,
          subtitle: bp.badgeSub,
        },
      },
    )
    currentY += 74
  }

  // Row: 4 KPI cards (6+6+6+6 = 24 cols)
  bp.kpis.forEach((kpi, idx) => {
    nodes.push({
      id: `${industry}-${kpi.id}`,
      type: 'metric-card',
      title: kpi.title,
      grid: { colSpan: 6, rowSpan: 1 },
      rect: { x: 20 + idx * 475, y: currentY, w: 455, h: 146, zIndex: z++ },
      props: {
        title: kpi.title,
        value: kpi.value,
        unit: kpi.unit,
        decimals: kpi.decimals,
        trend: kpi.trend,
        trendLabel: kpi.trendLabel,
        ...(kpi.reverseTrendColor ? { reverseTrendColor: true } : {}),
        sparkline: kpi.sparkline,
        severity: kpi.severity,
      },
    })
  })
  currentY += 162

  // Middle Row: Rank (7) + Center Stage (Map or Video, 10) + Alert ScrollBoard (7) = 24 cols
  nodes.push({
    id: `${industry}-rank`,
    type: 'rank-bar',
    title: bp.rankTitle,
    panel: true,
    grid: { colSpan: 7, rowSpan: 2 },
    rect: { x: 20, y: currentY, w: 540, h: 368, zIndex: z++ },
    props: {
      unit: bp.rankUnit,
      linkageDimension: bp.linkageDimension,
      items: bp.rankItems,
    },
  })

  if (wantsVideo && industry !== 'smart-energy' && industry !== 'financial-risk') {
    nodes.push({
      id: `${industry}-video-wall`,
      type: 'video-wall',
      title: '重点区域实时视频巡检',
      panel: true,
      grid: { colSpan: 10, rowSpan: 2 },
      rect: { x: 580, y: currentY, w: 760, h: 368, zIndex: z++ },
      props: {
        layout: 4,
        streams: [
          { id: 'cam-1', title: '1 号核心区域', location: 'A区 东翼', status: 'online' },
          { id: 'cam-2', title: '2 号主通道', location: 'B区 中枢', status: 'online' },
          { id: 'cam-3', title: '3 号重点设备', location: 'C区 机房', status: 'online' },
          { id: 'cam-4', title: '4 号外部出入口', location: 'D区 南门', status: 'reconnecting' },
        ],
      },
    })
  } else {
    nodes.push({
      id: `${industry}-map-stage`,
      type: 'map-stage',
      title: bp.mapTitle,
      panel: false,
      grid: { colSpan: 10, rowSpan: 2 },
      rect: { x: 580, y: currentY, w: 760, h: 368, zIndex: z++ },
      props: {
        title: bp.mapTitle,
        height: 320,
        linkageDimension: bp.linkageDimension,
        points: bp.mapPoints,
      },
    })
  }

  nodes.push({
    id: `${industry}-alerts`,
    type: 'scroll-board',
    title: bp.alertTitle,
    panel: true,
    grid: { colSpan: 7, rowSpan: 2 },
    rect: { x: 1360, y: currentY, w: 540, h: 368, zIndex: z++ },
    props: {
      visibleRows: 5,
      columns: bp.alertColumns,
      data: bp.alertData,
    },
  })
  currentY += 384

  // Bottom Row: Full-width trend chart (24 cols)
  nodes.push({
    id: `${industry}-trend-chart`,
    type: 'chart-card',
    title: bp.chartTitle,
    panelVariant,
    grid: { colSpan: 24, rowSpan: 2 },
    rect: { x: 20, y: currentY, w: 1880, h: Math.min(300, 956 - currentY), zIndex: z++ },
    props: {
      title: bp.chartTitle,
      height: 240,
      linkageDimension: bp.linkageDimension,
      option: {
        tooltip: { trigger: 'axis' },
        grid: { left: 48, right: 24, top: 32, bottom: 28 },
        xAxis: { type: 'category', data: bp.chartCategories },
        yAxis: { type: 'value' },
        series: [
          {
            name: bp.chartSeriesName,
            type: 'line',
            smooth: true,
            data: bp.chartSeriesData,
          },
        ],
      },
    },
  })

  const rawSchema: McpScreenSchema = {
    id: `vebk-ai-${slugifyId(industry, 'screen')}`,
    title,
    subtitle: bp.subtitle,
    designWidth: 1920,
    designHeight: 1080,
    scaleMode: layoutMode === 'canvas' ? 'fit' : 'responsive',
    theme,
    headerVariant,
    panelVariant,
    animated,
    layoutMode,
    gridColumns: 24,
    gridGap: 14,
    nodes,
  }

  const checked = validateScreenSchemaForMcp(rawSchema)
  const finalSchema = checked.schema ?? rawSchema
  const json = checked.serializedJson ?? JSON.stringify(finalSchema, null, 2)

  return {
    industry,
    schema: finalSchema,
    json,
    studioImportTip:
      'Copy the JSON directly into /screen-studio ("JSON / 出码" -> Import) or pass it to <ScreenRenderer :schema="schema" :echarts="echarts" /> with zero edits.',
    validationSummary: {
      valid: checked.valid,
      nodeCount: finalSchema.nodes.length,
      errors: checked.errors,
      warnings: checked.warnings,
    },
  }
}
