import { getScreenWidget, SCREEN_INDUSTRY_TEMPLATES } from '@vebk/screen'
import type {
  DesignerLayoutMode,
  DesignerPresetTemplate,
  SchemaValidationResult,
  ScreenHeaderVariant,
  ScreenNodeSchema,
  ScreenPanelVariant,
  ScreenScaleMode,
  ScreenSchema,
  ScreenThemeKey,
  ScreenWidgetMeta,
} from './types'

const VALID_THEMES: readonly ScreenThemeKey[] = ['cyber-dark', 'ops-graphite', 'executive-light']
const VALID_SCALE_MODES: readonly ScreenScaleMode[] = ['fit', 'fill', 'scroll-y', 'responsive']
const VALID_HEADER_VARIANTS: readonly ScreenHeaderVariant[] = [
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
const VALID_PANEL_VARIANTS: readonly ScreenPanelVariant[] = [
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
const VALID_LAYOUT_MODES: readonly DesignerLayoutMode[] = ['grid', 'canvas']
const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function clonePlainInternal<T>(value: T, visited: WeakMap<object, unknown>): T {
  if (Array.isArray(value)) {
    if (visited.has(value)) return visited.get(value) as T
    const out: unknown[] = []
    visited.set(value, out)
    for (let i = 0; i < value.length; i++) {
      out[i] = clonePlainInternal(value[i], visited)
    }
    return out as unknown as T
  }
  if (isRecord(value)) {
    if (visited.has(value)) return visited.get(value) as T
    const out: Record<string, any> = {}
    visited.set(value, out)
    for (const [k, v] of Object.entries(value)) {
      if (UNSAFE_OBJECT_KEYS.has(k)) continue
      if (v !== undefined) {
        out[k] = clonePlainInternal(v, visited)
      }
    }
    return out as T
  }
  return value
}

export function clonePlainValue<T>(value: T): T {
  return clonePlainInternal(value, new WeakMap<object, unknown>())
}

function collectUnsafeKeyPaths(
  value: unknown,
  path: string,
  found: string[],
  seen = new WeakSet<object>(),
) {
  if (!value || typeof value !== 'object') return
  if (seen.has(value)) return
  seen.add(value)

  if (Array.isArray(value)) {
    value.forEach((item, idx) => collectUnsafeKeyPaths(item, `${path}[${idx}]`, found, seen))
    return
  }

  for (const key of Object.keys(value as Record<string, unknown>)) {
    const nextPath = path ? `${path}.${key}` : key
    if (UNSAFE_OBJECT_KEYS.has(key)) {
      found.push(nextPath)
      continue
    }
    collectUnsafeKeyPaths((value as Record<string, unknown>)[key], nextPath, found, seen)
  }
}

export function cloneScreenSchema(schema: ScreenSchema): ScreenSchema {
  return clonePlainValue(schema)
}

export function createDefaultNodeProps(type: string, meta?: ScreenWidgetMeta): Record<string, any> {
  if (meta?.defaultProps && Object.keys(meta.defaultProps).length > 0) {
    return clonePlainValue(meta.defaultProps)
  }

  switch (type) {
    case 'metric-card':
      return {
        title: '核心业务指标',
        value: 1286.4,
        unit: '万元',
        decimals: 1,
        trend: 12.6,
        trendLabel: '较上期',
        sparkline: [84, 92, 88, 105, 118, 128],
        severity: 'normal',
        clickable: true,
      }
    case 'number-flip':
      return {
        value: 98420,
        prefix: '¥',
        suffix: ' 元',
        decimals: 0,
        tileMode: true,
      }
    case 'chart-card':
      return {
        title: '趋势洞察分析',
        height: '100%',
        linkageDimension: 'region',
        option: {
          tooltip: { trigger: 'axis' },
          grid: { left: 36, right: 16, top: 24, bottom: 26 },
          xAxis: { type: 'category', data: ['1月', '2月', '3月', '4月', '5月', '6月'] },
          yAxis: { type: 'value' },
          series: [
            {
              name: '订单总额',
              type: 'line',
              smooth: true,
              data: [142, 168, 155, 212, 248, 296],
            },
          ],
        },
      }
    case 'scroll-board':
      return {
        columns: [
          { prop: 'level', label: '级别', width: 72, badge: true, align: 'center' },
          { prop: 'node', label: '业务节点' },
          { prop: 'message', label: '事件摘要' },
          { prop: 'time', label: '时间', width: 76, align: 'right' },
        ],
        data: [
          { level: 'P1 告警', node: 'gateway-east-01', message: 'P99 延迟达 380ms', time: '09:42:10' },
          { level: 'P2 提示', node: 'cache-cluster-02', message: '内存水位达到 81%', time: '09:41:28' },
          { level: 'P3 正常', node: 'billing-sync', message: '批次清算完成 100%', time: '09:40:05' },
          { level: 'P3 正常', node: 'iot-broker-hz', message: '网关在线率 99.96%', time: '09:38:51' },
        ],
        visibleRows: 4,
        autoScroll: false,
      }
    case 'rank-bar':
      return {
        items: [
          { id: 'east', label: '华东大区', value: 1680, extra: '104%' },
          { id: 'south', label: '华南大区', value: 1340, extra: '96%' },
          { id: 'north', label: '华北大区', value: 1020, extra: '85%' },
          { id: 'west', label: '西南大区', value: 780, extra: '79%' },
        ],
        unit: '万',
        clickable: true,
        linkageDimension: 'region',
      }
    case 'map-stage':
      return {
        title: '区域节点态势',
        height: '100%',
        linkageDimension: 'region',
        points: [
          { id: 'bj', label: '华北枢纽', x: 64, y: 32, value: '99.98%', severity: 'success' },
          { id: 'sh', label: '华东枢纽', x: 75, y: 54, value: '1,284 TPS', severity: 'normal' },
          { id: 'sz', label: '华南枢纽', x: 66, y: 78, value: '2 项告警', severity: 'warning' },
          { id: 'cd', label: '西南中心', x: 42, y: 60, value: '稳定运行', severity: 'success' },
        ],
      }
    case 'video-wall':
      return {
        layout: 4,
        muted: true,
        showLayoutSwitch: true,
        streams: [
          { id: 'cam-1', title: '1号指挥大厅', location: 'A区 主入口', status: 'online' },
          { id: 'cam-2', title: '东侧智能闸口', location: 'B区 通道', status: 'online' },
          { id: 'cam-3', title: '核心机房冷道', location: 'C区 3F', status: 'online' },
          { id: 'cam-4', title: '屋顶光伏阵列', location: 'D区 顶层', status: 'reconnecting' },
        ],
      }
    case 'decoration':
      return {
        type: 'section-title',
        variant: 'slash-flag',
        title: '核心运行指标分区',
        subtitle: '01',
      }
    default:
      return {}
  }
}

export function createDefaultScreenSchema(overrides: Partial<ScreenSchema> = {}): ScreenSchema {
  const base: ScreenSchema = {
    id: 'vebk-studio-screen',
    title: '企业数字运营指挥中心',
    subtitle: 'Schema-Driven Low-Code Screen Studio',
    designWidth: 1920,
    designHeight: 1080,
    scaleMode: 'responsive',
    theme: 'cyber-dark',
    headerVariant: 'tech',
    layoutMode: 'grid',
    gridColumns: 24,
    gridGap: 14,
    nodes: [
      {
        id: 'kpi-revenue',
        type: 'metric-card',
        title: '今日累计营收',
        grid: { colSpan: 6, rowSpan: 1 },
        rect: { x: 20, y: 20, w: 452, h: 152, zIndex: 1 },
        props: {
          title: '今日累计营收',
          value: 4286.5,
          unit: '万元',
          decimals: 1,
          trend: 14.8,
          trendLabel: '同比',
          sparkline: [320, 345, 360, 392, 410, 428],
          severity: 'success',
        },
      },
      {
        id: 'kpi-orders',
        type: 'metric-card',
        title: '实时活跃订单',
        grid: { colSpan: 6, rowSpan: 1 },
        rect: { x: 492, y: 20, w: 452, h: 152, zIndex: 2 },
        props: {
          title: '实时活跃订单',
          value: 18940,
          unit: '笔',
          decimals: 0,
          trend: 8.2,
          trendLabel: '较昨日',
          sparkline: [142, 158, 164, 172, 180, 189],
          severity: 'normal',
        },
      },
      {
        id: 'kpi-sla',
        type: 'metric-card',
        title: '核心链路可用率',
        grid: { colSpan: 6, rowSpan: 1 },
        rect: { x: 964, y: 20, w: 452, h: 152, zIndex: 3 },
        props: {
          title: '核心链路可用率',
          value: 99.96,
          unit: '%',
          decimals: 2,
          trend: 0.04,
          trendLabel: 'SLA',
          sparkline: [99.8, 99.9, 99.92, 99.95, 99.96, 99.96],
          severity: 'success',
        },
      },
      {
        id: 'kpi-alerts',
        type: 'metric-card',
        title: '待响应高优告警',
        grid: { colSpan: 6, rowSpan: 1 },
        rect: { x: 1436, y: 20, w: 464, h: 152, zIndex: 4 },
        props: {
          title: '待响应高优告警',
          value: 3,
          unit: '条',
          decimals: 0,
          trend: -25,
          trendLabel: '环比',
          reverseTrendColor: true,
          sparkline: [9, 7, 6, 5, 4, 3],
          severity: 'warning',
        },
      },
      {
        id: 'rank-regions',
        type: 'rank-bar',
        title: '大区营收达成排行',
        panel: true,
        grid: { colSpan: 10, rowSpan: 2 },
        rect: { x: 20, y: 192, w: 740, h: 360, zIndex: 5 },
        props: createDefaultNodeProps('rank-bar'),
      },
      {
        id: 'board-events',
        type: 'scroll-board',
        title: '实时运行态势告警流',
        panel: true,
        grid: { colSpan: 14, rowSpan: 2 },
        rect: { x: 780, y: 192, w: 1120, h: 360, zIndex: 6 },
        props: createDefaultNodeProps('scroll-board'),
      },
    ],
  }

  return cloneScreenSchema({
    ...base,
    ...overrides,
    nodes: overrides.nodes ? clonePlainValue(overrides.nodes) : base.nodes,
  })
}

export const DESIGNER_PRESET_TEMPLATES: DesignerPresetTemplate[] = [
  {
    id: 'executive-grid',
    name: '24列栅格经营看板',
    description: '响应式 24 列栅格布局，适配多屏指挥与汇报场景',
    schema: createDefaultScreenSchema(),
  },
  {
    id: 'ioc-canvas',
    name: '1920x1080 自由画布 IOC',
    description: '1:1 绝对坐标自由拖拽编排，含地理态势舞台与监控视频墙',
    schema: {
      id: 'vebk-ioc-canvas',
      title: '智慧园区 IOC 综合指挥舱',
      subtitle: '1920x1080 Free-Canvas Precision Layout',
      designWidth: 1920,
      designHeight: 1080,
      scaleMode: 'fit',
      theme: 'ops-graphite',
      headerVariant: 'bordered',
      layoutMode: 'canvas',
      gridColumns: 24,
      gridGap: 16,
      nodes: [
        {
          id: 'ioc-kpi-energy',
          type: 'metric-card',
          title: '园区实时负荷',
          grid: { colSpan: 6, rowSpan: 1 },
          rect: { x: 24, y: 24, w: 440, h: 150, zIndex: 1 },
          props: {
            title: '园区实时负荷',
            value: 642.8,
            unit: 'kW',
            decimals: 1,
            trend: -4.2,
            trendLabel: '节能',
            reverseTrendColor: true,
            severity: 'success',
          },
        },
        {
          id: 'ioc-map-stage',
          type: 'map-stage',
          title: '园区空间态势舞台',
          panel: false,
          grid: { colSpan: 12, rowSpan: 3 },
          rect: { x: 488, y: 24, w: 944, h: 520, zIndex: 2 },
          props: createDefaultNodeProps('map-stage'),
        },
        {
          id: 'ioc-video-wall',
          type: 'video-wall',
          title: '重点区域安防视频墙',
          panel: true,
          grid: { colSpan: 6, rowSpan: 2 },
          rect: { x: 1456, y: 24, w: 440, h: 360, zIndex: 3 },
          props: createDefaultNodeProps('video-wall'),
        },
        {
          id: 'ioc-rank-zones',
          type: 'rank-bar',
          title: '楼宇能效指数排行',
          panel: true,
          grid: { colSpan: 6, rowSpan: 2 },
          rect: { x: 24, y: 196, w: 440, h: 348, zIndex: 4 },
          props: createDefaultNodeProps('rank-bar'),
        },
      ],
    },
  },
  {
    id: 'hud-command',
    name: '星舰 HUD 矢量边框指挥舱',
    description: '集成星舰飞翼标题框、嵌入式凹槽面板、切角装甲框与 HUD 装饰元素（默认静态，可一键开启动效）',
    schema: {
      id: 'vebk-hud-command',
      title: '智慧园区全域运营指挥中心',
      subtitle: 'IOC VECTOR HUD STUDIO',
      designWidth: 1920,
      designHeight: 1080,
      scaleMode: 'responsive',
      theme: 'cyber-dark',
      headerVariant: 'cyber-wing',
      panelVariant: 'title-notch',
      animated: false,
      layoutMode: 'grid',
      gridColumns: 24,
      gridGap: 14,
      nodes: [
        {
          id: 'hud-sec-title',
          type: 'decoration',
          title: '分节标题',
          grid: { colSpan: 18, rowSpan: 1 },
          rect: { x: 20, y: 16, w: 1380, h: 64, zIndex: 1 },
          props: {
            type: 'section-title',
            variant: 'slash-flag',
            title: '核心算力与低碳能效全景态势',
            subtitle: 'SEC-01',
          },
        },
        {
          id: 'hud-live-badge',
          type: 'decoration',
          title: '遥测状态',
          grid: { colSpan: 6, rowSpan: 1 },
          rect: { x: 1420, y: 16, w: 480, h: 64, zIndex: 2 },
          props: {
            type: 'status-badge',
            variant: 'live',
            title: 'WS 实时遥测',
            subtitle: '12ms',
          },
        },
        {
          id: 'hud-pedestal',
          type: 'decoration',
          title: '核心在线率',
          panel: true,
          panelVariant: 'chamfer-hud',
          grid: { colSpan: 6, rowSpan: 2 },
          rect: { x: 20, y: 96, w: 452, h: 320, zIndex: 3 },
          props: {
            type: 'kpi-pedestal',
            title: '全网在线率',
            subtitle: '双活集群稳定运行',
            value: '99.94',
            unit: '%',
          },
        },
        {
          id: 'hud-rank',
          type: 'rank-bar',
          title: '智算中心负荷排行',
          panel: true,
          panelVariant: 'title-notch',
          grid: { colSpan: 9, rowSpan: 2 },
          rect: { x: 492, y: 96, w: 690, h: 320, zIndex: 4 },
          props: createDefaultNodeProps('rank-bar'),
        },
        {
          id: 'hud-reticle',
          type: 'decoration',
          title: '重点区域目标锁定',
          panel: true,
          panelVariant: 'scan-beam',
          grid: { colSpan: 9, rowSpan: 2 },
          rect: { x: 1202, y: 96, w: 698, h: 320, zIndex: 5 },
          props: {
            type: 'hud-reticle',
            title: 'CAM-04 | LOCK',
            subtitle: '121.47E / 31.23N',
          },
        },
      ],
    },
  },
  ...SCREEN_INDUSTRY_TEMPLATES.map((tpl) => ({
    id: tpl.id,
    name: `${tpl.industry} | ${tpl.name}`,
    description: tpl.description,
    schema: tpl.schema,
  })),
]

export function sanitizeThemeTokens(
  input: unknown,
  warnings?: string[],
): Record<string, string> | undefined {
  if (!isRecord(input)) return undefined
  const out: Record<string, string> = {}
  for (const [key, val] of Object.entries(input)) {
    if (UNSAFE_OBJECT_KEYS.has(key)) continue
    if (!key.startsWith('--vebk-screen-')) {
      warnings?.push(`已忽略非大屏令牌键名：${key}（仅允许 --vebk-screen-*）`)
      continue
    }
    if (typeof val === 'string' && val.trim()) {
      out[key] = val.trim()
    }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function sanitizeNodeForJson(node: ScreenNodeSchema): ScreenNodeSchema {
  const clean: ScreenNodeSchema = {
    id: node.id,
    type: node.type,
  }
  if (node.title !== undefined) clean.title = node.title
  if (node.grid) {
    clean.grid = {
      colSpan: Math.max(1, Math.round(node.grid.colSpan)),
      ...(node.grid.rowSpan !== undefined
        ? { rowSpan: Math.max(1, Math.round(node.grid.rowSpan)) }
        : {}),
    }
  }
  if (node.rect) {
    clean.rect = {
      x: Math.round(node.rect.x),
      y: Math.round(node.rect.y),
      w: Math.max(80, Math.round(node.rect.w)),
      h: Math.max(60, Math.round(node.rect.h)),
      ...(node.rect.zIndex !== undefined ? { zIndex: Math.round(node.rect.zIndex) } : {}),
    }
  }
  if (node.props && Object.keys(node.props).length > 0) {
    const cleanProps = clonePlainValue(node.props)
    if (Object.keys(cleanProps).length > 0) {
      clean.props = cleanProps
    }
  }
  if (node.dataSourceKey) clean.dataSourceKey = node.dataSourceKey
  if (node.panel !== undefined) clean.panel = node.panel
  if (node.panelVariant) clean.panelVariant = node.panelVariant
  if (node.slot) clean.slot = node.slot
  if (node.locked) clean.locked = true
  if (typeof node.groupId === 'string' && node.groupId.trim()) {
    clean.groupId = node.groupId.trim()
  }
  return clean
}

export function serializeScreenSchema(schema: ScreenSchema, pretty = true): string {
  const cleanTokens = sanitizeThemeTokens(schema.themeTokens)
  const normalized: ScreenSchema = {
    id: schema.id || 'vebk-screen',
    title: schema.title || '未命名大屏',
    ...(schema.subtitle ? { subtitle: schema.subtitle } : {}),
    designWidth: schema.designWidth ?? 1920,
    designHeight: schema.designHeight ?? 1080,
    scaleMode: schema.scaleMode ?? 'responsive',
    theme: schema.theme ?? 'cyber-dark',
    ...(cleanTokens ? { themeTokens: cleanTokens } : {}),
    headerVariant: schema.headerVariant ?? 'tech',
    ...(schema.panelVariant ? { panelVariant: schema.panelVariant } : {}),
    ...(schema.animated !== undefined ? { animated: schema.animated } : {}),
    layoutMode: schema.layoutMode ?? 'grid',
    gridColumns: schema.gridColumns ?? 24,
    gridGap: schema.gridGap ?? 14,
    ...(schema.gridRowTemplate ? { gridRowTemplate: schema.gridRowTemplate } : {}),
    ...(schema.initialFilters && Object.keys(schema.initialFilters).length > 0
      ? { initialFilters: clonePlainValue(schema.initialFilters) }
      : {}),
    nodes: (schema.nodes ?? []).map(sanitizeNodeForJson),
  }

  return JSON.stringify(normalized, null, pretty ? 2 : 0)
}

export function validateScreenSchema(input: unknown): SchemaValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!isRecord(input)) {
    return { valid: false, errors: ['Schema 根节点必须是 JSON 对象'], warnings }
  }

  const unsafePaths: string[] = []
  collectUnsafeKeyPaths(input, '', unsafePaths)
  if (unsafePaths.length > 0) {
    warnings.push(`已自动剥离不安全的原型链相关键名：${unsafePaths.join(', ')}`)
  }

  if (typeof input.id !== 'string' || !input.id.trim()) {
    errors.push('缺少有效的根节点 id（必须为非空字符串）')
  }
  if (typeof input.title !== 'string' || !input.title.trim()) {
    errors.push('缺少有效的根节点 title（必须为非空字符串）')
  }
  if (!Array.isArray(input.nodes)) {
    errors.push('nodes 必须是组件节点数组')
  }

  if (input.theme !== undefined && !VALID_THEMES.includes(input.theme as ScreenThemeKey)) {
    errors.push(`theme 值无效：${String(input.theme)}，可选值为 ${VALID_THEMES.join(' / ')}`)
  }
  if (input.themeTokens !== undefined && !isRecord(input.themeTokens)) {
    errors.push('themeTokens 必须是包含 --vebk-screen-* 键值对的对象')
  }
  if (
    input.scaleMode !== undefined &&
    !VALID_SCALE_MODES.includes(input.scaleMode as ScreenScaleMode)
  ) {
    errors.push(
      `scaleMode 值无效：${String(input.scaleMode)}，可选值为 ${VALID_SCALE_MODES.join(' / ')}`,
    )
  }
  if (
    input.headerVariant !== undefined &&
    !VALID_HEADER_VARIANTS.includes(input.headerVariant as ScreenHeaderVariant)
  ) {
    errors.push(
      `headerVariant 值无效：${String(input.headerVariant)}，可选值为 ${VALID_HEADER_VARIANTS.join(' / ')}`,
    )
  }
  if (
    input.panelVariant !== undefined &&
    !VALID_PANEL_VARIANTS.includes(input.panelVariant as ScreenPanelVariant)
  ) {
    errors.push(
      `panelVariant 值无效：${String(input.panelVariant)}，可选值为 ${VALID_PANEL_VARIANTS.join(' / ')}`,
    )
  }
  if (input.animated !== undefined && typeof input.animated !== 'boolean') {
    errors.push('animated 必须是布尔值 (true / false)')
  }
  if (
    input.layoutMode !== undefined &&
    !VALID_LAYOUT_MODES.includes(input.layoutMode as DesignerLayoutMode)
  ) {
    errors.push(`layoutMode 值无效：${String(input.layoutMode)}，可选值为 grid / canvas`)
  }
  if (
    input.designWidth !== undefined &&
    (typeof input.designWidth !== 'number' || !Number.isFinite(input.designWidth) || input.designWidth <= 0)
  ) {
    errors.push('designWidth 必须是大于 0 的数字')
  }
  if (
    input.designHeight !== undefined &&
    (typeof input.designHeight !== 'number' || !Number.isFinite(input.designHeight) || input.designHeight <= 0)
  ) {
    errors.push('designHeight 必须是大于 0 的数字')
  }
  if (
    input.gridColumns !== undefined &&
    (typeof input.gridColumns !== 'number' || input.gridColumns < 1 || input.gridColumns > 48)
  ) {
    errors.push('gridColumns 必须是 1 至 48 之间的数字')
  }
  if (input.gridGap !== undefined && (typeof input.gridGap !== 'number' || input.gridGap < 0)) {
    errors.push('gridGap 必须是大于等于 0 的数字')
  }

  const seenIds = new Set<string>()
  const normalizedNodes: ScreenNodeSchema[] = []

  if (Array.isArray(input.nodes)) {
    input.nodes.forEach((rawNode, index) => {
      if (!isRecord(rawNode)) {
        errors.push(`nodes[${index}] 必须是对象`)
        return
      }
      if (typeof rawNode.id !== 'string' || !rawNode.id.trim()) {
        errors.push(`nodes[${index}].id 必须是非空字符串`)
      } else if (seenIds.has(rawNode.id)) {
        errors.push(`nodes[${index}].id 重复：${rawNode.id}`)
      } else {
        seenIds.add(rawNode.id)
      }

      if (typeof rawNode.type !== 'string' || !rawNode.type.trim()) {
        errors.push(`nodes[${index}].type 必须是非空字符串`)
      } else if (!getScreenWidget(rawNode.type)) {
        warnings.push(`nodes[${index}] 使用了尚未注册的组件类型 "${rawNode.type}"，渲染时将显示占位提示`)
      }

      if (rawNode.grid !== undefined) {
        if (!isRecord(rawNode.grid) || typeof rawNode.grid.colSpan !== 'number' || rawNode.grid.colSpan < 1) {
          errors.push(`nodes[${index}].grid.colSpan 必须是大于等于 1 的数字`)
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
          errors.push(`nodes[${index}].rect 必须包含合法的 x / y / w(>0) / h(>0) 数值`)
        }
      }
      if (rawNode.props !== undefined && !isRecord(rawNode.props)) {
        errors.push(`nodes[${index}].props 必须是普通对象`)
      }
      if (
        rawNode.panelVariant !== undefined &&
        !VALID_PANEL_VARIANTS.includes(rawNode.panelVariant as ScreenPanelVariant)
      ) {
        errors.push(
          `nodes[${index}].panelVariant 值无效：${String(rawNode.panelVariant)}，可选值为 ${VALID_PANEL_VARIANTS.join(' / ')}`,
        )
      }
      if (rawNode.locked !== undefined && typeof rawNode.locked !== 'boolean') {
        errors.push(`nodes[${index}].locked 必须是布尔值`)
      }
      if (rawNode.groupId !== undefined && typeof rawNode.groupId !== 'string') {
        errors.push(`nodes[${index}].groupId 必须是字符串`)
      }

      normalizedNodes.push(sanitizeNodeForJson(rawNode as ScreenNodeSchema))
    })
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings }
  }

  const cleanTokens = sanitizeThemeTokens(input.themeTokens, warnings)
  const schema: ScreenSchema = {
    id: (input.id as string).trim(),
    title: (input.title as string).trim(),
    ...(typeof input.subtitle === 'string' && input.subtitle ? { subtitle: input.subtitle } : {}),
    designWidth: (input.designWidth as number | undefined) ?? 1920,
    designHeight: (input.designHeight as number | undefined) ?? 1080,
    scaleMode: (input.scaleMode as ScreenScaleMode | undefined) ?? 'responsive',
    theme: (input.theme as ScreenThemeKey | undefined) ?? 'cyber-dark',
    ...(cleanTokens ? { themeTokens: cleanTokens } : {}),
    headerVariant: (input.headerVariant as ScreenHeaderVariant | undefined) ?? 'tech',
    ...(input.panelVariant ? { panelVariant: input.panelVariant as ScreenPanelVariant } : {}),
    ...(typeof input.animated === 'boolean' ? { animated: input.animated } : {}),
    layoutMode: (input.layoutMode as DesignerLayoutMode | undefined) ?? 'grid',
    gridColumns: (input.gridColumns as number | undefined) ?? 24,
    gridGap: (input.gridGap as number | undefined) ?? 14,
    ...(typeof input.gridRowTemplate === 'string' && input.gridRowTemplate
      ? { gridRowTemplate: input.gridRowTemplate }
      : {}),
    ...(isRecord(input.initialFilters)
      ? { initialFilters: clonePlainValue(input.initialFilters) }
      : {}),
    nodes: normalizedNodes,
  }

  return { valid: true, errors: [], warnings, schema }
}

export function parseScreenSchema(jsonText: string): SchemaValidationResult {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    return { valid: false, errors: ['请输入有效的 ScreenSchema JSON 字符串'], warnings: [] }
  }
  try {
    const parsed = JSON.parse(jsonText)
    return validateScreenSchema(parsed)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { valid: false, errors: [`JSON 语法解析失败：${message}`], warnings: [] }
  }
}
