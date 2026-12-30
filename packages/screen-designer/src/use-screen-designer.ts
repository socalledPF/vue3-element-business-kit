import { computed, getCurrentScope, onScopeDispose, ref } from 'vue'
import { getScreenWidget, listScreenWidgets } from '@vebk/screen'
import {
  clampNumber,
  computeAlignedRect,
  computeBatchAlignedRects,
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
  sanitizeThemeTokens,
  serializeScreenSchema,
  validateScreenSchema,
} from './schema-protocol'
import { generateScreenSfc } from './sfc-codegen'
import { exportScreenThemeCss } from './theme-studio'
import type {
  AddWidgetOptions,
  DesignerAlignAction,
  DesignerLayerAction,
  DesignerPresetTemplate,
  DesignerRect,
  DesignerSnapGuide,
  GenerateScreenSfcOptions,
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

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage
    }
  } catch {
    return null
  }
  return null
}

export function useScreenDesigner(options: UseScreenDesignerOptions = {}) {
  const gridSnap = ref(options.gridSnap ?? 16)
  const maxHistory = Math.max(5, options.maxHistory ?? 50)
  const draftKey = options.draftKey?.trim() || ''
  const templates = computed<DesignerPresetTemplate[]>(() =>
    options.templates && options.templates.length > 0 ? options.templates : DESIGNER_PRESET_TEMPLATES,
  )

  const schema = ref<ScreenSchema>(
    cloneScreenSchema(options.initialSchema ?? createDefaultScreenSchema()),
  )
  const selectedNodeIds = ref<string[]>(schema.value.nodes[0] ? [schema.value.nodes[0].id] : [])
  const clipboard = ref<ScreenNodeSchema[]>([])
  const paletteQuery = ref('')
  const previewMode = ref(false)
  const snapEnabled = ref(true)
  const showGridLines = ref(true)
  const zoom = ref(1)
  const activeGuides = ref<DesignerSnapGuide[]>([])
  const hasDraft = ref(false)
  const draftSavedAt = ref<number | null>(null)
  let draftTimer: ReturnType<typeof setTimeout> | null = null

  function readStoredDraft(): { savedAt: number; schema: ScreenSchema } | null {
    if (!draftKey) return null
    const storage = getSafeStorage()
    if (!storage) return null
    try {
      const raw = storage.getItem(draftKey)
      if (!raw) return null
      const parsed = JSON.parse(raw) as { savedAt?: unknown; schema?: unknown }
      const checked = validateScreenSchema(parsed?.schema)
      if (!checked.valid || !checked.schema) return null
      return {
        savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
        schema: checked.schema,
      }
    } catch {
      return null
    }
  }

  function detectExistingDraft() {
    const stored = readStoredDraft()
    if (stored) {
      hasDraft.value = true
      draftSavedAt.value = stored.savedAt
    } else {
      hasDraft.value = false
      draftSavedAt.value = null
    }
  }

  detectExistingDraft()

  function saveDraftNow() {
    if (!draftKey) return
    const storage = getSafeStorage()
    if (!storage) return
    try {
      const savedAt = Date.now()
      const payload = {
        savedAt,
        schema: JSON.parse(serializeScreenSchema(schema.value, false)),
      }
      storage.setItem(draftKey, JSON.stringify(payload))
      draftSavedAt.value = savedAt
    } catch {
      // Ignore quota / private browsing errors
    }
  }

  function scheduleDraftSave() {
    if (!draftKey) return
    if (draftTimer) clearTimeout(draftTimer)
    draftTimer = setTimeout(() => {
      draftTimer = null
      saveDraftNow()
    }, 350)
  }

  function clearDraft() {
    if (draftTimer) {
      clearTimeout(draftTimer)
      draftTimer = null
    }
    hasDraft.value = false
    draftSavedAt.value = null
    if (!draftKey) return
    const storage = getSafeStorage()
    try {
      storage?.removeItem(draftKey)
    } catch {
      // Ignore storage errors
    }
  }

  function restoreDraft(): boolean {
    const stored = readStoredDraft()
    if (!stored) return false
    hasDraft.value = false
    replaceSchema(stored.schema, true)
    return true
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      if (draftTimer) {
        clearTimeout(draftTimer)
        draftTimer = null
      }
    })
  }

  const history = ref<ScreenSchema[]>([cloneScreenSchema(schema.value)])
  const historyIndex = ref(0)

  const canUndo = computed(() => historyIndex.value > 0)
  const canRedo = computed(() => historyIndex.value < history.value.length - 1)
  const canPaste = computed(() => clipboard.value.length > 0)

  const selectedNodeId = computed<string | null>({
    get: () => selectedNodeIds.value[selectedNodeIds.value.length - 1] ?? null,
    set: (id) => selectNode(id),
  })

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

  const selectedNodes = computed<ScreenNodeSchema[]>(() => {
    if (selectedNodeIds.value.length === 0) return []
    const set = new Set(selectedNodeIds.value)
    return schema.value.nodes.filter((n) => set.has(n.id))
  })

  const selectedNode = computed<ScreenNodeSchema | null>(() => {
    const primaryId = selectedNodeId.value
    if (!primaryId) return null
    return schema.value.nodes.find((n) => n.id === primaryId) ?? null
  })

  const canGroup = computed(() => selectedNodes.value.length >= 2)
  const canUngroup = computed(() => selectedNodes.value.some((n) => Boolean(n.groupId)))

  function pruneSelection() {
    const existing = new Set(schema.value.nodes.map((n) => n.id))
    const next = selectedNodeIds.value.filter((id) => existing.has(id))
    selectedNodeIds.value = next.length > 0 ? next : schema.value.nodes[0] ? [schema.value.nodes[0].id] : []
  }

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
    scheduleDraftSave()
    notifyChange()
  }

  function nextUniqueNodeId(type: string, extraUsed?: Set<string>): string {
    const existing = new Set(schema.value.nodes.map((n) => n.id))
    if (extraUsed) {
      for (const id of extraUsed) existing.add(id)
    }
    let seq = existing.size + 1
    let candidate = `${type}-${seq}`
    while (existing.has(candidate)) {
      seq += 1
      candidate = `${type}-${seq}`
    }
    return candidate
  }

  function nextUniqueGroupId(): string {
    const used = new Set(schema.value.nodes.map((n) => n.groupId).filter(Boolean))
    let seq = 1
    while (used.has(`group-${seq}`)) seq += 1
    return `group-${seq}`
  }

  function maxZIndex(): number {
    return schema.value.nodes.reduce(
      (max, node, index) => Math.max(max, node.rect?.zIndex ?? index + 1),
      0,
    )
  }

  function expandGroupIds(id: string): string[] {
    const target = schema.value.nodes.find((n) => n.id === id)
    if (!target) return []
    if (!target.groupId) return [id]
    const members = schema.value.nodes
      .filter((n) => n.groupId === target.groupId && n.id !== id)
      .map((n) => n.id)
    return [...members, id]
  }

  function selectNode(id: string | null, opts: { additive?: boolean; ignoreGroup?: boolean } = {}) {
    if (!id) {
      selectedNodeIds.value = []
      return
    }
    const targetIds = opts.ignoreGroup ? [id] : expandGroupIds(id)
    if (targetIds.length === 0) return

    if (opts.additive) {
      const current = new Set(selectedNodeIds.value)
      const allPresent = targetIds.every((item) => current.has(item))
      if (allPresent) {
        for (const item of targetIds) current.delete(item)
        selectedNodeIds.value = Array.from(current)
      } else {
        for (const item of targetIds) current.add(item)
        selectedNodeIds.value = Array.from(current)
      }
      return
    }

    selectedNodeIds.value = targetIds
  }

  function selectNodes(ids: string[]) {
    const existing = new Set(schema.value.nodes.map((n) => n.id))
    const unique: string[] = []
    const seen = new Set<string>()
    for (const id of ids) {
      if (existing.has(id) && !seen.has(id)) {
        seen.add(id)
        unique.push(id)
      }
    }
    selectedNodeIds.value = unique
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
    selectedNodeIds.value = [node.id]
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

  function toggleNodeLock(id: string, nextLocked?: boolean): boolean {
    const node = schema.value.nodes.find((n) => n.id === id)
    if (!node) return false
    const locked = nextLocked !== undefined ? nextLocked : !node.locked
    return updateNode(id, { locked: locked || undefined }, true)
  }

  function toggleSelectedLock(): boolean {
    if (selectedNodes.value.length === 0) return false
    const allLocked = selectedNodes.value.every((n) => Boolean(n.locked))
    const target = !allLocked
    const selSet = new Set(selectedNodeIds.value)
    schema.value = {
      ...schema.value,
      nodes: schema.value.nodes.map((n) =>
        selSet.has(n.id) ? { ...n, locked: target || undefined } : n,
      ),
    }
    pushSnapshot()
    return true
  }

  function groupSelectedNodes(): string | null {
    if (selectedNodes.value.length < 2) return null
    const gid = nextUniqueGroupId()
    const selSet = new Set(selectedNodeIds.value)
    schema.value = {
      ...schema.value,
      nodes: schema.value.nodes.map((n) => (selSet.has(n.id) ? { ...n, groupId: gid } : n)),
    }
    pushSnapshot()
    return gid
  }

  function ungroupSelectedNodes(): boolean {
    const targetGroups = new Set(
      selectedNodes.value.map((n) => n.groupId).filter((g): g is string => Boolean(g)),
    )
    if (targetGroups.size === 0) return false
    schema.value = {
      ...schema.value,
      nodes: schema.value.nodes.map((n) =>
        n.groupId && targetGroups.has(n.groupId) ? { ...n, groupId: undefined } : n,
      ),
    }
    pushSnapshot()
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
    if (!node || node.locked) return false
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
    if (!node || node.locked) return false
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

  function updateNodesRects(
    patches: Record<string, Partial<DesignerRect>>,
    recordHistory = true,
  ): boolean {
    const designWidth = schema.value.designWidth ?? 1920
    const designHeight = schema.value.designHeight ?? 1080
    let changed = false
    const nextNodes = schema.value.nodes.map((node) => {
      const patch = patches[node.id]
      if (!patch || node.locked) return node
      changed = true
      const current = node.rect ?? { x: 20, y: 20, w: 420, h: 240, zIndex: 1 }
      const nextW = clampNumber(Math.round(patch.w ?? current.w), 160, designWidth)
      const nextH = clampNumber(Math.round(patch.h ?? current.h), 100, designHeight)
      const nextX = clampNumber(Math.round(patch.x ?? current.x), 0, Math.max(0, designWidth - nextW))
      const nextY = clampNumber(Math.round(patch.y ?? current.y), 0, Math.max(0, designHeight - nextH))
      const nextZ = patch.zIndex !== undefined ? Math.max(1, Math.round(patch.zIndex)) : current.zIndex
      return {
        ...node,
        rect: { x: nextX, y: nextY, w: nextW, h: nextH, zIndex: nextZ },
      }
    })
    if (!changed) return false
    schema.value = { ...schema.value, nodes: nextNodes }
    if (recordHistory) {
      pushSnapshot()
    } else {
      notifyChange()
    }
    return true
  }

  function commitCurrentSnapshot() {
    pushSnapshot()
  }

  function removeNode(id: string): boolean {
    const index = schema.value.nodes.findIndex((n) => n.id === id)
    if (index === -1) return false
    if (schema.value.nodes[index].locked) return false

    const nextNodes = schema.value.nodes.filter((n) => n.id !== id)
    schema.value = {
      ...schema.value,
      nodes: nextNodes,
    }
    selectedNodeIds.value = selectedNodeIds.value.filter((sid) => sid !== id)
    if (selectedNodeIds.value.length === 0 && nextNodes.length > 0) {
      const fallback = nextNodes[Math.max(0, index - 1)]?.id ?? nextNodes[0].id
      selectedNodeIds.value = [fallback]
    }
    pushSnapshot()
    return true
  }

  function removeSelectedNodes(): number {
    if (selectedNodeIds.value.length === 0) return 0
    const selSet = new Set(selectedNodeIds.value)
    const removable = schema.value.nodes.filter((n) => selSet.has(n.id) && !n.locked)
    if (removable.length === 0) return 0
    const removeSet = new Set(removable.map((n) => n.id))
    const nextNodes = schema.value.nodes.filter((n) => !removeSet.has(n.id))
    schema.value = { ...schema.value, nodes: nextNodes }
    pruneSelection()
    pushSnapshot()
    return removable.length
  }

  function duplicateNode(id: string): ScreenNodeSchema | null {
    const source = schema.value.nodes.find((n) => n.id === id)
    if (!source) return null

    const designWidth = schema.value.designWidth ?? 1920
    const designHeight = schema.value.designHeight ?? 1080
    const copy = clonePlainValue(source)
    copy.id = nextUniqueNodeId(source.type)
    copy.title = source.title ? `${source.title} (副本)` : undefined
    copy.locked = undefined
    copy.groupId = undefined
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
    selectedNodeIds.value = [copy.id]
    pushSnapshot()
    return copy
  }

  function copySelectedNodes(): number {
    if (selectedNodes.value.length === 0) return 0
    clipboard.value = selectedNodes.value.map((n) => clonePlainValue(n))
    return clipboard.value.length
  }

  function pasteNodes(): ScreenNodeSchema[] {
    if (clipboard.value.length === 0) return []
    const designWidth = schema.value.designWidth ?? 1920
    const designHeight = schema.value.designHeight ?? 1080
    const usedIds = new Set<string>()
    const groupMap = new Map<string, string>()
    let z = maxZIndex()

    const pasted: ScreenNodeSchema[] = clipboard.value.map((src) => {
      const copy = clonePlainValue(src)
      const nextId = nextUniqueNodeId(src.type, usedIds)
      usedIds.add(nextId)
      copy.id = nextId
      copy.locked = undefined
      if (src.groupId) {
        if (!groupMap.has(src.groupId)) {
          groupMap.set(src.groupId, nextUniqueGroupId())
        }
        copy.groupId = groupMap.get(src.groupId)
      }
      if (copy.rect) {
        z += 1
        copy.rect = {
          ...copy.rect,
          x: clampNumber(copy.rect.x + 24, 0, Math.max(0, designWidth - copy.rect.w)),
          y: clampNumber(copy.rect.y + 24, 0, Math.max(0, designHeight - copy.rect.h)),
          zIndex: z,
        }
      }
      return copy
    })

    schema.value = {
      ...schema.value,
      nodes: [...schema.value.nodes, ...pasted],
    }
    selectedNodeIds.value = pasted.map((n) => n.id)
    pushSnapshot()
    return pasted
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
    if (!node?.rect || node.locked) return false
    const aligned = computeAlignedRect(
      node.rect,
      action,
      schema.value.designWidth ?? 1920,
      schema.value.designHeight ?? 1080,
    )
    return updateNodeRect(id, aligned, true)
  }

  function alignSelectedNodes(action: DesignerAlignAction): boolean {
    const targets = selectedNodes.value
      .filter((n) => n.rect && !n.locked)
      .map((n) => ({ id: n.id, rect: n.rect! }))
    if (targets.length === 0) return false
    const patches = computeBatchAlignedRects(
      targets,
      action,
      schema.value.designWidth ?? 1920,
      schema.value.designHeight ?? 1080,
    )
    return updateNodesRects(patches, true)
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

  function updateThemeToken(tokenKey: string, value: string): boolean {
    if (!tokenKey.startsWith('--vebk-screen-')) return false
    const next = { ...(schema.value.themeTokens ?? {}) }
    if (value.trim()) {
      next[tokenKey] = value.trim()
    } else {
      delete next[tokenKey]
    }
    const clean = sanitizeThemeTokens(next)
    schema.value = {
      ...schema.value,
      themeTokens: clean,
    }
    pushSnapshot()
    return true
  }

  function resetThemeTokens() {
    if (!schema.value.themeTokens) return
    schema.value = {
      ...schema.value,
      themeTokens: undefined,
    }
    pushSnapshot()
  }

  function replaceSchema(nextSchema: ScreenSchema, recordHistory = true) {
    schema.value = cloneScreenSchema(nextSchema)
    pruneSelection()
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
    pruneSelection()
    scheduleDraftSave()
    notifyChange()
    return true
  }

  function redo(): boolean {
    if (!canRedo.value) return false
    historyIndex.value += 1
    schema.value = cloneScreenSchema(history.value[historyIndex.value])
    pruneSelection()
    scheduleDraftSave()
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

  function generateSfc(sfcOptions?: GenerateScreenSfcOptions): string {
    return generateScreenSfc(schema.value, sfcOptions)
  }

  function exportThemeCss(selector?: string): string {
    return exportScreenThemeCss(schema.value.theme ?? 'cyber-dark', schema.value.themeTokens, selector)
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
    selectedNodeIds,
    selectedNode,
    selectedNodes,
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
    canGroup,
    canUngroup,
    canPaste,
    hasDraft,
    draftSavedAt,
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
    saveDraftNow,
    setZoom,
    togglePreview,
    setActiveGuides,
    clearActiveGuides,
  }
}
