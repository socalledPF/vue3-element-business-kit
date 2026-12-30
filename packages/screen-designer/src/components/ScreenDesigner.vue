<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, toRaw, watch } from 'vue'
import {
  ScreenHeader,
  ScreenPanel,
  ScreenRenderer,
  VEBK_SCREEN_THEMES,
  getScreenWidget,
} from '@vebk/screen'
import { computeResizedRect, computeSnapAlignment, rectsIntersect } from '../geometry'
import { cloneScreenSchema, serializeScreenSchema } from '../schema-protocol'
import {
  SCREEN_THEME_TOKEN_FIELDS,
  computeContrastRatio,
  exportScreenThemeJson,
  resolveEffectiveScreenTokens,
  toHexColorInput,
} from '../theme-studio'
import type {
  DesignerAlignAction,
  DesignerLayoutMode,
  DesignerRect,
  DesignerResizeHandle,
  SchemaValidationResult,
  ScreenDecorationType,
  ScreenDecorationVariant,
  ScreenDesignerExpose,
  ScreenDesignerProps,
  ScreenHeaderVariant,
  ScreenNodeSchema,
  ScreenPanelVariant,
  ScreenScaleMode,
  ScreenSchema,
  ScreenThemeKey,
  SfcCodegenMode,
} from '../types'
import { useScreenDesigner } from '../use-screen-designer'

defineOptions({
  name: 'ScreenDesigner',
})

const props = withDefaults(defineProps<ScreenDesignerProps>(), {
  height: '720px',
  gridSnap: 16,
  maxHistory: 50,
  demoMode: true,
  readonly: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', schema: ScreenSchema): void
  (e: 'change', schema: ScreenSchema): void
  (e: 'select', nodeId: string | null): void
  (e: 'export', json: string): void
  (e: 'import', schema: ScreenSchema): void
}>()

let syncingFromProp = false
let lastEmittedSchema: ScreenSchema | null = null

const designer = useScreenDesigner({
  initialSchema: props.modelValue,
  gridSnap: props.gridSnap,
  maxHistory: props.maxHistory,
  templates: props.templates,
  draftKey: props.draftKey,
  onChange: (next) => {
    if (syncingFromProp) return
    lastEmittedSchema = next
    emit('update:modelValue', next)
    emit('change', next)
  },
})

const {
  schema,
  selectedNodeId,
  selectedNodeIds,
  selectedNode,
  selectedNodes,
  widgets,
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
  canGroup,
  canUngroup,
  canPaste,
  hasDraft,
  selectNode,
  selectNodes,
  addWidget,
  updateNode,
  toggleNodeLock,
  toggleSelectedLock,
  groupSelectedNodes,
  ungroupSelectedNodes,
  updateNodeProps,
  updateNodeGrid,
  updateNodeRect,
  updateNodesRects,
  commitCurrentSnapshot,
  removeNode,
  removeSelectedNodes,
  duplicateNode,
  copySelectedNodes,
  pasteNodes,
  moveNodeIndex,
  reorderLayer,
  alignNode,
  alignSelectedNodes,
  updateScreenMeta,
  updateThemeToken,
  resetThemeTokens,
  replaceSchema,
  applyTemplate,
  undo,
  redo,
  exportJson,
  importJson,
  generateSfc,
  exportThemeCss,
  restoreDraft,
  clearDraft,
  setZoom,
  togglePreview,
  setActiveGuides,
  clearActiveGuides,
} = designer

watch(
  () => props.modelValue,
  (next) => {
    if (!next) return
    if (lastEmittedSchema && toRaw(next) === lastEmittedSchema) {
      lastEmittedSchema = null
      return
    }
    lastEmittedSchema = null
    const nextStr = serializeScreenSchema(next, false)
    const currStr = serializeScreenSchema(schema.value, false)
    if (nextStr !== currStr) {
      syncingFromProp = true
      replaceSchema(next, false)
      syncingFromProp = false
    }
  },
  { deep: true },
)

watch(selectedNodeId, (id) => {
  emit('select', id)
})

const leftTab = ref<'palette' | 'layers'>('palette')
const inspectorTab = ref<'node' | 'screen' | 'theme'>('node')
const jsonModalOpen = ref(false)
const codeModalTab = ref<'json' | 'sfc'>('json')
const sfcMode = ref<SfcCodegenMode>('renderer')
const shortcutsOpen = ref(false)
const draftBannerDismissed = ref(false)
const themeFeedback = ref('')
const jsonDraft = ref('')
const jsonFeedback = ref<{ type: 'ok' | 'error' | 'warn'; messages: string[] } | null>(null)
const propsJsonDraft = ref('{}')
const propsJsonError = ref('')
const dragGridNodeIndex = ref<number | null>(null)
const stageViewportRef = ref<HTMLElement>()
const canvasBoardRef = ref<HTMLElement>()
const canvasLayerRef = ref<HTMLElement>()
const stageViewportSize = ref({ width: 960, height: 600 })
const marqueeRect = ref<DesignerRect | null>(null)

const selectedIdSet = computed(() => new Set(selectedNodeIds.value))
const isMultiSelect = computed(() => selectedNodeIds.value.length > 1)
const sfcCodeOutput = computed(() => (jsonModalOpen.value && codeModalTab.value === 'sfc' ? generateSfc({ mode: sfcMode.value }) : ''))
const availableDataSourceKeys = computed(() => Object.keys(props.dataSources ?? {}))
const isLinkageWidget = computed(() => {
  const t = selectedNode.value?.type
  return t === 'chart-card' || t === 'rank-bar' || t === 'map-stage'
})

watch(
  selectedNode,
  (node) => {
    if (node) {
      propsJsonDraft.value = JSON.stringify(node.props ?? {}, null, 2)
      propsJsonError.value = ''
    } else {
      propsJsonDraft.value = '{}'
      propsJsonError.value = ''
    }
  },
  { immediate: true, deep: true },
)

const rootStyle = computed(() => ({
  height: typeof props.height === 'number' ? `${props.height}px` : props.height,
}))

const themeEntries = computed(() => Object.values(VEBK_SCREEN_THEMES))

const effectiveTokens = computed(() =>
  resolveEffectiveScreenTokens(schema.value.theme ?? 'cyber-dark', schema.value.themeTokens),
)

const themeContrastRatio = computed(() =>
  computeContrastRatio(
    effectiveTokens.value['--vebk-screen-text'] ?? '#e6f1ff',
    effectiveTokens.value['--vebk-screen-bg'] ?? '#050b18',
  ),
)

const canvasThemeStyle = computed<Record<string, string>>(() => ({
  ...effectiveTokens.value,
  backgroundColor: effectiveTokens.value['--vebk-screen-bg'],
  backgroundImage: effectiveTokens.value['--vebk-screen-bg-radial'],
  color: effectiveTokens.value['--vebk-screen-text'],
}))

const layoutMode = computed<DesignerLayoutMode>(() => schema.value.layoutMode ?? 'grid')
const designWidth = computed(() => schema.value.designWidth ?? 1920)
const designHeight = computed(() => schema.value.designHeight ?? 1080)

const xRulerTicks = computed(() => {
  const ticks: number[] = []
  for (let p = 0; p <= designWidth.value; p += 200) ticks.push(p)
  return ticks
})

const yRulerTicks = computed(() => {
  const ticks: number[] = []
  for (let p = 0; p <= designHeight.value; p += 200) ticks.push(p)
  return ticks
})

const canvasFitScale = computed(() => {
  const vw = Math.max(320, stageViewportSize.value.width - 36)
  const vh = Math.max(240, stageViewportSize.value.height - 36)
  const fit = Math.min(vw / designWidth.value, vh / designHeight.value, 1)
  return Number(Math.max(0.25, fit * zoom.value).toFixed(3))
})

const canvasWrapperStyle = computed(() => ({
  width: `${Math.round(designWidth.value * canvasFitScale.value)}px`,
  height: `${Math.round(designHeight.value * canvasFitScale.value)}px`,
}))

const canvasBoardStyle = computed<Record<string, string>>(() => ({
  ...canvasThemeStyle.value,
  width: `${designWidth.value}px`,
  height: `${designHeight.value}px`,
  transform: `scale(${canvasFitScale.value})`,
  transformOrigin: 'top left',
  ...(showGridLines.value
    ? {
        backgroundSize: `100% 100%, ${gridSnap.value}px ${gridSnap.value}px, ${gridSnap.value}px ${gridSnap.value}px`,
      }
    : {}),
}))

const gridBoardStyle = computed<Record<string, string>>(() => ({
  gridTemplateColumns: `repeat(${schema.value.gridColumns ?? 24}, minmax(0, 1fr))`,
  gap: `${schema.value.gridGap ?? 14}px`,
}))

function shouldWrapPanel(node: ScreenNodeSchema): boolean {
  if (node.panel !== undefined) return node.panel
  return node.type === 'scroll-board' || node.type === 'rank-bar' || node.type === 'video-wall'
}

function componentAcceptsProp(comp: unknown, propName: string): boolean {
  const def = comp as { props?: Record<string, unknown> | string[] } | undefined
  if (!def?.props) return false
  if (Array.isArray(def.props)) return def.props.includes(propName)
  return Object.prototype.hasOwnProperty.call(def.props, propName)
}

function resolveNodePreviewProps(node: ScreenNodeSchema): Record<string, any> {
  const def = getScreenWidget(node.type)
  const comp = def?.component
  const merged: Record<string, any> = {
    ...(def?.meta.defaultProps ?? {}),
    ...(node.props ?? {}),
  }
  if (node.title && merged.title === undefined && componentAcceptsProp(comp, 'title')) {
    merged.title = node.title
  }
  if (
    node.dataSourceKey &&
    props.dataSources?.[node.dataSourceKey] &&
    !merged.dataSource &&
    (node.type === 'chart-card' || componentAcceptsProp(comp, 'dataSource'))
  ) {
    merged.dataSource = props.dataSources[node.dataSourceKey]
  }
  if (
    props.echarts &&
    !merged.echarts &&
    (node.type === 'chart-card' || componentAcceptsProp(comp, 'echarts'))
  ) {
    merged.echarts = props.echarts
  }
  if (!merged.sourceId && componentAcceptsProp(comp, 'sourceId')) {
    merged.sourceId = node.id
  }
  const inheritedPanelVariant = node.panelVariant ?? schema.value.panelVariant
  if (node.type === 'chart-card' && merged.variant === undefined && inheritedPanelVariant) {
    merged.variant = inheritedPanelVariant
  }
  if (
    merged.animated === undefined &&
    schema.value.animated !== undefined &&
    (node.type === 'chart-card' ||
      node.type === 'decoration' ||
      componentAcceptsProp(comp, 'animated'))
  ) {
    merged.animated = schema.value.animated
  }
  return merged
}

function getGridItemStyle(node: ScreenNodeSchema): Record<string, string> {
  const def = getScreenWidget(node.type)
  const colSpan = Math.min(
    schema.value.gridColumns ?? 24,
    Math.max(1, node.grid?.colSpan ?? def?.meta.defaultSize.colSpan ?? 8),
  )
  const rowSpan = Math.max(1, node.grid?.rowSpan ?? def?.meta.defaultSize.rowSpan ?? 1)
  return {
    gridColumn: `span ${colSpan}`,
    gridRow: `span ${rowSpan}`,
    minHeight: `${Math.max(132, rowSpan * 150)}px`,
  }
}

function getCanvasItemStyle(node: ScreenNodeSchema): Record<string, string> {
  const rect = node.rect ?? { x: 24, y: 24, w: 420, h: 240, zIndex: 1 }
  return {
    left: `${rect.x}px`,
    top: `${rect.y}px`,
    width: `${rect.w}px`,
    height: `${rect.h}px`,
    zIndex: String(rect.zIndex ?? 1),
  }
}

// ---------- Palette Drag & Drop ----------
function handlePaletteDragStart(event: DragEvent, type: string) {
  if (props.readonly || !event.dataTransfer) return
  event.dataTransfer.effectAllowed = 'copy'
  event.dataTransfer.setData('application/x-vebk-widget', type)
  event.dataTransfer.setData('text/plain', `vebk-widget:${type}`)
}

function handleStageDrop(event: DragEvent) {
  if (props.readonly || !event.dataTransfer) return
  const rawType =
    event.dataTransfer.getData('application/x-vebk-widget') ||
    event.dataTransfer.getData('text/plain').replace(/^vebk-widget:/, '')
  if (!rawType || !getScreenWidget(rawType)) return

  if (layoutMode.value === 'canvas' && canvasBoardRef.value) {
    const boardRect = canvasBoardRef.value.getBoundingClientRect()
    const scale = canvasFitScale.value || 1
    const dropX = Math.max(0, Math.round((event.clientX - boardRect.left) / scale) - 160)
    const dropY = Math.max(0, Math.round((event.clientY - boardRect.top) / scale) - 80)
    addWidget(rawType, { x: dropX, y: dropY })
  } else {
    addWidget(rawType)
  }
  inspectorTab.value = 'node'
}

// ---------- Grid Reorder Drag ----------
function handleGridNodeDragStart(index: number, event: DragEvent) {
  if (props.readonly || layoutMode.value !== 'grid') return
  dragGridNodeIndex.value = index
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('application/x-vebk-grid-index', String(index))
  }
}

function handleGridNodeDrop(targetIndex: number) {
  if (props.readonly || dragGridNodeIndex.value === null) return
  if (dragGridNodeIndex.value !== targetIndex) {
    moveNodeIndex(dragGridNodeIndex.value, targetIndex)
  }
  dragGridNodeIndex.value = null
}

// ---------- Canvas Pointer Drag & Resize ----------
let activePointerCleanup: (() => void) | null = null

function clearPointerListeners() {
  if (activePointerCleanup) {
    activePointerCleanup()
    activePointerCleanup = null
  }
}

function startCanvasDrag(event: PointerEvent, node: ScreenNodeSchema) {
  if (props.readonly || layoutMode.value !== 'canvas' || event.button !== 0) return
  if (event.shiftKey) {
    selectNode(node.id, { additive: true })
    inspectorTab.value = 'node'
    return
  }
  if (!selectedIdSet.value.has(node.id)) {
    selectNode(node.id)
  }
  inspectorTab.value = 'node'
  if (node.locked) return

  const movingNodes = selectedNodes.value.filter((n) => !n.locked)
  if (movingNodes.length === 0) return
  const startRects = new Map<string, DesignerRect>()
  for (const n of movingNodes) {
    startRects.set(n.id, n.rect ?? { x: 24, y: 24, w: 420, h: 240, zIndex: 1 })
  }
  const leadStart = startRects.get(node.id) ?? { x: 24, y: 24, w: 420, h: 240, zIndex: 1 }
  const movingIdSet = new Set(movingNodes.map((n) => n.id))
  const startClientX = event.clientX
  const startClientY = event.clientY
  const scale = canvasFitScale.value || 1
  const siblingRects: DesignerRect[] = schema.value.nodes
    .filter((n) => !movingIdSet.has(n.id) && n.rect)
    .map((n) => n.rect!)
  let moved = false

  const onMove = (ev: PointerEvent) => {
    const dx = (ev.clientX - startClientX) / scale
    const dy = (ev.clientY - startClientY) / scale
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      moved = true
    }
    const aligned = computeSnapAlignment(
      { ...leadStart, x: leadStart.x + dx, y: leadStart.y + dy },
      siblingRects,
      {
        canvasWidth: designWidth.value,
        canvasHeight: designHeight.value,
        snapStep: gridSnap.value,
        snapEnabled: snapEnabled.value,
      },
    )
    setActiveGuides(aligned.guides)
    if (movingNodes.length === 1) {
      updateNodeRect(node.id, { x: aligned.x, y: aligned.y }, false)
    } else {
      const snappedDx = aligned.x - leadStart.x
      const snappedDy = aligned.y - leadStart.y
      const patches: Record<string, Partial<DesignerRect>> = {}
      for (const [id, sr] of startRects.entries()) {
        patches[id] = { x: sr.x + snappedDx, y: sr.y + snappedDy }
      }
      updateNodesRects(patches, false)
    }
  }

  const onUp = () => {
    clearPointerListeners()
    clearActiveGuides()
    if (moved) {
      commitCurrentSnapshot()
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    activePointerCleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }
}

function startCanvasMarquee(event: PointerEvent) {
  if (props.readonly || layoutMode.value !== 'canvas' || event.button !== 0) return
  const layerEl = canvasLayerRef.value
  if (!layerEl) return
  const layerBounds = layerEl.getBoundingClientRect()
  const scale = canvasFitScale.value || 1
  const startX = (event.clientX - layerBounds.left) / scale
  const startY = (event.clientY - layerBounds.top) / scale
  let dragged = false

  const onMove = (ev: PointerEvent) => {
    const curX = (ev.clientX - layerBounds.left) / scale
    const curY = (ev.clientY - layerBounds.top) / scale
    const w = Math.abs(curX - startX)
    const h = Math.abs(curY - startY)
    if (w > 6 || h > 6) {
      dragged = true
      marqueeRect.value = {
        x: Math.min(startX, curX),
        y: Math.min(startY, curY),
        w,
        h,
      }
    }
  }

  const onUp = () => {
    clearPointerListeners()
    if (dragged && marqueeRect.value) {
      const box = marqueeRect.value
      const hits = schema.value.nodes
        .filter((n) => n.rect && rectsIntersect(box, n.rect))
        .map((n) => n.id)
      selectNodes(hits)
    } else if (!event.shiftKey) {
      selectNode(null)
    }
    marqueeRect.value = null
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    activePointerCleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }
}

function startCanvasResize(
  event: PointerEvent,
  node: ScreenNodeSchema,
  handle: DesignerResizeHandle,
) {
  if (props.readonly || layoutMode.value !== 'canvas' || event.button !== 0 || node.locked) return
  event.stopPropagation()
  selectNode(node.id)

  const startRect: DesignerRect = node.rect ?? { x: 24, y: 24, w: 420, h: 240, zIndex: 1 }
  const startClientX = event.clientX
  const startClientY = event.clientY
  const scale = canvasFitScale.value || 1
  let resized = false

  const onMove = (ev: PointerEvent) => {
    const dx = (ev.clientX - startClientX) / scale
    const dy = (ev.clientY - startClientY) / scale
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      resized = true
    }
    const nextRect = computeResizedRect(startRect, handle, dx, dy, {
      canvasWidth: designWidth.value,
      canvasHeight: designHeight.value,
      snapStep: gridSnap.value,
      snapEnabled: snapEnabled.value,
    })
    updateNodeRect(node.id, nextRect, false)
  }

  const onUp = () => {
    clearPointerListeners()
    if (resized) {
      commitCurrentSnapshot()
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    activePointerCleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }
}

// ---------- Keyboard Shortcuts ----------
function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    if (shortcutsOpen.value) shortcutsOpen.value = false
    else if (jsonModalOpen.value) jsonModalOpen.value = false
    return
  }
  if (props.readonly || previewMode.value || jsonModalOpen.value) return
  const target = event.target as HTMLElement | null
  if (
    target &&
    (target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable)
  ) {
    return
  }

  if (event.key === '?') {
    event.preventDefault()
    shortcutsOpen.value = !shortcutsOpen.value
    return
  }

  const isMod = event.ctrlKey || event.metaKey
  const lower = event.key.toLowerCase()
  if (isMod && lower === 'z') {
    event.preventDefault()
    if (event.shiftKey) redo()
    else undo()
    return
  }
  if (isMod && lower === 'y') {
    event.preventDefault()
    redo()
    return
  }
  if (isMod && lower === 'c') {
    if (selectedNodeIds.value.length > 0) {
      event.preventDefault()
      copySelectedNodes()
    }
    return
  }
  if (isMod && lower === 'v') {
    if (canPaste.value) {
      event.preventDefault()
      pasteNodes()
    }
    return
  }
  if (isMod && lower === 'g') {
    event.preventDefault()
    if (event.shiftKey) ungroupSelectedNodes()
    else groupSelectedNodes()
    return
  }
  if (isMod && lower === 'l') {
    if (selectedNodeIds.value.length > 0) {
      event.preventDefault()
      toggleSelectedLock()
    }
    return
  }

  if (selectedNodes.value.length === 0) return

  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault()
    removeSelectedNodes()
    return
  }

  if (layoutMode.value === 'canvas') {
    const step = event.shiftKey ? 1 : gridSnap.value
    const delta =
      event.key === 'ArrowLeft'
        ? [-step, 0]
        : event.key === 'ArrowRight'
          ? [step, 0]
          : event.key === 'ArrowUp'
            ? [0, -step]
            : event.key === 'ArrowDown'
              ? [0, step]
              : null
    if (delta) {
      event.preventDefault()
      const patches: Record<string, Partial<DesignerRect>> = {}
      for (const n of selectedNodes.value) {
        if (n.rect && !n.locked) {
          patches[n.id] = { x: n.rect.x + delta[0], y: n.rect.y + delta[1] }
        }
      }
      updateNodesRects(patches, true)
    }
  }
}

// ---------- Inspector Helpers ----------
function handleNodeSelect(id: string, event?: MouseEvent) {
  selectNode(id, { additive: Boolean(event?.shiftKey) })
  inspectorTab.value = 'node'
}

function handleTemplateChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (value) {
    applyTemplate(value)
  }
}

function handleNodePanelSelect(event: Event) {
  const node = selectedNode.value
  if (!node) return
  const val = (event.target as HTMLSelectElement).value
  const panel = val === 'auto' ? undefined : val === 'true'
  updateNode(node.id, { panel })
}

function handleNodePanelVariantSelect(event: Event) {
  const node = selectedNode.value
  if (!node) return
  const val = (event.target as HTMLSelectElement).value as ScreenPanelVariant | ''
  updateNode(node.id, { panelVariant: val || undefined })
}

const HEADER_VARIANT_OPTIONS: Array<[ScreenHeaderVariant, string]> = [
  ['tech', 'tech 科技光翼'],
  ['bordered', 'bordered 框线指挥'],
  ['minimal', 'minimal 极简'],
  ['cyber-wing', 'cyber-wing 星舰飞翼'],
  ['arc-horizon', 'arc-horizon 弧光穹顶'],
  ['mecha-bracket', 'mecha-bracket 机甲双轨'],
  ['command-ribbon', 'command-ribbon 政企飘带'],
  ['pulse-wave', 'pulse-wave 脉冲频谱'],
  ['holo-crest', 'holo-crest 全息冠顶'],
]

const PANEL_VARIANT_OPTIONS: Array<[ScreenPanelVariant, string]> = [
  ['tech', 'tech 科技光角'],
  ['glass', 'glass 毛玻璃'],
  ['clean', 'clean 极简卡片'],
  ['chamfer-hud', 'chamfer-hud 八角切角'],
  ['title-notch', 'title-notch 斜切标题槽'],
  ['scan-beam', 'scan-beam 流光巡检'],
  ['cyber-corners', 'cyber-corners 双层光角'],
  ['grid-blueprint', 'grid-blueprint 蓝图准星'],
  ['executive-ridge', 'executive-ridge 政企浮雕'],
]

const DECORATION_TYPE_OPTIONS: Array<[ScreenDecorationType, string]> = [
  ['section-title', '分节小标题'],
  ['divider', '对称分割线'],
  ['hud-reticle', 'HUD 准星框'],
  ['accent-strip', '能量脉冲条'],
  ['kpi-pedestal', 'KPI 全息底座'],
  ['status-badge', '遥测状态徽章'],
]

const DECORATION_SUB_VARIANT_MAP: Partial<
  Record<ScreenDecorationType, Array<[ScreenDecorationVariant, string]>>
> = {
  'section-title': [
    ['slash-flag', '斜切旗标'],
    ['chevron', '脉冲箭头'],
    ['badge', '编号标尺'],
  ],
  divider: [
    ['diamond', '菱形准星'],
    ['pulse', '流光扫描'],
    ['ruler', '对称标尺'],
  ],
  'accent-strip': [
    ['chevrons', '脉冲箭头'],
    ['blocks', '能量色块'],
  ],
  'status-badge': [
    ['live', 'live 实时'],
    ['stale', 'stale 延迟'],
    ['fps', 'fps 信号'],
  ],
}

const activeDecorationSubOptions = computed(() => {
  const decType = (selectedNode.value?.props?.type as ScreenDecorationType | undefined) ?? 'section-title'
  return DECORATION_SUB_VARIANT_MAP[decType] ?? []
})

function handleDecorationTypeChange(event: Event) {
  const node = selectedNode.value
  if (!node) return
  const nextType = (event.target as HTMLSelectElement).value as ScreenDecorationType
  updateNodeProps(node.id, {
    type: nextType,
    variant: DECORATION_SUB_VARIANT_MAP[nextType]?.[0]?.[0],
  })
}

function handleNodeAnimatedSelect(event: Event) {
  const node = selectedNode.value
  if (!node) return
  const val = (event.target as HTMLSelectElement).value
  const nextProps = { ...(node.props ?? {}) }
  if (val === 'inherit') {
    delete nextProps.animated
    updateNodeProps(node.id, nextProps, true)
  } else {
    updateNodeProps(node.id, { animated: val === 'true' })
  }
}

function applyPropsJson() {
  const node = selectedNode.value
  if (!node) return
  try {
    const parsed = JSON.parse(propsJsonDraft.value)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      propsJsonError.value = 'Props 必须是 JSON 对象（例如 {"value": 100}）'
      return
    }
    propsJsonError.value = ''
    updateNodeProps(node.id, parsed, true)
  } catch (error) {
    propsJsonError.value = `JSON 解析失败：${error instanceof Error ? error.message : String(error)}`
  }
}

// ---------- Schema JSON & Vue SFC Export Modal ----------
function openJsonModal(tab: 'json' | 'sfc' = 'json') {
  codeModalTab.value = tab
  jsonDraft.value = exportJson(true)
  jsonFeedback.value = null
  jsonModalOpen.value = true
}

function closeJsonModal() {
  jsonModalOpen.value = false
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fallback
  }
  return false
}

function downloadTextFile(text: string, filename: string, mime: string) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

async function copyExportedJson() {
  const text = exportJson(true)
  jsonDraft.value = text
  emit('export', text)
  const ok = await copyTextSafe(text)
  jsonFeedback.value = {
    type: 'ok',
    messages: [ok ? '已复制标准 ScreenSchema JSON 到剪贴板' : '已生成最新 ScreenSchema JSON，可全选复制'],
  }
}

function downloadExportedJson() {
  const text = exportJson(true)
  emit('export', text)
  const filename = `${schema.value.id || 'vebk-screen'}.schema.json`
  downloadTextFile(text, filename, 'application/json;charset=utf-8')
  jsonFeedback.value = { type: 'ok', messages: [`已下载 ${filename}`] }
}

async function copyExportedSfc() {
  const code = generateSfc({ mode: sfcMode.value })
  const ok = await copyTextSafe(code)
  jsonFeedback.value = {
    type: 'ok',
    messages: [ok ? '已复制可运行 Vue 3 SFC 代码到剪贴板' : '已生成 Vue 3 SFC 代码，可全选复制'],
  }
}

function downloadExportedSfc() {
  const code = generateSfc({ mode: sfcMode.value })
  const filename = `${schema.value.id || 'vebk-screen'}.vue`
  downloadTextFile(code, filename, 'text/plain;charset=utf-8')
  jsonFeedback.value = { type: 'ok', messages: [`已下载 ${filename}`] }
}

async function copyThemeExport(kind: 'css' | 'json') {
  const content =
    kind === 'css'
      ? exportThemeCss()
      : exportScreenThemeJson(schema.value.theme ?? 'cyber-dark', schema.value.themeTokens)
  const ok = await copyTextSafe(content)
  themeFeedback.value = ok
    ? kind === 'css'
      ? '已复制 CSS Variables 主题代码块'
      : '已复制主题令牌 JSON'
    : '已生成主题配置'
}

const SHORTCUT_ITEMS: Array<[string, string]> = [
  ['Ctrl/Cmd + Z / Y', '撤销 / 重做'],
  ['Shift + Click', '加选 / 减选多个节点'],
  ['画布空白处拖拽', '自由画布框选多选'],
  ['Ctrl/Cmd + G / Shift+G', '多选成组 / 解组'],
  ['Ctrl/Cmd + L', '锁定 / 解锁选中节点'],
  ['Ctrl/Cmd + C / V', '复制 / 粘贴选中节点'],
  ['方向键 / Shift+方向键', '画布按步长 / 1px 微调'],
  ['Delete / Backspace', '删除未锁定的选中节点'],
  ['?', '显示或隐藏快捷键面板'],
]

function submitImportJson(): SchemaValidationResult {
  const result = importJson(jsonDraft.value)
  if (!result.valid) {
    jsonFeedback.value = { type: 'error', messages: result.errors }
    return result
  }
  if (result.schema) {
    emit('import', result.schema)
  }
  jsonFeedback.value =
    result.warnings.length > 0
      ? { type: 'warn', messages: ['Schema 导入成功（含以下提示）：', ...result.warnings] }
      : { type: 'ok', messages: ['Schema 校验通过并已成功载入画布'] }
  return result
}

const ALIGN_ACTIONS: Array<{ key: DesignerAlignAction; label: string }> = [
  { key: 'left', label: '左对齐' },
  { key: 'center-x', label: '水平居中' },
  { key: 'right', label: '右对齐' },
  { key: 'top', label: '顶对齐' },
  { key: 'center-y', label: '垂直居中' },
  { key: 'bottom', label: '底对齐' },
]

// ---------- ResizeObserver ----------
let stageResizeObserver: ResizeObserver | null = null

function measureStage() {
  const el = stageViewportRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  if (rect.width > 0 && rect.height > 0) {
    stageViewportSize.value = { width: rect.width, height: rect.height }
  }
}

onMounted(() => {
  measureStage()
  if (typeof ResizeObserver !== 'undefined' && stageViewportRef.value) {
    stageResizeObserver = new ResizeObserver(() => measureStage())
    stageResizeObserver.observe(stageViewportRef.value)
  }
})

onBeforeUnmount(() => {
  clearPointerListeners()
  stageResizeObserver?.disconnect()
  stageResizeObserver = null
})

defineExpose<ScreenDesignerExpose>({
  getSchema: () => cloneScreenSchema(schema.value),
  exportJson,
  importJson,
  generateSfc,
  exportThemeCss,
  addWidget,
  removeNode,
  duplicateNode,
  selectNode,
  selectNodes,
  groupSelectedNodes,
  ungroupSelectedNodes,
  toggleNodeLock,
  copySelectedNodes,
  pasteNodes,
  restoreDraft,
  clearDraft,
  undo,
  redo,
  togglePreview,
})
</script>

<template>
  <div
    class="vebk-screen-designer"
    :class="{ 'is-preview': previewMode, 'is-readonly': props.readonly }"
    :style="rootStyle"
    tabindex="0"
    @keydown="handleKeydown"
  >
    <!-- Top Studio Toolbar -->
    <header class="vebk-screen-designer__toolbar">
      <div class="vebk-screen-designer__toolbar-group">
        <span class="vebk-screen-designer__brand">ScreenDesigner</span>
        <div class="vebk-screen-designer__segmented" role="group" aria-label="布局模式">
          <button
            type="button"
            class="vebk-screen-designer__seg-btn"
            :class="{ 'is-active': layoutMode === 'grid' }"
            :disabled="props.readonly"
            data-designer-action="mode-grid"
            @click="updateScreenMeta({ layoutMode: 'grid' })"
          >
            栅格 Grid
          </button>
          <button
            type="button"
            class="vebk-screen-designer__seg-btn"
            :class="{ 'is-active': layoutMode === 'canvas' }"
            :disabled="props.readonly"
            data-designer-action="mode-canvas"
            @click="updateScreenMeta({ layoutMode: 'canvas' })"
          >
            自由画布
          </button>
        </div>

        <select
          class="vebk-screen-designer__select"
          aria-label="套用预置模板"
          :disabled="props.readonly"
          data-designer-action="template-select"
          @change="handleTemplateChange"
        >
          <option value="">切换模板...</option>
          <option v-for="tpl in templates" :key="tpl.id" :value="tpl.id">
            {{ tpl.name }}
          </option>
        </select>
      </div>

      <div class="vebk-screen-designer__toolbar-group">
        <div class="vebk-screen-designer__themes" role="group" aria-label="主题实时预览">
          <button
            v-for="t in themeEntries"
            :key="t.key"
            type="button"
            class="vebk-screen-designer__theme-btn"
            :class="{ 'is-active': (schema.theme ?? 'cyber-dark') === t.key }"
            :data-designer-theme="t.key"
            @click="updateScreenMeta({ theme: t.key as ScreenThemeKey })"
          >
            <span
              class="vebk-screen-designer__theme-dot"
              :style="{ backgroundColor: t.tokens['--vebk-screen-accent'] }"
            />
            {{ t.name }}
          </button>
        </div>

        <button
          type="button"
          class="vebk-screen-designer__btn"
          :class="{ 'is-active': Boolean(schema.animated) }"
          :disabled="props.readonly"
          data-designer-action="toggle-animated"
          @click="updateScreenMeta({ animated: !schema.animated })"
        >
          动效: {{ schema.animated ? '开' : '关' }}
        </button>

        <button
          type="button"
          class="vebk-screen-designer__btn"
          :disabled="props.readonly || !canUndo"
          data-designer-action="undo"
          @click="undo()"
        >
          撤销
        </button>
        <button
          type="button"
          class="vebk-screen-designer__btn"
          :disabled="props.readonly || !canRedo"
          data-designer-action="redo"
          @click="redo()"
        >
          重做
        </button>

        <template v-if="layoutMode === 'canvas'">
          <button
            type="button"
            class="vebk-screen-designer__btn"
            :class="{ 'is-active': snapEnabled }"
            data-designer-action="toggle-snap"
            @click="snapEnabled = !snapEnabled"
          >
            磁吸 {{ gridSnap }}px
          </button>
          <button
            type="button"
            class="vebk-screen-designer__btn"
            @click="setZoom(zoom - 0.1)"
          >
            -
          </button>
          <span class="vebk-screen-designer__zoom-text">{{ Math.round(canvasFitScale * 100) }}%</span>
          <button
            type="button"
            class="vebk-screen-designer__btn"
            @click="setZoom(zoom + 0.1)"
          >
            +
          </button>
        </template>
      </div>

      <div class="vebk-screen-designer__toolbar-group">
        <button
          v-if="canGroup"
          type="button"
          class="vebk-screen-designer__btn"
          :disabled="props.readonly"
          data-designer-action="group"
          @click="groupSelectedNodes()"
        >
          成组 ({{ selectedNodeIds.length }})
        </button>
        <button
          v-if="canUngroup"
          type="button"
          class="vebk-screen-designer__btn"
          :disabled="props.readonly"
          data-designer-action="ungroup"
          @click="ungroupSelectedNodes()"
        >
          解组
        </button>
        <button
          type="button"
          class="vebk-screen-designer__btn"
          title="快捷键说明 (?)"
          data-designer-action="open-shortcuts"
          @click="shortcutsOpen = !shortcutsOpen"
        >
          ?
        </button>
        <button
          type="button"
          class="vebk-screen-designer__btn"
          data-designer-action="open-json"
          @click="openJsonModal('json')"
        >
          JSON / 出码
        </button>
        <button
          type="button"
          class="vebk-screen-designer__btn vebk-screen-designer__btn--primary"
          data-designer-action="toggle-preview"
          @click="togglePreview()"
        >
          {{ previewMode ? '返回编排' : '实时预览' }}
        </button>
      </div>
    </header>

    <!-- Local Draft Recovery Banner -->
    <div
      v-if="hasDraft && !draftBannerDismissed && !props.readonly"
      class="vebk-screen-designer__draft-bar"
      data-designer-draft-banner
    >
      <span>检测到本地保存的未发布编排草稿，可一键恢复或忽略</span>
      <div class="vebk-screen-designer__toolbar-group">
        <button
          type="button"
          class="vebk-screen-designer__mini-btn"
          data-designer-action="restore-draft"
          @click="restoreDraft()"
        >
          恢复草稿
        </button>
        <button
          type="button"
          class="vebk-screen-designer__mini-btn"
          data-designer-action="clear-draft"
          @click="clearDraft()"
        >
          清除
        </button>
        <button
          type="button"
          class="vebk-screen-designer__mini-btn"
          @click="draftBannerDismissed = true"
        >
          忽略
        </button>
      </div>
    </div>

    <!-- Live ScreenRenderer Preview Mode -->
    <section
      v-if="previewMode"
      class="vebk-screen-designer__preview-wrap"
      data-designer-preview-stage
    >
      <div class="vebk-screen-designer__preview-banner">
        <span>实时预览（由 @vebk/screen 的 ScreenRenderer 零改动直接渲染）</span>
        <button
          type="button"
          class="vebk-screen-designer__btn vebk-screen-designer__btn--primary"
          @click="togglePreview(false)"
        >
          退出预览
        </button>
      </div>
      <div class="vebk-screen-designer__preview-body">
        <ScreenRenderer
          :schema="schema"
          :data-sources="props.dataSources"
          :echarts="props.echarts"
          :demo-mode="props.demoMode"
          height="100%"
        />
      </div>
    </section>

    <!-- 3-Pane Authoring Studio -->
    <div v-else class="vebk-screen-designer__workspace">
      <!-- Left Panel: Widget Palette & Layer Tree -->
      <aside class="vebk-screen-designer__sidebar">
        <div class="vebk-screen-designer__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            :aria-selected="leftTab === 'palette'"
            class="vebk-screen-designer__tab"
            :class="{ 'is-active': leftTab === 'palette' }"
            data-designer-tab="palette"
            @click="leftTab = 'palette'"
          >
            物料库 ({{ widgets.length }})
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="leftTab === 'layers'"
            class="vebk-screen-designer__tab"
            :class="{ 'is-active': leftTab === 'layers' }"
            data-designer-tab="layers"
            @click="leftTab = 'layers'"
          >
            图层 ({{ schema.nodes.length }})
          </button>
        </div>

        <!-- Palette -->
        <div v-if="leftTab === 'palette'" class="vebk-screen-designer__panel-scroll">
          <input
            v-model="paletteQuery"
            type="search"
            class="vebk-screen-designer__input"
            placeholder="搜索物料或宿主自定义组件..."
            data-designer-search
          />

          <div
            v-for="group in groupedWidgets"
            :key="group.category"
            class="vebk-screen-designer__palette-group"
          >
            <div class="vebk-screen-designer__group-title">{{ group.label }}</div>
            <div class="vebk-screen-designer__palette-grid">
              <button
                v-for="item in group.items"
                :key="item.type"
                type="button"
                class="vebk-screen-designer__palette-card"
                :class="{ 'is-custom': item.category === 'custom' }"
                :draggable="!props.readonly"
                :disabled="props.readonly"
                :data-palette-widget="item.type"
                @dragstart="handlePaletteDragStart($event, item.type)"
                @click="addWidget(item.type)"
              >
                <span class="vebk-screen-designer__palette-name">{{ item.label }}</span>
                <span class="vebk-screen-designer__palette-meta">
                  {{ item.type }} | {{ item.defaultSize.colSpan }}x{{ item.defaultSize.rowSpan }}
                </span>
              </button>
            </div>
          </div>

          <div v-if="groupedWidgets.length === 0" class="vebk-screen-designer__empty">
            未找到匹配的大屏物料组件
          </div>
        </div>

        <!-- Layer Management -->
        <div v-else class="vebk-screen-designer__panel-scroll">
          <div
            v-for="(node, idx) in schema.nodes"
            :key="node.id"
            class="vebk-screen-designer__layer-item"
            :class="{ 'is-selected': selectedIdSet.has(node.id), 'is-locked': node.locked }"
            :data-layer-id="node.id"
            @click="handleNodeSelect(node.id, $event)"
          >
            <div class="vebk-screen-designer__layer-info">
              <span class="vebk-screen-designer__layer-title">
                <span v-if="node.locked" class="vebk-screen-designer__badge">锁</span>
                <span v-if="node.groupId" class="vebk-screen-designer__badge is-group">{{ node.groupId }}</span>
                {{ node.title || node.id }}
              </span>
              <span class="vebk-screen-designer__layer-sub">
                {{ node.type }} |
                {{
                  layoutMode === 'canvas'
                    ? `Z${node.rect?.zIndex ?? idx + 1}`
                    : `${node.grid?.colSpan ?? 8}列`
                }}
              </span>
            </div>
            <div class="vebk-screen-designer__layer-actions" @click.stop>
              <button
                type="button"
                class="vebk-screen-designer__icon-btn"
                :title="node.locked ? '解锁节点' : '锁定节点'"
                :disabled="props.readonly"
                :data-layer-lock="node.id"
                @click="toggleNodeLock(node.id)"
              >
                {{ node.locked ? '解' : '锁' }}
              </button>
              <button
                type="button"
                class="vebk-screen-designer__icon-btn"
                title="上移一层"
                :disabled="props.readonly || idx === 0"
                @click="reorderLayer(node.id, 'down')"
              >
                ↑
              </button>
              <button
                type="button"
                class="vebk-screen-designer__icon-btn"
                title="下移一层"
                :disabled="props.readonly || idx === schema.nodes.length - 1"
                @click="reorderLayer(node.id, 'up')"
              >
                ↓
              </button>
              <button
                type="button"
                class="vebk-screen-designer__icon-btn"
                title="复制节点"
                :disabled="props.readonly"
                @click="duplicateNode(node.id)"
              >
                ⧉
              </button>
              <button
                type="button"
                class="vebk-screen-designer__icon-btn is-danger"
                title="删除节点"
                :disabled="props.readonly || node.locked"
                @click="removeNode(node.id)"
              >
                ×
              </button>
            </div>
          </div>

          <div v-if="schema.nodes.length === 0" class="vebk-screen-designer__empty">
            画布暂无组件，请从左侧物料库点击或拖入添加
          </div>
        </div>
      </aside>

      <!-- Center Interactive Design Stage -->
      <main
        ref="stageViewportRef"
        class="vebk-screen-designer__stage"
        data-designer-stage
        @dragover.prevent
        @drop.prevent="handleStageDrop"
        @click.self="selectNode(null)"
      >
        <!-- Grid Authoring Mode -->
        <div
          v-if="layoutMode === 'grid'"
          class="vebk-screen-designer__grid-board"
          :style="canvasThemeStyle"
          @click.self="selectNode(null)"
        >
          <ScreenHeader
            :title="schema.title"
            :subtitle="schema.subtitle"
            :variant="schema.headerVariant ?? 'tech'"
            :animated="schema.animated ?? false"
            :show-fullscreen="false"
            :show-demo-badge="false"
          />

          <div class="vebk-screen-designer__grid-body" :style="gridBoardStyle">
            <div
              v-for="(node, idx) in schema.nodes"
              :key="node.id"
              class="vebk-screen-designer__node"
              :class="{ 'is-selected': selectedIdSet.has(node.id), 'is-locked': node.locked }"
              :style="getGridItemStyle(node)"
              :draggable="!props.readonly && !node.locked"
              :data-designer-node-id="node.id"
              :data-designer-node-type="node.type"
              @click.stop="handleNodeSelect(node.id, $event)"
              @dragstart="handleGridNodeDragStart(idx, $event)"
              @dragover.prevent
              @drop.stop="handleGridNodeDrop(idx)"
            >
              <div class="vebk-screen-designer__node-bar">
                <span class="vebk-screen-designer__node-tag">
                  {{ node.locked ? '[锁] ' : '' }}{{ node.groupId ? `[${node.groupId}] ` : '' }}{{ node.title || node.type }} ({{ node.grid?.colSpan ?? 8 }}列)
                </span>
                <div v-if="!props.readonly" class="vebk-screen-designer__node-tools" @click.stop>
                  <button
                    type="button"
                    class="vebk-screen-designer__mini-btn"
                    :disabled="node.locked"
                    title="缩窄 2 列"
                    @click="updateNodeGrid(node.id, { colSpan: (node.grid?.colSpan ?? 8) - 2 })"
                  >
                    -列
                  </button>
                  <button
                    type="button"
                    class="vebk-screen-designer__mini-btn"
                    :disabled="node.locked"
                    title="加宽 2 列"
                    @click="updateNodeGrid(node.id, { colSpan: (node.grid?.colSpan ?? 8) + 2 })"
                  >
                    +列
                  </button>
                  <button
                    type="button"
                    class="vebk-screen-designer__mini-btn"
                    title="复制"
                    @click="duplicateNode(node.id)"
                  >
                    复制
                  </button>
                  <button
                    type="button"
                    class="vebk-screen-designer__mini-btn is-danger"
                    :disabled="node.locked"
                    title="删除"
                    @click="removeNode(node.id)"
                  >
                    删
                  </button>
                </div>
              </div>

              <div class="vebk-screen-designer__node-preview">
                <ScreenPanel
                  v-if="shouldWrapPanel(node)"
                  :title="node.title"
                  :variant="node.panelVariant ?? schema.panelVariant ?? 'tech'"
                  :animated="schema.animated ?? false"
                >
                  <component
                    :is="getScreenWidget(node.type)?.component"
                    v-if="getScreenWidget(node.type)"
                    v-bind="resolveNodePreviewProps(node)"
                  />
                  <div v-else class="vebk-screen-designer__unknown">未注册组件：{{ node.type }}</div>
                </ScreenPanel>
                <component
                  :is="getScreenWidget(node.type)?.component"
                  v-else-if="getScreenWidget(node.type)"
                  v-bind="resolveNodePreviewProps(node)"
                />
                <div v-else class="vebk-screen-designer__unknown">未注册组件：{{ node.type }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Free-Canvas Precision Authoring Mode with X/Y Pixel Rulers & Marquee -->
        <div v-else class="vebk-screen-designer__canvas-frame">
          <div class="vebk-screen-designer__ruler-x" :style="{ width: canvasWrapperStyle.width }" aria-hidden="true">
            <span
              v-for="tick in xRulerTicks"
              :key="`rx-${tick}`"
              class="vebk-screen-designer__ruler-tick"
              :style="{ left: `${Math.round(tick * canvasFitScale)}px` }"
            >
              {{ tick }}
            </span>
          </div>
          <div class="vebk-screen-designer__canvas-row">
            <div class="vebk-screen-designer__ruler-y" :style="{ height: canvasWrapperStyle.height }" aria-hidden="true">
              <span
                v-for="tick in yRulerTicks"
                :key="`ry-${tick}`"
                class="vebk-screen-designer__ruler-tick is-y"
                :style="{ top: `${Math.round(tick * canvasFitScale)}px` }"
              >
                {{ tick }}
              </span>
            </div>
            <div class="vebk-screen-designer__canvas-shell" :style="canvasWrapperStyle">
              <div
                ref="canvasBoardRef"
                class="vebk-screen-designer__canvas-board"
                :class="{ 'has-grid': showGridLines }"
                :style="canvasBoardStyle"
                @click.self="selectNode(null)"
              >
                <ScreenHeader
                  :title="schema.title"
                  :subtitle="schema.subtitle"
                  :variant="schema.headerVariant ?? 'tech'"
                  :animated="schema.animated ?? false"
                  :show-fullscreen="false"
                  :show-demo-badge="false"
                />

                <div
                  ref="canvasLayerRef"
                  class="vebk-screen-designer__canvas-layer"
                  data-designer-canvas-layer
                  @pointerdown.self="startCanvasMarquee"
                >
                  <div
                    v-if="marqueeRect"
                    class="vebk-screen-designer__marquee"
                    :style="{
                      left: `${marqueeRect.x}px`,
                      top: `${marqueeRect.y}px`,
                      width: `${marqueeRect.w}px`,
                      height: `${marqueeRect.h}px`,
                    }"
                  />

                  <!-- Snap alignment guide lines -->
                  <div
                    v-for="(guide, gIdx) in activeGuides"
                    :key="`${guide.axis}-${guide.position}-${gIdx}`"
                    class="vebk-screen-designer__guide"
                    :class="`is-${guide.axis}`"
                    :style="
                      guide.axis === 'x'
                        ? { left: `${guide.position}px` }
                        : { top: `${guide.position}px` }
                    "
                  />

                  <div
                    v-for="node in schema.nodes"
                    :key="node.id"
                    class="vebk-screen-designer__node is-canvas"
                    :class="{ 'is-selected': selectedIdSet.has(node.id), 'is-locked': node.locked }"
                    :style="getCanvasItemStyle(node)"
                    :data-designer-node-id="node.id"
                    :data-designer-node-type="node.type"
                    @pointerdown="startCanvasDrag($event, node)"
                    @click.stop="handleNodeSelect(node.id, $event)"
                  >
                    <div class="vebk-screen-designer__node-bar">
                      <span class="vebk-screen-designer__node-tag">
                        {{ node.locked ? '[锁] ' : '' }}{{ node.groupId ? `[${node.groupId}] ` : '' }}{{ node.title || node.type }} ({{ node.rect?.x ?? 0 }}, {{ node.rect?.y ?? 0 }})
                      </span>
                      <div v-if="!props.readonly" class="vebk-screen-designer__node-tools" @pointerdown.stop>
                        <button
                          type="button"
                          class="vebk-screen-designer__mini-btn"
                          @click.stop="toggleNodeLock(node.id)"
                        >
                          {{ node.locked ? '解锁' : '锁' }}
                        </button>
                        <button
                          type="button"
                          class="vebk-screen-designer__mini-btn"
                          @click.stop="duplicateNode(node.id)"
                        >
                          复制
                        </button>
                        <button
                          type="button"
                          class="vebk-screen-designer__mini-btn is-danger"
                          :disabled="node.locked"
                          @click.stop="removeNode(node.id)"
                        >
                          删
                        </button>
                      </div>
                    </div>

                    <div class="vebk-screen-designer__node-preview">
                      <ScreenPanel
                        v-if="shouldWrapPanel(node)"
                        :title="node.title"
                        :variant="node.panelVariant ?? schema.panelVariant ?? 'tech'"
                        :animated="schema.animated ?? false"
                      >
                        <component
                          :is="getScreenWidget(node.type)?.component"
                          v-if="getScreenWidget(node.type)"
                          v-bind="resolveNodePreviewProps(node)"
                        />
                        <div v-else class="vebk-screen-designer__unknown">
                          未注册组件：{{ node.type }}
                        </div>
                      </ScreenPanel>
                      <component
                        :is="getScreenWidget(node.type)?.component"
                        v-else-if="getScreenWidget(node.type)"
                        v-bind="resolveNodePreviewProps(node)"
                      />
                      <div v-else class="vebk-screen-designer__unknown">未注册组件：{{ node.type }}</div>
                    </div>

                    <!-- Resize handles when selected and unlocked -->
                    <template v-if="selectedIdSet.has(node.id) && !props.readonly && !node.locked">
                      <span
                        class="vebk-screen-designer__handle is-se"
                        data-resize-handle="se"
                        @pointerdown="startCanvasResize($event, node, 'se')"
                      />
                      <span
                        class="vebk-screen-designer__handle is-e"
                        data-resize-handle="e"
                        @pointerdown="startCanvasResize($event, node, 'e')"
                      />
                      <span
                        class="vebk-screen-designer__handle is-s"
                        data-resize-handle="s"
                        @pointerdown="startCanvasResize($event, node, 's')"
                      />
                    </template>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <!-- Right Sidebar: Property Inspector & Theme Studio -->
      <aside class="vebk-screen-designer__inspector">
        <div class="vebk-screen-designer__tabs is-three" role="tablist">
          <button
            type="button"
            role="tab"
            :aria-selected="inspectorTab === 'node'"
            class="vebk-screen-designer__tab"
            :class="{ 'is-active': inspectorTab === 'node' }"
            data-inspector-tab="node"
            @click="inspectorTab = 'node'"
          >
            组件属性
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="inspectorTab === 'screen'"
            class="vebk-screen-designer__tab"
            :class="{ 'is-active': inspectorTab === 'screen' }"
            data-inspector-tab="screen"
            @click="inspectorTab = 'screen'"
          >
            画布设置
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="inspectorTab === 'theme'"
            class="vebk-screen-designer__tab"
            :class="{ 'is-active': inspectorTab === 'theme' }"
            data-inspector-tab="theme"
            @click="inspectorTab = 'theme'"
          >
            主题工坊
          </button>
        </div>

        <!-- Node Inspector -->
        <div
          v-if="inspectorTab === 'node' && selectedNode"
          class="vebk-screen-designer__panel-scroll"
          data-inspector-node-form
        >
          <!-- Batch Multi-Select Bar -->
          <div v-if="isMultiSelect" class="vebk-screen-designer__batch-card" data-inspector-batch>
            <div class="vebk-screen-designer__batch-title">已多选 {{ selectedNodeIds.length }} 个节点</div>
            <div class="vebk-screen-designer__align-grid">
              <button type="button" class="vebk-screen-designer__mini-btn" :disabled="props.readonly || !canGroup" @click="groupSelectedNodes()">成组</button>
              <button type="button" class="vebk-screen-designer__mini-btn" :disabled="props.readonly || !canUngroup" @click="ungroupSelectedNodes()">解组</button>
              <button type="button" class="vebk-screen-designer__mini-btn" :disabled="props.readonly" @click="toggleSelectedLock()">锁/解</button>
              <button type="button" class="vebk-screen-designer__mini-btn" :disabled="props.readonly" @click="copySelectedNodes()">复制</button>
              <button type="button" class="vebk-screen-designer__mini-btn" :disabled="props.readonly || !canPaste" @click="pasteNodes()">粘贴</button>
              <button type="button" class="vebk-screen-designer__mini-btn is-danger" :disabled="props.readonly" @click="removeSelectedNodes()">删除</button>
            </div>
            <div v-if="layoutMode === 'canvas'" class="vebk-screen-designer__align-grid">
              <button
                v-for="act in ALIGN_ACTIONS"
                :key="`b-${act.key}`"
                type="button"
                class="vebk-screen-designer__mini-btn"
                :disabled="props.readonly"
                @click="alignSelectedNodes(act.key)"
              >
                {{ act.label }}
              </button>
            </div>
          </div>

          <div class="vebk-screen-designer__field">
            <label>节点 ID / 类型</label>
            <div class="vebk-screen-designer__readonly-tag">
              {{ selectedNode.id }} ({{ selectedNode.type }})
            </div>
          </div>

          <div class="vebk-screen-designer__field-row">
            <button
              type="button"
              class="vebk-screen-designer__btn"
              :class="{ 'is-active': Boolean(selectedNode.locked) }"
              :disabled="props.readonly"
              data-inspector-node-lock
              @click="toggleNodeLock(selectedNode.id)"
            >
              {{ selectedNode.locked ? '已锁定 (点击解锁)' : '锁定防误拖' }}
            </button>
            <button
              v-if="selectedNode.groupId"
              type="button"
              class="vebk-screen-designer__btn"
              :disabled="props.readonly"
              @click="ungroupSelectedNodes()"
            >
              解除分组 ({{ selectedNode.groupId }})
            </button>
          </div>

          <div class="vebk-screen-designer__field">
            <label>组件标题</label>
            <input
              type="text"
              class="vebk-screen-designer__input"
              :disabled="props.readonly"
              :value="selectedNode.title ?? ''"
              data-inspector-node-title
              @input="
                updateNode(selectedNode.id, {
                  title: ($event.target as HTMLInputElement).value,
                })
              "
            />
          </div>

          <div class="vebk-screen-designer__field">
            <label>ScreenPanel 外框包装</label>
            <select
              class="vebk-screen-designer__select vebk-screen-designer__select--full"
              :disabled="props.readonly"
              :value="
                selectedNode.panel === undefined ? 'auto' : selectedNode.panel ? 'true' : 'false'
              "
              @change="handleNodePanelSelect"
            >
              <option value="auto">自动（与 ScreenRenderer 一致）</option>
              <option value="true">强制开启 Panel</option>
              <option value="false">关闭 Panel</option>
            </select>
          </div>

          <div class="vebk-screen-designer__field">
            <label>节点面板边框风格</label>
            <select
              class="vebk-screen-designer__select vebk-screen-designer__select--full"
              :disabled="props.readonly"
              :value="selectedNode.panelVariant ?? ''"
              data-inspector-node-panel-variant
              @change="handleNodePanelVariantSelect"
            >
              <option value="">跟随画布默认 ({{ schema.panelVariant ?? 'tech' }})</option>
              <option v-for="[v, l] in PANEL_VARIANT_OPTIONS" :key="v" :value="v">{{ l }}</option>
            </select>
          </div>

          <!-- Layout coordinates -->
          <div v-if="layoutMode === 'grid'" class="vebk-screen-designer__field-row">
            <div class="vebk-screen-designer__field">
              <label>列跨度 (colSpan)</label>
              <input
                type="number"
                min="1"
                :max="schema.gridColumns ?? 24"
                class="vebk-screen-designer__input"
                :disabled="props.readonly"
                :value="selectedNode.grid?.colSpan ?? 8"
                data-inspector-col-span
                @change="
                  updateNodeGrid(selectedNode.id, {
                    colSpan: Number(($event.target as HTMLInputElement).value),
                  })
                "
              />
            </div>
            <div class="vebk-screen-designer__field">
              <label>行跨度 (rowSpan)</label>
              <input
                type="number"
                min="1"
                max="6"
                class="vebk-screen-designer__input"
                :disabled="props.readonly"
                :value="selectedNode.grid?.rowSpan ?? 1"
                data-inspector-row-span
                @change="
                  updateNodeGrid(selectedNode.id, {
                    rowSpan: Number(($event.target as HTMLInputElement).value),
                  })
                "
              />
            </div>
          </div>

          <template v-else>
            <div class="vebk-screen-designer__field-row">
              <div class="vebk-screen-designer__field">
                <label>X</label>
                <input
                  type="number"
                  class="vebk-screen-designer__input"
                  :disabled="props.readonly"
                  :value="selectedNode.rect?.x ?? 0"
                  @change="
                    updateNodeRect(selectedNode.id, {
                      x: Number(($event.target as HTMLInputElement).value),
                    })
                  "
                />
              </div>
              <div class="vebk-screen-designer__field">
                <label>Y</label>
                <input
                  type="number"
                  class="vebk-screen-designer__input"
                  :disabled="props.readonly"
                  :value="selectedNode.rect?.y ?? 0"
                  @change="
                    updateNodeRect(selectedNode.id, {
                      y: Number(($event.target as HTMLInputElement).value),
                    })
                  "
                />
              </div>
            </div>
            <div class="vebk-screen-designer__field-row">
              <div class="vebk-screen-designer__field">
                <label>宽 W</label>
                <input
                  type="number"
                  min="160"
                  class="vebk-screen-designer__input"
                  :disabled="props.readonly"
                  :value="selectedNode.rect?.w ?? 420"
                  @change="
                    updateNodeRect(selectedNode.id, {
                      w: Number(($event.target as HTMLInputElement).value),
                    })
                  "
                />
              </div>
              <div class="vebk-screen-designer__field">
                <label>高 H</label>
                <input
                  type="number"
                  min="100"
                  class="vebk-screen-designer__input"
                  :disabled="props.readonly"
                  :value="selectedNode.rect?.h ?? 240"
                  @change="
                    updateNodeRect(selectedNode.id, {
                      h: Number(($event.target as HTMLInputElement).value),
                    })
                  "
                />
              </div>
            </div>

            <div class="vebk-screen-designer__field">
              <label>画布快捷对齐</label>
              <div class="vebk-screen-designer__align-grid">
                <button
                  v-for="act in ALIGN_ACTIONS"
                  :key="act.key"
                  type="button"
                  class="vebk-screen-designer__mini-btn"
                  :disabled="props.readonly"
                  @click="alignNode(selectedNode.id, act.key)"
                >
                  {{ act.label }}
                </button>
              </div>
            </div>
          </template>

          <div class="vebk-screen-designer__field-row">
            <div class="vebk-screen-designer__field">
              <label>数据源 Key</label>
              <input
                type="text"
                list="vebk-sd-datasources"
                class="vebk-screen-designer__input"
                placeholder="可选 dataSourceKey"
                :disabled="props.readonly"
                :value="selectedNode.dataSourceKey ?? ''"
                data-inspector-datasource-key
                @change="
                  updateNode(selectedNode.id, {
                    dataSourceKey: ($event.target as HTMLInputElement).value.trim() || undefined,
                  })
                "
              />
              <datalist id="vebk-sd-datasources">
                <option v-for="k in availableDataSourceKeys" :key="k" :value="k" />
              </datalist>
            </div>
            <div class="vebk-screen-designer__field">
              <label>插槽覆盖</label>
              <input
                type="text"
                class="vebk-screen-designer__input"
                placeholder="可选 slot 名称"
                :disabled="props.readonly"
                :value="selectedNode.slot ?? ''"
                @change="
                  updateNode(selectedNode.id, {
                    slot: ($event.target as HTMLInputElement).value || undefined,
                  })
                "
              />
            </div>
          </div>

          <div v-if="isLinkageWidget" class="vebk-screen-designer__field">
            <label>下钻联动维度 (linkageDimension)</label>
            <input
              type="text"
              list="vebk-sd-linkage-dims"
              class="vebk-screen-designer__input"
              placeholder="如 region / zone / category"
              :disabled="props.readonly"
              :value="selectedNode.props?.linkageDimension ?? ''"
              data-inspector-linkage-dimension
              @change="
                updateNodeProps(selectedNode.id, {
                  linkageDimension: ($event.target as HTMLInputElement).value.trim() || undefined,
                })
              "
            />
            <datalist id="vebk-sd-linkage-dims">
              <option value="region" />
              <option value="zone" />
              <option value="category" />
              <option value="hour" />
            </datalist>
          </div>

          <!-- Context quick props for metric-card -->
          <template v-if="selectedNode.type === 'metric-card'">
            <div class="vebk-screen-designer__field-row">
              <div class="vebk-screen-designer__field">
                <label>指标数值</label>
                <input
                  type="number"
                  step="any"
                  class="vebk-screen-designer__input"
                  :disabled="props.readonly"
                  :value="selectedNode.props?.value ?? 0"
                  @change="
                    updateNodeProps(selectedNode.id, {
                      value: Number(($event.target as HTMLInputElement).value),
                    })
                  "
                />
              </div>
              <div class="vebk-screen-designer__field">
                <label>单位</label>
                <input
                  type="text"
                  class="vebk-screen-designer__input"
                  :disabled="props.readonly"
                  :value="selectedNode.props?.unit ?? ''"
                  @change="
                    updateNodeProps(selectedNode.id, {
                      unit: ($event.target as HTMLInputElement).value,
                    })
                  "
                />
              </div>
            </div>
          </template>

          <!-- Context quick props for video-wall -->
          <div v-if="selectedNode.type === 'video-wall'" class="vebk-screen-designer__field">
            <label>分屏宫格</label>
            <select
              class="vebk-screen-designer__select vebk-screen-designer__select--full"
              :disabled="props.readonly"
              :value="selectedNode.props?.layout ?? 4"
              @change="
                updateNodeProps(selectedNode.id, {
                  layout: Number(($event.target as HTMLSelectElement).value),
                })
              "
            >
              <option :value="1">1 路单画面</option>
              <option :value="4">4 宫格</option>
              <option :value="9">9 宫格</option>
            </select>
          </div>

          <!-- Context quick props for decoration -->
          <template v-if="selectedNode.type === 'decoration'">
            <div class="vebk-screen-designer__field-row">
              <div class="vebk-screen-designer__field">
                <label>装饰类型</label>
                <select
                  class="vebk-screen-designer__select vebk-screen-designer__select--full"
                  :disabled="props.readonly"
                  :value="selectedNode.props?.type ?? 'section-title'"
                  data-inspector-decoration-type
                  @change="handleDecorationTypeChange"
                >
                  <option v-for="[v, l] in DECORATION_TYPE_OPTIONS" :key="v" :value="v">{{ l }}</option>
                </select>
              </div>
              <div v-if="activeDecorationSubOptions.length > 0" class="vebk-screen-designer__field">
                <label>子样式</label>
                <select
                  class="vebk-screen-designer__select vebk-screen-designer__select--full"
                  :disabled="props.readonly"
                  :value="selectedNode.props?.variant ?? activeDecorationSubOptions[0][0]"
                  data-inspector-decoration-variant
                  @change="
                    updateNodeProps(selectedNode.id, {
                      variant: ($event.target as HTMLSelectElement).value,
                    })
                  "
                >
                  <option v-for="[v, l] in activeDecorationSubOptions" :key="v" :value="v">{{ l }}</option>
                </select>
              </div>
            </div>
            <div class="vebk-screen-designer__field-row">
              <div class="vebk-screen-designer__field">
                <label>装饰文案</label>
                <input
                  type="text"
                  class="vebk-screen-designer__input"
                  :disabled="props.readonly"
                  :value="selectedNode.props?.title ?? ''"
                  @change="
                    updateNodeProps(selectedNode.id, {
                      title: ($event.target as HTMLInputElement).value,
                    })
                  "
                />
              </div>
              <div class="vebk-screen-designer__field">
                <label>编码 / 副文案</label>
                <input
                  type="text"
                  class="vebk-screen-designer__input"
                  :disabled="props.readonly"
                  :value="selectedNode.props?.subtitle ?? ''"
                  @change="
                    updateNodeProps(selectedNode.id, {
                      subtitle: ($event.target as HTMLInputElement).value,
                    })
                  "
                />
              </div>
            </div>
            <div
              v-if="selectedNode.props?.type === 'kpi-pedestal'"
              class="vebk-screen-designer__field-row"
            >
              <div class="vebk-screen-designer__field">
                <label>核心数值</label>
                <input
                  type="text"
                  class="vebk-screen-designer__input"
                  :disabled="props.readonly"
                  :value="selectedNode.props?.value ?? '99.4'"
                  @change="
                    updateNodeProps(selectedNode.id, {
                      value: ($event.target as HTMLInputElement).value,
                    })
                  "
                />
              </div>
              <div class="vebk-screen-designer__field">
                <label>单位</label>
                <input
                  type="text"
                  class="vebk-screen-designer__input"
                  :disabled="props.readonly"
                  :value="selectedNode.props?.unit ?? '%'"
                  @change="
                    updateNodeProps(selectedNode.id, {
                      unit: ($event.target as HTMLInputElement).value,
                    })
                  "
                />
              </div>
            </div>
            <div class="vebk-screen-designer__field">
              <label>节点动效覆写</label>
              <select
                class="vebk-screen-designer__select vebk-screen-designer__select--full"
                :disabled="props.readonly"
                :value="
                  selectedNode.props?.animated === undefined
                    ? 'inherit'
                    : selectedNode.props.animated
                      ? 'true'
                      : 'false'
                "
                @change="handleNodeAnimatedSelect"
              >
                <option value="inherit">跟随画布全局 ({{ schema.animated ? '开' : '关' }})</option>
                <option value="true">强制开启</option>
                <option value="false">强制关闭</option>
              </select>
            </div>
          </template>

          <!-- Raw Props JSON Editor -->
          <div class="vebk-screen-designer__field">
            <label>组件 Props (JSON)</label>
            <textarea
              v-model="propsJsonDraft"
              rows="8"
              class="vebk-screen-designer__textarea"
              :disabled="props.readonly"
              data-inspector-props-json
            />
            <div v-if="propsJsonError" class="vebk-screen-designer__error">
              {{ propsJsonError }}
            </div>
            <button
              type="button"
              class="vebk-screen-designer__btn vebk-screen-designer__btn--full"
              :disabled="props.readonly"
              data-inspector-apply-props
              @click="applyPropsJson"
            >
              应用 Props JSON
            </button>
          </div>
        </div>

        <!-- Screen Global Settings -->
        <div v-else-if="inspectorTab === 'screen'" class="vebk-screen-designer__panel-scroll" data-inspector-screen-form>
          <div class="vebk-screen-designer__field">
            <label>大屏 ID</label>
            <input
              type="text"
              class="vebk-screen-designer__input"
              :disabled="props.readonly"
              :value="schema.id"
              @change="
                updateScreenMeta({ id: ($event.target as HTMLInputElement).value.trim() || 'vebk-screen' })
              "
            />
          </div>
          <div class="vebk-screen-designer__field">
            <label>大屏主标题</label>
            <input
              type="text"
              class="vebk-screen-designer__input"
              :disabled="props.readonly"
              :value="schema.title"
              data-inspector-screen-title
              @input="updateScreenMeta({ title: ($event.target as HTMLInputElement).value })"
            />
          </div>
          <div class="vebk-screen-designer__field">
            <label>副标题</label>
            <input
              type="text"
              class="vebk-screen-designer__input"
              :disabled="props.readonly"
              :value="schema.subtitle ?? ''"
              @input="updateScreenMeta({ subtitle: ($event.target as HTMLInputElement).value })"
            />
          </div>
          <div class="vebk-screen-designer__field-row">
            <div class="vebk-screen-designer__field">
              <label>页眉风格</label>
              <select
                class="vebk-screen-designer__select vebk-screen-designer__select--full"
                :disabled="props.readonly"
                :value="schema.headerVariant ?? 'tech'"
                data-inspector-header-variant
                @change="
                  updateScreenMeta({
                    headerVariant: ($event.target as HTMLSelectElement).value as ScreenHeaderVariant,
                  })
                "
              >
                <option v-for="[v, l] in HEADER_VARIANT_OPTIONS" :key="v" :value="v">{{ l }}</option>
              </select>
            </div>
            <div class="vebk-screen-designer__field">
              <label>默认面板边框</label>
              <select
                class="vebk-screen-designer__select vebk-screen-designer__select--full"
                :disabled="props.readonly"
                :value="schema.panelVariant ?? 'tech'"
                data-inspector-panel-variant
                @change="
                  updateScreenMeta({
                    panelVariant: ($event.target as HTMLSelectElement).value as ScreenPanelVariant,
                  })
                "
              >
                <option v-for="[v, l] in PANEL_VARIANT_OPTIONS" :key="v" :value="v">{{ l }}</option>
              </select>
            </div>
          </div>
          <div class="vebk-screen-designer__field-row">
            <div class="vebk-screen-designer__field">
              <label>缩放模式</label>
              <select
                class="vebk-screen-designer__select vebk-screen-designer__select--full"
                :disabled="props.readonly"
                :value="schema.scaleMode ?? 'responsive'"
                @change="
                  updateScreenMeta({
                    scaleMode: ($event.target as HTMLSelectElement).value as ScreenScaleMode,
                  })
                "
              >
                <option value="responsive">responsive 响应式</option>
                <option value="fit">fit 等比适配</option>
                <option value="fill">fill 铺满拉伸</option>
                <option value="scroll-y">scroll-y 纵向滚动</option>
              </select>
            </div>
            <div class="vebk-screen-designer__field">
              <label>装饰流光动效</label>
              <button
                type="button"
                class="vebk-screen-designer__btn"
                :class="{ 'is-active': Boolean(schema.animated) }"
                :disabled="props.readonly"
                data-inspector-screen-animated
                @click="updateScreenMeta({ animated: !schema.animated })"
              >
                {{ schema.animated ? '已开启 (animated)' : '已关闭 (默认静音)' }}
              </button>
            </div>
          </div>
          <div class="vebk-screen-designer__field-row">
            <div class="vebk-screen-designer__field">
              <label>设计宽度</label>
              <input
                type="number"
                min="640"
                class="vebk-screen-designer__input"
                :disabled="props.readonly"
                :value="designWidth"
                @change="
                  updateScreenMeta({
                    designWidth: Math.max(640, Number(($event.target as HTMLInputElement).value)),
                  })
                "
              />
            </div>
            <div class="vebk-screen-designer__field">
              <label>设计高度</label>
              <input
                type="number"
                min="480"
                class="vebk-screen-designer__input"
                :disabled="props.readonly"
                :value="designHeight"
                @change="
                  updateScreenMeta({
                    designHeight: Math.max(480, Number(($event.target as HTMLInputElement).value)),
                  })
                "
              />
            </div>
          </div>
          <div class="vebk-screen-designer__field-row">
            <div class="vebk-screen-designer__field">
              <label>栅格列数</label>
              <input
                type="number"
                min="6"
                max="48"
                class="vebk-screen-designer__input"
                :disabled="props.readonly"
                :value="schema.gridColumns ?? 24"
                @change="
                  updateScreenMeta({
                    gridColumns: Math.max(6, Math.min(48, Number(($event.target as HTMLInputElement).value))),
                  })
                "
              />
            </div>
            <div class="vebk-screen-designer__field">
              <label>栅格间距 (px)</label>
              <input
                type="number"
                min="0"
                max="48"
                class="vebk-screen-designer__input"
                :disabled="props.readonly"
                :value="schema.gridGap ?? 14"
                @change="
                  updateScreenMeta({
                    gridGap: Math.max(0, Number(($event.target as HTMLInputElement).value)),
                  })
                "
              />
            </div>
          </div>
        </div>

        <!-- Screen Theme Studio -->
        <div v-else class="vebk-screen-designer__panel-scroll" data-inspector-theme-studio>
          <div class="vebk-screen-designer__contrast-box">
            <span>文本/背景对比度</span>
            <strong
              :class="
                (themeContrastRatio ?? 0) >= 7
                  ? 'is-aaa'
                  : (themeContrastRatio ?? 0) >= 4.5
                    ? 'is-aa'
                    : 'is-low'
              "
            >
              {{ themeContrastRatio ? `${themeContrastRatio}:1` : '--' }}
              ({{
                (themeContrastRatio ?? 0) >= 7
                  ? 'AAA'
                  : (themeContrastRatio ?? 0) >= 4.5
                    ? 'AA'
                    : '偏低'
              }})
            </strong>
          </div>

          <div
            v-for="field in SCREEN_THEME_TOKEN_FIELDS"
            :key="field.key"
            class="vebk-screen-designer__token-row"
          >
            <label :title="field.key">{{ field.label }}</label>
            <div class="vebk-screen-designer__token-inputs">
              <input
                type="color"
                class="vebk-screen-designer__color-picker"
                :disabled="props.readonly"
                :value="toHexColorInput(effectiveTokens[field.key] ?? '#00e5ff')"
                @input="updateThemeToken(field.key, ($event.target as HTMLInputElement).value)"
              />
              <input
                type="text"
                class="vebk-screen-designer__input"
                :disabled="props.readonly"
                :value="effectiveTokens[field.key] ?? ''"
                :data-theme-token="field.key"
                @change="updateThemeToken(field.key, ($event.target as HTMLInputElement).value)"
              />
            </div>
          </div>

          <div class="vebk-screen-designer__field-row">
            <button
              type="button"
              class="vebk-screen-designer__btn"
              data-theme-export-css
              @click="copyThemeExport('css')"
            >
              复制 CSS
            </button>
            <button
              type="button"
              class="vebk-screen-designer__btn"
              data-theme-export-json
              @click="copyThemeExport('json')"
            >
              复制 JSON
            </button>
          </div>
          <button
            type="button"
            class="vebk-screen-designer__btn vebk-screen-designer__btn--full"
            :disabled="props.readonly || !schema.themeTokens"
            data-theme-reset
            @click="resetThemeTokens()"
          >
            重置为当前预设默认令牌
          </button>
          <div v-if="themeFeedback" class="vebk-screen-designer__feedback is-ok">
            {{ themeFeedback }}
          </div>
        </div>
      </aside>
    </div>

    <!-- Schema JSON & Vue 3 SFC Codegen Modal (in-root overlay, Shadow DOM & micro-frontend safe) -->
    <div
      v-if="jsonModalOpen"
      class="vebk-screen-designer__modal-mask"
      role="dialog"
      aria-modal="true"
      aria-label="ScreenSchema JSON 与 Vue SFC 出码"
      @click.self="closeJsonModal"
    >
      <div class="vebk-screen-designer__modal">
        <div class="vebk-screen-designer__modal-header">
          <div class="vebk-screen-designer__segmented" role="tablist">
            <button
              type="button"
              role="tab"
              :aria-selected="codeModalTab === 'json'"
              class="vebk-screen-designer__seg-btn"
              :class="{ 'is-active': codeModalTab === 'json' }"
              data-code-tab="json"
              @click="codeModalTab = 'json'"
            >
              ScreenSchema JSON
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="codeModalTab === 'sfc'"
              class="vebk-screen-designer__seg-btn"
              :class="{ 'is-active': codeModalTab === 'sfc' }"
              data-code-tab="sfc"
              @click="codeModalTab = 'sfc'"
            >
              Vue 3 SFC 出码
            </button>
          </div>
          <button
            type="button"
            class="vebk-screen-designer__icon-btn"
            aria-label="关闭弹窗"
            @click="closeJsonModal"
          >
            ×
          </button>
        </div>

        <template v-if="codeModalTab === 'json'">
          <textarea
            v-model="jsonDraft"
            rows="16"
            class="vebk-screen-designer__textarea vebk-screen-designer__textarea--code"
            data-designer-json-textarea
          />
        </template>

        <template v-else>
          <div class="vebk-screen-designer__toolbar-group">
            <span class="vebk-screen-designer__layer-sub">出码形态:</span>
            <button
              type="button"
              class="vebk-screen-designer__mini-btn"
              :class="{ 'is-active': sfcMode === 'renderer' }"
              data-sfc-mode="renderer"
              @click="sfcMode = 'renderer'"
            >
              ScreenRenderer 声明式
            </button>
            <button
              type="button"
              class="vebk-screen-designer__mini-btn"
              :class="{ 'is-active': sfcMode === 'components' }"
              data-sfc-mode="components"
              @click="sfcMode = 'components'"
            >
              显式 Pro-Code 组件树
            </button>
          </div>
          <textarea
            readonly
            :value="sfcCodeOutput"
            rows="16"
            class="vebk-screen-designer__textarea vebk-screen-designer__textarea--code"
            data-designer-sfc-textarea
          />
        </template>

        <div
          v-if="jsonFeedback"
          class="vebk-screen-designer__feedback"
          :class="`is-${jsonFeedback.type}`"
          data-designer-json-feedback
        >
          <div v-for="(msg, i) in jsonFeedback.messages" :key="i">{{ msg }}</div>
        </div>

        <div class="vebk-screen-designer__modal-footer">
          <template v-if="codeModalTab === 'json'">
            <button type="button" class="vebk-screen-designer__btn" @click="copyExportedJson">
              复制 JSON
            </button>
            <button type="button" class="vebk-screen-designer__btn" @click="downloadExportedJson">
              下载 .json
            </button>
            <button
              type="button"
              class="vebk-screen-designer__btn vebk-screen-designer__btn--primary"
              :disabled="props.readonly"
              data-designer-action="import-json"
              @click="submitImportJson"
            >
              校验并导入 Schema
            </button>
          </template>
          <template v-else>
            <button
              type="button"
              class="vebk-screen-designer__btn"
              data-designer-action="copy-sfc"
              @click="copyExportedSfc"
            >
              复制 Vue SFC
            </button>
            <button
              type="button"
              class="vebk-screen-designer__btn vebk-screen-designer__btn--primary"
              data-designer-action="download-sfc"
              @click="downloadExportedSfc"
            >
              下载 .vue 文件
            </button>
          </template>
        </div>
      </div>
    </div>

    <!-- Shortcuts Cheat-Sheet Modal (in-root overlay) -->
    <div
      v-if="shortcutsOpen"
      class="vebk-screen-designer__modal-mask"
      role="dialog"
      aria-modal="true"
      aria-label="编排器快捷键速查"
      @click.self="shortcutsOpen = false"
    >
      <div class="vebk-screen-designer__modal vebk-screen-designer__modal--narrow">
        <div class="vebk-screen-designer__modal-header">
          <strong>编排器快捷键速查</strong>
          <button type="button" class="vebk-screen-designer__icon-btn" aria-label="关闭" @click="shortcutsOpen = false">
            ×
          </button>
        </div>
        <div class="vebk-screen-designer__shortcut-list">
          <div v-for="[keys, desc] in SHORTCUT_ITEMS" :key="keys" class="vebk-screen-designer__shortcut-row">
            <code>{{ keys }}</code>
            <span>{{ desc }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
