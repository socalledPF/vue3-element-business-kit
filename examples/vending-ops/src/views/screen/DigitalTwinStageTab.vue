<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { ElButton, ElInput, ElTag } from 'element-plus'
import {
  useScreenLinkage,
  useScreenTheme,
  type ScreenDataStatus,
  type ScreenPanelVariant,
  type ScreenStageAdapter,
} from '@vebk/screen'
import {
  createOffline3dStageAdapter,
  createThreeStageAdapter,
  detectWebGLSupport,
  disposeThreeResources,
  resolve3dThemeTokens,
  type Resolved3dTheme,
  type Screen3dCameraPreset,
  type Screen3dHotspot,
  type Screen3dStageAdapter,
  type Screen3dStageData,
  type ThreeCameraLike,
  type ThreeModuleLike,
  type ThreeObject3DLike,
  type ThreeRendererLike,
  type ThreeSceneBuildContext,
} from '@vebk/screen-3d'
import type {
  VendingPhotoBoardRow,
  VendingScreenMetrics,
  VendingVenueNode,
} from '@/composables/useVendingScreenData'
import { resolveAssetUrl } from '@/utils/asset'

const props = defineProps<{
  allMetrics: VendingScreenMetrics
  panelVariant: ScreenPanelVariant
  animated: boolean
  dataStatus: ScreenDataStatus
  updatedAt: number | null
  activeArea: string
  activeCabinetCode: string
}>()

const emit = defineEmits<{
  (e: 'preview-photo', row: VendingPhotoBoardRow): void
}>()

const linkage = useScreenLinkage()
const themeCtx = useScreenTheme()

const sceneMode = ref<'single' | 'fleet'>('single')
const forceWireframe = ref(false)
const searchText = ref('')
const selectedCabinetCode = ref('')
const activeHotspotId = ref<string | null>(null)
const webglSupported = ref(typeof document !== 'undefined' ? detectWebGLSupport(document) : false)

// Live Three.js scene handles for procedural cabinet rack updates
let threeNs: ThreeModuleLike | null = null
let sceneRoot: ThreeObject3DLike | null = null
let cameraRef: ThreeCameraLike | null = null
let rendererRef: ThreeRendererLike | null = null
let dynamicGroup: ThreeObject3DLike | null = null
let lastTheme: Resolved3dTheme | null = null

const filteredVenues = computed<VendingVenueNode[]>(() => {
  const kw = searchText.value.trim().toLowerCase()
  return props.allMetrics.venueNodes.filter((venue) => {
    if (props.activeArea && venue.areaName !== props.activeArea) return false
    if (!kw) return true
    return (
      venue.cabinetCode.toLowerCase().includes(kw) ||
      venue.cabinetName.toLowerCase().includes(kw) ||
      venue.areaName.toLowerCase().includes(kw) ||
      venue.address.toLowerCase().includes(kw)
    )
  })
})

const selectedVenue = computed<VendingVenueNode | null>(() => {
  const targetCode = props.activeCabinetCode || selectedCabinetCode.value
  if (targetCode) {
    const exact = props.allMetrics.venueNodes.find((v) => v.cabinetCode === targetCode)
    if (exact) return exact
  }
  return filteredVenues.value[0] ?? props.allMetrics.venueNodes[0] ?? null
})

watch(
  () => props.activeCabinetCode,
  (code) => {
    if (code) {
      selectedCabinetCode.value = code
    }
  },
  { immediate: true },
)

watch(
  () => selectedVenue.value?.cabinetCode,
  (code) => {
    if (code && !selectedCabinetCode.value) {
      selectedCabinetCode.value = code
    }
  },
  { immediate: true },
)

const selectedCabinetPhotos = computed<VendingPhotoBoardRow[]>(() => {
  const venue = selectedVenue.value
  if (!venue) return []
  return props.allMetrics.recentPhotoRows.filter((row) => row.cabinetCode === venue.cabinetCode)
})

const cameraPresets: Screen3dCameraPreset[] = [
  { id: 'front', label: '正面陈列', position: [0, 3.8, 9.8], target: [0, 2.3, 0], fov: 42 },
  { id: 'iso', label: '轴测全景', position: [8.5, 6.2, 9.6], target: [0, 2.0, 0], fov: 45 },
  { id: 'vision', label: 'AI 镜头特写', position: [2.8, 5.2, 5.4], target: [0, 4.1, 0.3], fov: 38 },
  { id: 'fleet', label: '矩阵俯瞰', position: [0, 14, 18], target: [0, 1.2, 0], fov: 46 },
]

function buildSingleCabinetHotspots(venue: VendingVenueNode | null): Screen3dHotspot[] {
  if (!venue) return []
  const fillSev =
    venue.latestFillRate < venue.fillAlertRate
      ? 'danger'
      : venue.latestFillRate < venue.fillWarnRate
        ? 'warning'
        : 'success'
  const confSev = venue.latestConfidence < venue.reviewBelow ? 'warning' : 'success'
  const statusSev = venue.status === '0' ? 'success' : 'danger'

  return [
    {
      id: `${venue.cabinetCode}:ai-cam`,
      label: '顶部 AI 视觉模组',
      position: [0, 4.85, 1.2],
      value: `置信度 ${venue.latestConfidence}%`,
      severity: confSev,
      category: 'vision',
      meta: { cabinetCode: venue.cabinetCode, detail: `复核阈值 ${venue.reviewBelow}%` },
    },
    {
      id: `${venue.cabinetCode}:upper-rack`,
      label: '上层高频货道',
      position: [-1.45, 3.55, 1.15],
      value: `满载 ${venue.latestFillRate}%`,
      severity: fillSev,
      category: 'shelf',
      meta: { cabinetCode: venue.cabinetCode, detail: `预警线 ${venue.fillWarnRate}%` },
    },
    {
      id: `${venue.cabinetCode}:mid-rack`,
      label: '中层商品陈列',
      position: [1.5, 2.35, 1.15],
      value: `识别 ${venue.latestProductCount} 件`,
      severity: fillSev,
      category: 'shelf',
      meta: { cabinetCode: venue.cabinetCode, detail: `货柜类型 ${venue.cabinetTypeLabel}` },
    },
    {
      id: `${venue.cabinetCode}:lower-rack`,
      label: '下层货道总容',
      position: [-1.4, 1.1, 1.15],
      value: `${venue.slotCount} 格货道`,
      severity: 'normal',
      category: 'capacity',
      meta: { cabinetCode: venue.cabinetCode, detail: `告警线 ${venue.fillAlertRate}%` },
    },
    {
      id: `${venue.cabinetCode}:iot-unit`,
      label: `${venue.areaName} 柜体终端`,
      position: [1.65, 0.55, 1.0],
      value: venue.status === '0' ? '在线运行' : '已停用',
      severity: statusSev,
      category: 'terminal',
      meta: { cabinetCode: venue.cabinetCode, detail: venue.address },
    },
  ]
}

const activeHotspots = computed<Screen3dHotspot[]>(() => {
  if (sceneMode.value === 'fleet') {
    return props.activeArea
      ? props.allMetrics.hotspots3d.filter((h) => h.meta.areaName === props.activeArea)
      : props.allMetrics.hotspots3d
  }
  return buildSingleCabinetHotspots(selectedVenue.value)
})

const stage3dData = computed<Screen3dStageData>(() => ({
  hotspots: activeHotspots.value,
  activeCameraId: sceneMode.value === 'fleet' ? 'fleet' : 'iso',
  meta: {
    mode: sceneMode.value,
    cabinetCode: selectedVenue.value?.cabinetCode ?? '',
  },
}))

function getCabinetAccentHex(cabinetType: string, fallbackAccent: string): string {
  if (cabinetType === '1') return '#00e5ff'
  if (cabinetType === '2') return '#60a5fa'
  if (cabinetType === '3') return '#22c55e'
  return fallbackAccent
}

function getFillColorHex(venue: VendingVenueNode, fallbackAccent: string): string {
  if (venue.latestFillRate < venue.fillAlertRate) return '#ef4444'
  if (venue.latestFillRate < venue.fillWarnRate) return '#f59e0b'
  return getCabinetAccentHex(venue.cabinetType, fallbackAccent)
}

function rebuildProceduralScene() {
  if (!threeNs || !sceneRoot || !dynamicGroup || !lastTheme) return
  const T = threeNs as Record<string, any>
  if (!T.BoxGeometry || !T.MeshStandardMaterial || !T.Mesh) return

  disposeThreeResources(dynamicGroup)
  dynamicGroup.clear?.()

  const theme = lastTheme

  if (sceneMode.value === 'fleet') {
    const items = props.activeArea
      ? props.allMetrics.hotspots3d.filter((h) => h.meta.areaName === props.activeArea)
      : props.allMetrics.hotspots3d

    for (const item of items) {
      const [x, , z] = item.position
      const meta = item.meta
      const height = Math.max(1.4, Math.min(4.2, 1.2 + meta.slotCount / 22))
      const fillHeight = Math.max(0.18, height * (Math.min(100, Math.max(5, meta.fillRate)) / 100))
      const isSelected = selectedVenue.value?.cabinetCode === meta.cabinetCode
      const fillColor =
        meta.fillRate < meta.fillAlertRate
          ? '#ef4444'
          : meta.fillRate < meta.fillWarnRate
            ? '#f59e0b'
            : getCabinetAccentHex(meta.cabinetType, theme.accent)

      const shellGeo = new T.BoxGeometry(1.7, height, 1.2)
      const shellMat = new T.MeshStandardMaterial({
        color: isSelected ? theme.accent : '#1e293b',
        transparent: true,
        opacity: isSelected ? 0.36 : 0.24,
        roughness: 0.35,
        metalness: 0.55,
      })
      const shellMesh = new T.Mesh(shellGeo, shellMat)
      shellMesh.position.set(x, height / 2, z)
      dynamicGroup.add?.(shellMesh)

      const coreGeo = new T.BoxGeometry(1.36, fillHeight, 0.92)
      const coreMat = new T.MeshStandardMaterial({
        color: fillColor,
        emissive: fillColor,
        emissiveIntensity: isSelected ? 0.45 : 0.2,
        roughness: 0.25,
        metalness: 0.35,
      })
      const coreMesh = new T.Mesh(coreGeo, coreMat)
      coreMesh.position.set(x, fillHeight / 2 + 0.04, z)
      dynamicGroup.add?.(coreMesh)
    }
    if (rendererRef && sceneRoot && cameraRef) {
      rendererRef.setClearColor?.(theme.background, 1)
      rendererRef.render?.(sceneRoot, cameraRef)
    }
    return
  }

  // Single-cabinet procedural 3D vending rack driven by real slotCount, fillRate, confidence & cabinetType
  const venue = selectedVenue.value
  const slotCount = venue?.slotCount ?? 24
  const fillRate = venue?.latestFillRate ?? 0
  const confidence = venue?.latestConfidence ?? 0
  const accentHex = venue ? getCabinetAccentHex(venue.cabinetType, theme.accent) : theme.accent
  const fillHex = venue ? getFillColorHex(venue, theme.accent) : theme.accent

  const rackWidth = 3.4
  const rackHeight = 4.6
  const rackDepth = 1.65

  // Illuminated floor pedestal
  const baseGeo = new T.BoxGeometry(rackWidth + 1.1, 0.22, rackDepth + 1.0)
  const baseMat = new T.MeshStandardMaterial({
    color: theme.isDark ? '#0f1d36' : '#cbd5e1',
    metalness: 0.5,
    roughness: 0.35,
  })
  const baseMesh = new T.Mesh(baseGeo, baseMat)
  baseMesh.position.set(0, 0.11, 0)
  dynamicGroup.add?.(baseMesh)

  // Cabinet chassis backplate & side frames
  const frameMat = new T.MeshStandardMaterial({
    color: theme.isDark ? '#172542' : '#475569',
    metalness: 0.65,
    roughness: 0.3,
  })
  const backPlate = new T.Mesh(new T.BoxGeometry(rackWidth, rackHeight, 0.14), frameMat)
  backPlate.position.set(0, rackHeight / 2 + 0.22, -rackDepth / 2)
  dynamicGroup.add?.(backPlate)

  const leftWall = new T.Mesh(new T.BoxGeometry(0.14, rackHeight, rackDepth), frameMat)
  leftWall.position.set(-rackWidth / 2, rackHeight / 2 + 0.22, 0)
  dynamicGroup.add?.(leftWall)

  const rightWall = new T.Mesh(new T.BoxGeometry(0.14, rackHeight, rackDepth), frameMat)
  rightWall.position.set(rackWidth / 2, rackHeight / 2 + 0.22, 0)
  dynamicGroup.add?.(rightWall)

  const topCap = new T.Mesh(new T.BoxGeometry(rackWidth + 0.16, 0.2, rackDepth + 0.1), frameMat)
  topCap.position.set(0, rackHeight + 0.32, 0)
  dynamicGroup.add?.(topCap)

  // Translucent front glass door
  const glassMat = new T.MeshStandardMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.1,
    roughness: 0.1,
    metalness: 0.2,
  })
  const glassDoor = new T.Mesh(new T.BoxGeometry(rackWidth - 0.18, rackHeight - 0.24, 0.04), glassMat)
  glassDoor.position.set(0, rackHeight / 2 + 0.22, rackDepth / 2)
  dynamicGroup.add?.(glassDoor)

  // Procedural shelf trays & product slots matching real slotCount and fillRate
  const rows = Math.max(3, Math.min(6, Math.ceil(slotCount / 8)))
  const cols = Math.max(4, Math.min(8, Math.ceil(slotCount / rows)))
  const totalVisualSlots = Math.min(slotCount, rows * cols)
  const filledSlots = Math.round((totalVisualSlots * Math.max(0, Math.min(100, fillRate))) / 100)

  const shelfMat = new T.MeshStandardMaterial({
    color: theme.isDark ? '#263b5e' : '#94a3b8',
    metalness: 0.5,
    roughness: 0.4,
  })
  const filledMat = new T.MeshStandardMaterial({
    color: fillHex,
    emissive: fillHex,
    emissiveIntensity: 0.28,
    roughness: 0.25,
    metalness: 0.35,
  })
  const emptyMat = new T.MeshStandardMaterial({
    color: theme.isDark ? '#1e293b' : '#cbd5e1',
    transparent: true,
    opacity: 0.28,
    roughness: 0.6,
  })

  const usableHeight = rackHeight - 0.7
  const rowStep = usableHeight / rows
  const usableWidth = rackWidth - 0.5
  const colStep = usableWidth / cols

  let slotIndex = 0
  for (let r = 0; r < rows; r++) {
    const shelfY = 0.55 + r * rowStep
    const shelfMesh = new T.Mesh(new T.BoxGeometry(rackWidth - 0.22, 0.06, rackDepth - 0.22), shelfMat)
    shelfMesh.position.set(0, shelfY, 0)
    dynamicGroup.add?.(shelfMesh)

    for (let c = 0; c < cols; c++) {
      if (slotIndex >= totalVisualSlots) break
      const isFilled = slotIndex < filledSlots
      const itemW = Math.max(0.18, colStep * 0.64)
      const itemH = isFilled ? Math.max(0.24, rowStep * 0.62) : 0.1
      const itemD = Math.max(0.32, rackDepth * 0.48)
      const itemX = -usableWidth / 2 + colStep * (c + 0.5)
      const itemMesh = new T.Mesh(
        new T.BoxGeometry(itemW, itemH, itemD),
        isFilled ? filledMat : emptyMat,
      )
      itemMesh.position.set(itemX, shelfY + itemH / 2 + 0.04, 0.08)
      dynamicGroup.add?.(itemMesh)
      slotIndex += 1
    }
  }

  // Top AI vision camera bar & confidence/status beacon
  const beaconColor =
    venue && venue.status === '1'
      ? '#ef4444'
      : venue && confidence < venue.reviewBelow
        ? '#f59e0b'
        : '#22c55e'
  const camBar = new T.Mesh(
    new T.BoxGeometry(1.4, 0.22, 0.36),
    new T.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.35 }),
  )
  camBar.position.set(0, rackHeight + 0.52, rackDepth / 2 - 0.16)
  dynamicGroup.add?.(camBar)

  if (T.SphereGeometry) {
    const beacon = new T.Mesh(
      new T.SphereGeometry(0.15, 16, 16),
      new T.MeshStandardMaterial({
        color: beaconColor,
        emissive: beaconColor,
        emissiveIntensity: 0.65,
      }),
    )
    beacon.position.set(rackWidth / 2 - 0.25, rackHeight + 0.54, rackDepth / 2 - 0.15)
    dynamicGroup.add?.(beacon)
  }

  if (rendererRef && sceneRoot && cameraRef) {
    rendererRef.setClearColor?.(theme.background, 1)
    rendererRef.render?.(sceneRoot, cameraRef)
  }
}

function handleBuildScene(ctx: ThreeSceneBuildContext) {
  threeNs = ctx.three
  sceneRoot = ctx.scene
  cameraRef = ctx.camera
  rendererRef = ctx.renderer
  lastTheme = ctx.theme
  const T = ctx.three as Record<string, any>
  if (ctx.three.DirectionalLight) {
    const dirLight = new ctx.three.DirectionalLight('#ffffff', 1.15)
    dirLight.position?.set?.(8, 14, 10)
    ctx.scene.add?.(dirLight)
  }
  dynamicGroup = T.Group ? new T.Group() : new ctx.three.Scene()
  ctx.scene.add?.(dynamicGroup)
  rebuildProceduralScene()
}

function handleHotspotSelect(hotspot: Screen3dHotspot) {
  activeHotspotId.value = hotspot.id
  const code = String(hotspot.meta?.cabinetCode ?? '')
  if (code) {
    selectedCabinetCode.value = code
    linkage.emitDrill({
      sourceId: 'vending-3d-twin',
      dimension: 'cabinetCode',
      value: code,
      label: code,
    })
  }
}

function createCurrent3dAdapter(): Screen3dStageAdapter {
  const sharedOptions = {
    cameraPresets,
    initialCameraId: sceneMode.value === 'fleet' ? 'fleet' : 'iso',
    hotspots: activeHotspots.value,
    onBuildScene: handleBuildScene,
    onSelectHotspot: handleHotspotSelect,
    fallbackTitle: 'VendingOps 货柜 3D 数字孪生',
    sourceId: 'vending-3d-twin',
    onDispose: () => {
      dynamicGroup = null
      sceneRoot = null
      cameraRef = null
      rendererRef = null
    },
  }

  if (forceWireframe.value) {
    return createOffline3dStageAdapter(sharedOptions)
  }

  return createThreeStageAdapter({
    ...sharedOptions,
    loadThree: () => import('three') as unknown as Promise<ThreeModuleLike>,
  })
}

const raw3dAdapter = shallowRef<Screen3dStageAdapter>(createCurrent3dAdapter())
const stage3dAdapter = computed<ScreenStageAdapter>(
  () => raw3dAdapter.value as unknown as ScreenStageAdapter,
)

watch(forceWireframe, () => {
  raw3dAdapter.value = createCurrent3dAdapter()
})

watch(
  [selectedVenue, sceneMode, () => props.allMetrics.snapshotAt, () => themeCtx.themeKey.value],
  () => {
    lastTheme = resolve3dThemeTokens(themeCtx.theme.value)
    rebuildProceduralScene()
  },
)

function handleSelectCabinet(venue: VendingVenueNode) {
  selectedCabinetCode.value = venue.cabinetCode
  activeHotspotId.value = null
  linkage.emitDrill({
    sourceId: 'vending-3d-selector',
    dimension: 'cabinetCode',
    value: venue.cabinetCode,
    label: venue.cabinetCode,
  })
}

onBeforeUnmount(() => {
  if (dynamicGroup) {
    disposeThreeResources(dynamicGroup)
    dynamicGroup = null
  }
  sceneRoot = null
  cameraRef = null
  rendererRef = null
  threeNs = null
})
</script>

<template>
  <ScreenGrid :columns="24" :gap="12" row-template="minmax(640px, 1fr)">
    <!-- Left Panel: Real Cabinet Switcher -->
    <div style="grid-column: span 6; min-height: 0">
      <ScreenPanel
        title="货柜孪生选择器"
        :subtitle="`${filteredVenues.length} 台实景货柜`"
        :variant="panelVariant"
        :animated="animated"
        :status="dataStatus"
      >
        <div class="vo-twin-search">
          <ElInput
            v-model="searchText"
            size="small"
            clearable
            placeholder="搜索编码 / 点位 / 片区"
          />
        </div>

        <div class="vo-cabinet-list">
          <button
            v-for="venue in filteredVenues"
            :key="venue.cabinetId"
            type="button"
            class="vo-cabinet-item"
            :class="{
              'is-active': selectedVenue?.cabinetCode === venue.cabinetCode,
              [`is-${venue.severity}`]: true,
            }"
            @click="handleSelectCabinet(venue)"
          >
            <div class="vo-cab-top">
              <span class="vo-cab-code">{{ venue.cabinetCode }}</span>
              <span class="vo-cab-area">{{ venue.areaName }}</span>
            </div>
            <div class="vo-cab-name">{{ venue.cabinetName }}</div>
            <div class="vo-cab-stats tabular-nums">
              <span>满载 {{ venue.latestFillRate }}%</span>
              <span>置信 {{ venue.latestConfidence }}%</span>
              <span>{{ venue.slotCount }} 格</span>
            </div>
          </button>

          <div v-if="filteredVenues.length === 0" class="vo-empty-box">
            当前筛选条件下暂无货柜数据
          </div>
        </div>
      </ScreenPanel>
    </div>

    <!-- Center Stage: @vebk/screen-3d Interactive Twin -->
    <div style="grid-column: span 12; min-height: 0">
      <ScreenPanel
        title="3D 货柜数字孪生舞台"
        :subtitle="
          sceneMode === 'single' && selectedVenue
            ? `${selectedVenue.cabinetCode} | ${selectedVenue.cabinetTypeLabel} | ${selectedVenue.slotCount} 货道`
            : `全网 ${activeHotspots.length} 台货柜空间矩阵`
        "
        :variant="panelVariant"
        :animated="animated"
        :status="dataStatus"
        :updated-at="updatedAt"
        expandable
      >
        <template #extra>
          <div class="vo-twin-actions">
            <button
              type="button"
              class="vo-mini-btn"
              :class="{ 'is-active': sceneMode === 'single' }"
              @click="sceneMode = 'single'"
            >
              单柜货道
            </button>
            <button
              type="button"
              class="vo-mini-btn"
              :class="{ 'is-active': sceneMode === 'fleet' }"
              @click="sceneMode = 'fleet'"
            >
              全网矩阵
            </button>
            <button
              type="button"
              class="vo-mini-btn"
              :class="{ 'is-active': forceWireframe }"
              @click="forceWireframe = !forceWireframe"
            >
              {{ forceWireframe ? '线框模式' : webglSupported ? 'WebGL 3D' : '自动线框' }}
            </button>
          </div>
        </template>

        <div class="vo-twin-stage-wrap">
          <ScreenMapStage
            title="VendingOps 3D 数字孪生"
            :adapter="stage3dAdapter"
            :data="stage3dData"
            height="100%"
            source-id="vending-3d-twin"
          >
            <template #toolbar>
              <ElTag
                size="small"
                effect="dark"
                :type="forceWireframe || !webglSupported ? 'warning' : 'success'"
              >
                {{
                  forceWireframe
                    ? 'Offline 3D 线框降级模式'
                    : webglSupported
                      ? 'Three.js WebGL 实时渲染'
                      : 'WebGL 不可用 (自动降级线框)'
                }}
              </ElTag>
            </template>
          </ScreenMapStage>

          <div class="vo-hotspot-strip">
            <button
              v-for="hs in activeHotspots.slice(0, 6)"
              :key="hs.id"
              type="button"
              class="vo-hotspot-pill"
              :class="{
                'is-active': activeHotspotId === hs.id,
                [`is-${hs.severity ?? 'normal'}`]: true,
              }"
              @click="handleHotspotSelect(hs)"
            >
              <span class="vo-hs-dot" />
              <span>{{ hs.label }}</span>
              <strong v-if="hs.value !== undefined">{{ hs.value }}</strong>
            </button>
          </div>
        </div>
      </ScreenPanel>
    </div>

    <!-- Right Panel: Real Cabinet Specs & Shelf Inspection Photos -->
    <div style="grid-column: span 6; min-height: 0">
      <ScreenPanel
        title="货柜档案与实景货架图"
        :subtitle="selectedVenue?.cabinetCode || '未选择'"
        :variant="panelVariant"
        :animated="animated"
      >
        <div v-if="selectedVenue" class="vo-spec-body">
          <div class="vo-spec-kpi-strip tabular-nums">
            <div class="vo-spec-kpi">
              <span class="vo-spec-k-label">满载率</span>
              <strong
                :class="{
                  'is-danger': selectedVenue.latestFillRate < selectedVenue.fillAlertRate,
                  'is-warn':
                    selectedVenue.latestFillRate >= selectedVenue.fillAlertRate &&
                    selectedVenue.latestFillRate < selectedVenue.fillWarnRate,
                }"
              >
                {{ selectedVenue.latestFillRate }}%
              </strong>
            </div>
            <div class="vo-spec-kpi">
              <span class="vo-spec-k-label">AI 置信度</span>
              <strong>{{ selectedVenue.latestConfidence }}%</strong>
            </div>
            <div class="vo-spec-kpi">
              <span class="vo-spec-k-label">识别商品</span>
              <strong>{{ selectedVenue.latestProductCount }} 件</strong>
            </div>
          </div>

          <div class="vo-spec-grid">
            <div class="vo-spec-row">
              <span>点位名称</span>
              <strong>{{ selectedVenue.cabinetName }}</strong>
            </div>
            <div class="vo-spec-row">
              <span>所属片区</span>
              <strong>{{ selectedVenue.areaName }}</strong>
            </div>
            <div class="vo-spec-row">
              <span>货柜类型</span>
              <strong>{{ selectedVenue.cabinetTypeLabel }}</strong>
            </div>
            <div class="vo-spec-row">
              <span>货道规格</span>
              <strong class="tabular-nums">{{ selectedVenue.slotCount }} 格</strong>
            </div>
            <div class="vo-spec-row">
              <span>运行状态</span>
              <ElTag size="small" :type="selectedVenue.status === '0' ? 'success' : 'danger'">
                {{ selectedVenue.status === '0' ? '正常运行' : '已停用' }}
              </ElTag>
            </div>
            <div class="vo-spec-row">
              <span>点位地址</span>
              <strong :title="selectedVenue.address">{{ selectedVenue.address }}</strong>
            </div>
            <div class="vo-spec-row">
              <span>告警 / 预警 / 复核</span>
              <strong class="tabular-nums">
                {{ selectedVenue.fillAlertRate }}% / {{ selectedVenue.fillWarnRate }}% /
                {{ selectedVenue.reviewBelow }}%
              </strong>
            </div>
            <div class="vo-spec-row">
              <span>合同效期至</span>
              <strong class="tabular-nums">{{ selectedVenue.validUntil }}</strong>
            </div>
          </div>

          <div class="vo-shelf-section">
            <div class="vo-shelf-head">
              <span>最近实景货架抓拍 ({{ selectedCabinetPhotos.length }})</span>
              <ElButton
                v-if="selectedCabinetPhotos[0]"
                link
                type="primary"
                size="small"
                @click="emit('preview-photo', selectedCabinetPhotos[0])"
              >
                查看大图
              </ElButton>
            </div>

            <div v-if="selectedCabinetPhotos.length > 0" class="vo-shelf-thumbs">
              <button
                v-for="photo in selectedCabinetPhotos.slice(0, 4)"
                :key="photo.photoId"
                type="button"
                class="vo-shelf-card"
                @click="emit('preview-photo', photo)"
              >
                <img
                  v-if="photo.shelfImage"
                  :src="resolveAssetUrl(photo.shelfImage)"
                  :alt="`${photo.cabinetCode} 货架图`"
                  class="vo-shelf-img"
                />
                <div class="vo-shelf-meta tabular-nums">
                  <span>{{ photo.fillRateText }}</span>
                  <span>{{ photo.reviewStatusLabel }}</span>
                </div>
              </button>
            </div>
            <div v-else class="vo-empty-box">该货柜暂无陈列抓拍样本</div>
          </div>
        </div>

        <div v-else class="vo-empty-box">请先从左侧选择售货柜查看数字孪生详情</div>
      </ScreenPanel>
    </div>
  </ScreenGrid>
</template>

<style scoped>
.vo-twin-search {
  margin-bottom: 8px;
  flex-shrink: 0;
}

.vo-cabinet-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 2px;
}

.vo-cabinet-item {
  width: 100%;
  padding: 8px 10px;
  border-radius: 6px;
  border: 1px solid var(--vebk-screen-border);
  border-left: 3px solid var(--vebk-screen-accent);
  background-color: var(--vebk-screen-surface-elevated);
  color: var(--vebk-screen-text);
  text-align: left;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 3px;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}

.vo-cabinet-item.is-warning {
  border-left-color: var(--vebk-screen-warning);
}

.vo-cabinet-item.is-critical {
  border-left-color: var(--vebk-screen-danger);
}

.vo-cabinet-item.is-active,
.vo-cabinet-item:hover {
  border-color: var(--vebk-screen-accent);
  background-color: var(--vebk-screen-accent-soft);
}

.vo-cab-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
}

.vo-cab-code {
  font-weight: 700;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  color: var(--vebk-screen-accent);
}

.vo-cab-area {
  font-size: 11px;
  color: var(--vebk-screen-text-muted);
}

.vo-cab-name {
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vo-cab-stats {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: var(--vebk-screen-text-muted);
}

.vo-twin-actions {
  display: inline-flex;
  gap: 5px;
}

.vo-mini-btn {
  padding: 3px 8px;
  border-radius: 4px;
  border: 1px solid var(--vebk-screen-border);
  background: transparent;
  color: var(--vebk-screen-text-muted);
  font-size: 11px;
  cursor: pointer;
}

.vo-mini-btn.is-active {
  border-color: var(--vebk-screen-accent);
  background-color: var(--vebk-screen-accent-soft);
  color: var(--vebk-screen-accent);
  font-weight: 600;
}

.vo-twin-stage-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  min-height: 0;
}

.vo-hotspot-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  flex-shrink: 0;
}

.vo-hotspot-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--vebk-screen-border);
  background-color: var(--vebk-screen-surface-elevated);
  color: var(--vebk-screen-text);
  font-size: 11px;
  cursor: pointer;
}

.vo-hotspot-pill.is-active,
.vo-hotspot-pill:hover {
  border-color: var(--vebk-screen-accent);
  background-color: var(--vebk-screen-accent-soft);
}

.vo-hs-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: var(--vebk-screen-accent);
}

.vo-hotspot-pill.is-success .vo-hs-dot {
  background-color: var(--vebk-screen-success);
}

.vo-hotspot-pill.is-warning .vo-hs-dot {
  background-color: var(--vebk-screen-warning);
}

.vo-hotspot-pill.is-danger .vo-hs-dot {
  background-color: var(--vebk-screen-danger);
}

.vo-spec-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  overflow-y: auto;
}

.vo-spec-kpi-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.vo-spec-kpi {
  padding: 7px 8px;
  border-radius: 6px;
  border: 1px solid var(--vebk-screen-border);
  background-color: var(--vebk-screen-accent-soft);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.vo-spec-k-label {
  font-size: 10px;
  color: var(--vebk-screen-text-muted);
}

.vo-spec-kpi strong {
  font-size: 15px;
  color: var(--vebk-screen-accent);
}

.vo-spec-kpi strong.is-warn {
  color: var(--vebk-screen-warning);
}

.vo-spec-kpi strong.is-danger {
  color: var(--vebk-screen-danger);
}

.vo-spec-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}

.vo-spec-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 5px;
  border-bottom: 1px dashed var(--vebk-screen-border);
}

.vo-spec-row span {
  color: var(--vebk-screen-text-muted);
  flex-shrink: 0;
}

.vo-spec-row strong {
  color: var(--vebk-screen-text);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vo-shelf-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
}

.vo-shelf-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
  color: var(--vebk-screen-text);
}

.vo-shelf-thumbs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.vo-shelf-card {
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid var(--vebk-screen-border);
  background-color: var(--vebk-screen-surface-elevated);
  padding: 0;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.16s ease;
}

.vo-shelf-card:hover {
  border-color: var(--vebk-screen-accent);
}

.vo-shelf-img {
  width: 100%;
  height: 74px;
  object-fit: cover;
  display: block;
  background-color: #0b1426;
}

.vo-shelf-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 6px;
  font-size: 11px;
  color: var(--vebk-screen-text-muted);
}

.vo-empty-box {
  padding: 20px 12px;
  text-align: center;
  font-size: 12px;
  color: var(--vebk-screen-text-muted);
}
</style>
