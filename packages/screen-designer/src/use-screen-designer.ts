import { computed, ref } from 'vue'
import { getScreenWidget, listScreenWidgets } from '@vebk/screen'
import {
  clampNumber,
  computeAlignedRect,
  convertCanvasToGridSpans,
  convertGridToCanvasRects,
  snapToGrid,
} from './geometry'
import {
  DESIGNER_PRESET_TEMPLATES,
  clonePlainValue,
  cloneScreenSchema,
  createDefaultNodeProps,
  createDefaultScreenSchema,
  parseScreenSchema,
  serializeScreenSchema,
} from './schema-protocol'
import type {
  AddWidgetOptions,
  DesignerAlignAction,
  DesignerLayerAction,
  DesignerPresetTemplate,
  DesignerRect,
  DesignerSnapGuide,
  SchemaValidationResult,
  ScreenNodeSchema,
  ScreenSchema,
  ScreenWidgetCategory,
  ScreenWidgetMeta,
  UseScreenDesignerOptions,
} from './types'

const CATEGORY_ORDER: ScreenWidgetCategory[] = [
  'metric',
  'chart',
  'list',
  'stage',
  'media',
  'decoration',
  'custom',
]

export const WIDGET_CATEGORY_LABELS: Record<ScreenWidgetCategory, string> = {
  metric: '核心指标',
  chart: '图表分析',
  list: '榜单与告警',
  stage: '地理 / 3D 舞台',
  media: '视频监控',
  decoration: '装饰与 HUD',
  custom: '宿主自定义',
}

export function useScreenDesigner(options: UseScreenDesignerOptions = {}) {
  const gridSnap = ref(options.gridSnap ?? 16)
  const maxHistory = Math.max(5, options.maxHistory ?? 50)
  const templates = computed<DesignerPresetTemplate[]>(() =>
    options.templates && options.templates.length > 0 ? options.templates : DESIGNER_PRESET_TEMPLATES,
  )

  const schema = ref<ScreenSchema>(
    cloneScreenSchema(options.initialSchema ?? createDefaultScreenSchema()),
  )
  const selectedNodeId = ref<string | null>(schema.value.nodes[0]?.id ?? null)
  const paletteQuery = ref('')
  const previewMode = ref(false)
  const snapEnabled = ref(true)
  const showGridLines = ref(true)
  const zoom = ref(1)
  const activeGuides = ref<DesignerSnapGuide[]>([])

  const history = ref<ScreenSchema[]>([cloneScreenSchema(schema.value)])
  const historyIndex = ref(0)

  const canUndo = computed(() => historyIndex.value > 0)
  const canRedo = computed(() => historyIndex.value < history.value.length - 1)

  // Subscribes directly to @vebk/screen reactive registryVersion so registerScreenWidget() reflects immediately
  const widgets = computed<ScreenWidgetMeta[]>(() => listScreenWidgets())

  const filteredWidgets = computed<ScreenWidgetMeta[]>(() => {
    const q = paletteQuery.value.trim().toLowerCase()
    if (!q) return widgets.value
    return widgets.value.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q),
    )
  })

  const groupedWidgets = computed<
    Array<{ category: ScreenWidgetCategory; label: string; items: ScreenWidgetMeta[] }>
  >(() => {
    const bucket = new Map<ScreenWidgetCategory, ScreenWidgetMeta[]>()
    for (const item of filteredWidgets.value) {
      const cat = CATEGORY_ORDER.includes(item.category) ? item.category : 'custom'
      const list = bucket.get(cat) ?? []
      list.push(item)
      bucket.set(cat, list)
    }
    return CATEGORY_ORDER.filter((cat) => (bucket.get(cat)?.length ?? 0) > 0).map((cat) => ({
      category: cat,
      label: WIDGET_CATEGORY_LABELS[cat],
      items: bucket.get(cat)!,
    }))
  })

  const selectedNode = computed<ScreenNodeSchema | null>(() => {
    if (!selectedNodeId.value) return null
    return schema.value.nodes.find((n) => n.id === selectedNodeId.value) ?? null
  })

  function notifyChange() {
    options.onChange?.(cloneScreenSchema(schema.value))
  }

  function pushSnapshot() {
    const snap = cloneScreenSchema(schema.value)
    if (historyIndex.value < history.value.length - 1) {
      history.value = history.value.slice(0, historyIndex.value + 1)
    }
    history.value.push(snap)
    if (history.value.length > maxHistory) {
      history.value.shift()
    }
    historyIndex.value = history.value.length - 1
    notifyChange()
  }

  function nextUniqueNodeId(type: string): string {
    const existing = new Set(schema.value.nodes.map((n) => n.id))
    let seq = schema.value.nodes.length + 1
    let candidate = `${type}-${seq}`
    while (existing.has(candidate)) {
      seq += 1
      candidate = `${type}-${seq}`
    }
    return candidate
  }

  function maxZIndex(): number {
    return schema.value.nodes.reduce(
      (max, node, index) => Math.max(max, node.rect?.zIndex ?? index + 1),
      0,
    )
  }

  function selectNode(id: string | null) {
    selectedNodeId.value = id
  }

  function addWidget(type: string, addOptions: AddWidgetOptions = {}): ScreenNodeSchema | null {
    const def = getScreenWidget(type)
    if (!def) return null

    const meta = def.meta
    const designWidth = schema.value.designWidth ?? 1920
    const designHeight = schema.value.designHeight ?? 1080
    const gridColumns = schema.value.gridColumns ?? 24
    const step = snapEnabled.value ? gridSnap.value : 1

    const colSpan = clampNumber(
      addOptions.colSpan ?? meta.defaultSize.colSpan ?? 8,
      1,
      gridColumns,
    )
    const rowSpan = clampNumber(addOptions.rowSpan ?? meta.defaultSize.rowSpan ?? 1, 1, 6)

    const defaultW = Math.round(
      clampNumber((colSpan / gridColumns) * (designWidth - 40), 260, designWidth - 40),
    )
    const defaultH = Math.round(clampNumber(rowSpan * 170, 140, designHeight - 40))

    const w = clampNumber(addOptions.w ?? defaultW, 180, designWidth)
    const h = clampNumber(addOptions.h ?? defaultH, 110, designHeight)

    const cascade = (schema.value.nodes.length % 8) * 32
    const x = clampNumber(
      snapToGrid(addOptions.x ?? 40 + cascade, step),
      0,
      Math.max(0, designWidth - w),
    )
    const y = clampNumber(
      snapToGrid(addOptions.y ?? 40 + cascade, step),
      0,
      Math.max(0, designHeight - h),
    )

    const node: ScreenNodeSchema = {
      id: nextUniqueNodeId(type),
      type,
      title: addOptions.title ?? meta.label,
      grid: { colSpan, rowSpan },
      rect: { x, y, w, h, zIndex: maxZIndex() + 1 },
      props: {
        ...createDefaultNodeProps(type, meta),
        ...(addOptions.props ? clonePlainValue(addOptions.props) : {}),
      },
      ...(addOptions.panel !== undefined ? { panel: addOptions.panel } : {}),
      ...(addOptions.panelVariant !== undefined ? { panelVariant: addOptions.panelVariant } : {}),
    }

    schema.value = {
      ...schema.value,
      nodes: [...schema.value.nodes, node],
    }
    selectedNodeId.value = node.id
    pushSnapshot()
    return node
  }

  function updateNode(
    id: string,
    patch: Partial<Omit<ScreenNodeSchema, 'id' | 'type'>>,
    recordHistory = true,
  ): boolean {
    const index = schema.value.nodes.findIndex((n) => n.id === id)
    if (index === -1) return false

    const nextNodes = schema.value.nodes.slice()
    nextNodes[index] = {
      ...nextNodes[index],
      ...patch,
    }
    schema.value = {
      ...schema.value,
      nodes: nextNodes,
    }
    if (recordHistory) {
      pushSnapshot()
    } else {
      notifyChange()
    }
    return true
  }

  function updateNodeProps(
    id: string,
    propsPatch: Record<string, any>,
    replace = false,
  ): boolean {
    const node = schema.value.nodes.find((n) => n.id === id)
    if (!node) return false
    const nextProps = replace
      ? clonePlainValue(propsPatch)
      : { ...(node.props ?? {}), ...clonePlainValue(propsPatch) }
    return updateNode(id, { props: nextProps }, true)
  }

  function updateNodeGrid(
    id: string,
    gridPatch: Partial<{ colSpan: number; rowSpan: number }>,
  ): boolean {
    const node = schema.value.nodes.find((n) => n.id === id)
    if (!node) return false
    const gridColumns = schema.value.gridColumns ?? 24
    const nextGrid = {
      colSpan: clampNumber(gridPatch.colSpan ?? node.grid?.colSpan ?? 8, 1, gridColumns),
      rowSpan: clampNumber(gridPatch.rowSpan ?? node.grid?.rowSpan ?? 1, 1, 6),
    }
    return updateNode(id, { grid: nextGrid }, true)
  }

  function updateNodeRect(
    id: string,
    rectPatch: Partial<DesignerRect>,
    recordHistory = true,
  ): boolean {
    const node = schema.value.nodes.find((n) => n.id === id)
    if (!node) return false
    const current = node.rect ?? { x: 20, y: 20, w: 420, h: 240, zIndex: 1 }
    const designWidth = schema.value.designWidth ?? 1920
    const designHeight = schema.value.designHeight ?? 1080

    const nextW = clampNumber(Math.round(rectPatch.w ?? current.w), 160, designWidth)
    const nextH = clampNumber(Math.round(rectPatch.h ?? current.h), 100, designHeight)
    const nextX = clampNumber(Math.round(rectPatch.x ?? current.x), 0, Math.max(0, designWidth - nextW))
    const nextY = clampNumber(Math.round(rectPatch.y ?? current.y), 0, Math.max(0, designHeight - nextH))
    const nextZ = rectPatch.zIndex !== undefined ? Math.max(1, Math.round(rectPatch.zIndex)) : current.zIndex

    return updateNode(
      id,
      { rect: { x: nextX, y: nextY, w: nextW, h: nextH, zIndex: nextZ } },
      recordHistory,
    )
  }

  function commitCurrentSnapshot() {
    pushSnapshot()
  }

  function removeNode(id: string): boolean {
    const index = schema.value.nodes.findIndex((n) => n.id === id)
    if (index === -1) return false

    const nextNodes = schema.value.nodes.filter((n) => n.id !== id)
    schema.value = {
      ...schema.value,
      nodes: nextNodes,
    }
    if (selectedNodeId.value === id) {
      selectedNodeId.value = nextNodes[Math.max(0, index - 1)]?.id ?? nextNodes[0]?.id ?? null
    }
    pushSnapshot()
    return true
  }

  function duplicateNode(id: string): ScreenNodeSchema | null {
    const source = schema.value.nodes.find((n) => n.id === id)
    if (!source) return null

    const designWidth = schema.value.designWidth ?? 1920
    const designHeight = schema.value.designHeight ?? 1080
    const copy = clonePlainValue(source)
    copy.id = nextUniqueNodeId(source.type)
    copy.title = source.title ? `${source.title} (副本)` : undefined
    if (copy.rect) {
      copy.rect = {
        ...copy.rect,
        x: clampNumber(copy.rect.x + 24, 0, Math.max(0, designWidth - copy.rect.w)),
        y: clampNumber(copy.rect.y + 24, 0, Math.max(0, designHeight - copy.rect.h)),
        zIndex: maxZIndex() + 1,
      }
    }

    schema.value = {
      ...schema.value,
      nodes: [...schema.value.nodes, copy],
    }
    selectedNodeId.value = copy.id
    pushSnapshot()
    return copy
  }

  function syncZIndexes(nodes: ScreenNodeSchema[]): ScreenNodeSchema[] {
    return nodes.map((node, index) =>
      node.rect ? { ...node, rect: { ...node.rect, zIndex: index + 1 } } : node,
    )
  }

  function moveNodeIndex(fromIndex: number, toIndex: number): boolean {
    const len = schema.value.nodes.length
    if (fromIndex < 0 || fromIndex >= len || toIndex < 0 || toIndex >= len || fromIndex === toIndex) {
      return false
    }
    const nextNodes = schema.value.nodes.slice()
    const [moved] = nextNodes.splice(fromIndex, 1)
    nextNodes.splice(toIndex, 0, moved)
    schema.value = {
      ...schema.value,
      nodes: syncZIndexes(nextNodes),
    }
    pushSnapshot()
    return true
  }

  function reorderLayer(id: string, action: DesignerLayerAction): boolean {
    const index = schema.value.nodes.findIndex((n) => n.id === id)
    if (index === -1) return false
    const last = schema.value.nodes.length - 1
    if (action === 'up') return moveNodeIndex(index, Math.min(last, index + 1))
    if (action === 'down') return moveNodeIndex(index, Math.max(0, index - 1))
    if (action === 'top') return moveNodeIndex(index, last)
    return moveNodeIndex(index, 0)
  }

  function alignNode(id: string, action: DesignerAlignAction): boolean {
    const node = schema.value.nodes.find((n) => n.id === id)
    if (!node?.rect) return false
    const aligned = computeAlignedRect(
      node.rect,
      action,
      schema.value.designWidth ?? 1920,
      schema.value.designHeight ?? 1080,
    )
    return updateNodeRect(id, aligned, true)
  }

  function updateScreenMeta(patch: Partial<Omit<ScreenSchema, 'nodes'>>) {
    let nextNodes = schema.value.nodes
    const nextWidth = patch.designWidth ?? schema.value.designWidth ?? 1920
    const nextHeight = patch.designHeight ?? schema.value.designHeight ?? 1080
    const nextCols = patch.gridColumns ?? schema.value.gridColumns ?? 24
    const nextGap = patch.gridGap ?? schema.value.gridGap ?? 14

    if (patch.layoutMode === 'canvas' && schema.value.layoutMode !== 'canvas') {
      nextNodes = convertGridToCanvasRects(nextNodes, nextWidth, nextHeight, nextCols, nextGap)
    } else if (patch.layoutMode === 'grid' && schema.value.layoutMode !== 'grid') {
      nextNodes = convertCanvasToGridSpans(nextNodes, nextWidth, nextCols)
    }

    schema.value = {
      ...schema.value,
      ...patch,
      nodes: nextNodes,
    }
    pushSnapshot()
  }

  function replaceSchema(nextSchema: ScreenSchema, recordHistory = true) {
    schema.value = cloneScreenSchema(nextSchema)
    if (!schema.value.nodes.some((n) => n.id === selectedNodeId.value)) {
      selectedNodeId.value = schema.value.nodes[0]?.id ?? null
    }
    if (recordHistory) {
      pushSnapshot()
    }
  }

  function applyTemplate(templateId: string): boolean {
    const found = templates.value.find((t) => t.id === templateId)
    if (!found) return false
    replaceSchema(found.schema, true)
    return true
  }

  function undo(): boolean {
    if (!canUndo.value) return false
    historyIndex.value -= 1
    schema.value = cloneScreenSchema(history.value[historyIndex.value])
    if (!schema.value.nodes.some((n) => n.id === selectedNodeId.value)) {
      selectedNodeId.value = schema.value.nodes[0]?.id ?? null
    }
    notifyChange()
    return true
  }

  function redo(): boolean {
    if (!canRedo.value) return false
    historyIndex.value += 1
    schema.value = cloneScreenSchema(history.value[historyIndex.value])
    if (!schema.value.nodes.some((n) => n.id === selectedNodeId.value)) {
      selectedNodeId.value = schema.value.nodes[0]?.id ?? null
    }
    notifyChange()
    return true
  }

  function exportJson(pretty = true): string {
    return serializeScreenSchema(schema.value, pretty)
  }

  function importJson(jsonText: string): SchemaValidationResult {
    const result = parseScreenSchema(jsonText)
    if (result.valid && result.schema) {
      replaceSchema(result.schema, true)
    }
    return result
  }

  function setZoom(next: number) {
    zoom.value = clampNumber(Number(next.toFixed(2)), 0.35, 1.5)
  }

  function togglePreview(next?: boolean) {
    previewMode.value = next !== undefined ? next : !previewMode.value
  }

  function setActiveGuides(guides: DesignerSnapGuide[]) {
    activeGuides.value = guides
  }

  function clearActiveGuides() {
    activeGuides.value = []
  }

  return {
    schema,
    selectedNodeId,
    selectedNode,
    widgets,
    filteredWidgets,
    groupedWidgets,
    paletteQuery,
    templates,
    gridSnap,
    snapEnabled,
    showGridLines,
    zoom,
    previewMode,
    activeGuides,
    canUndo,
    canRedo,
    selectNode,
    addWidget,
    updateNode,
    updateNodeProps,
    updateNodeGrid,
    updateNodeRect,
    commitCurrentSnapshot,
    removeNode,
    duplicateNode,
    moveNodeIndex,
    reorderLayer,
    alignNode,
    updateScreenMeta,
    replaceSchema,
    applyTemplate,
    undo,
    redo,
    exportJson,
    importJson,
    setZoom,
    togglePreview,
    setActiveGuides,
    clearActiveGuides,
  }
}
