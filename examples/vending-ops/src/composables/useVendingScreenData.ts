import { computed, onScopeDispose, ref } from 'vue'
import type { ComputedRef, Ref, ShallowRef } from 'vue'
import {
  useScreenData,
  type ScreenAlertLevel,
  type ScreenDataStatus,
  type ScreenRankItem,
  type ScreenSchema,
  type ScreenSeverity,
} from '@vebk/screen'
import type { GeoCoordinate, GeoFlightLine, GeoMarkerPoint, GeoSeverity, GeoStageData } from '@vebk/screen-geo'
import {
  createStreamDebugger,
  type RecordedStreamFrame,
  type Screen3dHotspot,
  type Screen3dSeverity,
  type StreamDebuggerController,
  type StreamDebuggerStats,
  type StreamGapRange,
  type StreamSubscribeFn,
} from '@vebk/screen-3d'
import { getServerInfo } from '@/api/monitor'
import { listCabinets, listInspectors, listPhotos, listRecognitions } from '@/api/vending'
import { useAuthStore } from '@/stores/auth'
import type { ServerInfo } from '@/types/monitor'
import type { Cabinet, Inspector, Photo, Recognition } from '@/types/vending'

export const CANONICAL_AREAS = ['东区', '南区', '西区', '北区'] as const
export type CanonicalArea = (typeof CANONICAL_AREAS)[number]

export const CABINET_TYPE_LABELS: Record<string, string> = {
  '1': '饮料冷藏柜',
  '2': '综合零食柜',
  '3': '生鲜智能柜',
}

export const REVIEW_STATUS_LABELS: Record<string, string> = {
  '0': '待审核',
  '1': '已通过',
  '2': '已驳回',
}

const DEFAULT_THRESHOLDS = {
  minConfidence: 80,
  fillWarnRate: 50,
  fillAlertRate: 30,
  reviewBelow: 75,
  captureInterval: 300,
  blurThreshold: 120,
}

const DISPATCH_HUB_COORD: GeoCoordinate = [121.45, 31.23]

const AREA_BASE_COORDS: Record<string, GeoCoordinate> = {
  东区: [121.56, 31.24],
  南区: [121.45, 31.11],
  西区: [121.33, 31.22],
  北区: [121.46, 31.35],
}

const SERVER_POLL_MIN_INTERVAL_MS = 18_000

export interface LimitedPermissionInfo {
  permission: string
  resource: string
  reason: string
}

export interface VendingAreaMetric {
  areaName: string
  cabinetCount: number
  activeCabinetCount: number
  disabledCabinetCount: number
  totalSlots: number
  photoCount: number
  pendingPhotoCount: number
  approvedPhotoCount: number
  rejectedPhotoCount: number
  avgFillRate: number
  avgConfidence: number
  inspectorCount: number
  activeInspectorCount: number
  lowFillAlertCount: number
  lowConfidenceAlertCount: number
  severity: GeoSeverity
  coord: GeoCoordinate
}

export interface VendingVenueNode {
  id: string
  cabinetId: number
  cabinetCode: string
  cabinetName: string
  cabinetType: string
  cabinetTypeLabel: string
  areaName: string
  address: string
  contactName: string
  contactPhone: string
  validFrom: string
  validUntil: string
  slotCount: number
  status: string
  latestFillRate: number
  latestConfidence: number
  latestProductCount: number
  latestPhotoId: number | null
  latestShelfImage: string
  latestShotTime: string
  photoCount: number
  pendingCount: number
  coord: GeoCoordinate
  severity: GeoSeverity
  fillAlertRate: number
  fillWarnRate: number
  reviewBelow: number
}

export interface VendingThresholdAlert {
  id: string
  dedupeKey: string
  level: ScreenAlertLevel
  category: 'fill-rate' | 'confidence' | 'backlog' | 'server'
  title: string
  message: string
  source: string
  areaName?: string
  cabinetCode?: string
  photoId?: number
  value: number
  threshold: number
  timestamp: number
}

export interface VendingCabinetRankItem extends ScreenRankItem {
  cabinetId: number
  cabinetCode: string
  areaName: string
  fillRate: number
  confidence: number
  slotCount: number
  status: string
}

export interface VendingPhotoBoardRow {
  photoId: number
  cabinetId: number
  cabinetCode: string
  cabinetName: string
  areaName: string
  cabinetType: string
  shelfImage: string
  shotTime: string
  shortTime: string
  productCount: number
  fillRate: number
  fillRateText: string
  confidence: number
  confidenceText: string
  reviewStatus: string
  reviewStatusLabel: string
  severityLabel: string
  rejectReason: string
  reviewer: string
}

export interface Vending3dHotspotMeta {
  cabinetId: number
  cabinetCode: string
  cabinetName: string
  areaName: string
  cabinetType: string
  cabinetTypeLabel: string
  slotCount: number
  fillRate: number
  confidence: number
  productCount: number
  shelfImage: string
  status: string
  fillAlertRate: number
  fillWarnRate: number
  reviewBelow: number
}

export interface Vending3dHotspotItem extends Screen3dHotspot {
  meta: Vending3dHotspotMeta
}

export interface VendingRecognitionSummaryItem {
  recognitionId: number
  cabinetType: string
  label: string
  minConfidence: number
  fillWarnRate: number
  fillAlertRate: number
  reviewBelow: number
  captureInterval: number
  blurThreshold: number
}

export interface VendingServerHealthSummary {
  cpuUsage: number
  cpuUser: number
  cpuSys: number
  cpuNum: number
  memUsage: number
  memUsed: number
  memTotal: number
  jvmUsage: number
  jvmUsed: number
  jvmTotal: number
  osName: string
  computerName: string
  runTime: string
  jdkVersion: string
  diskCount: number
  maxDiskUsage: number
}

export interface VendingScreenMetrics {
  totalCabinets: number
  activeCabinets: number
  disabledCabinets: number
  activeCabinetRate: number
  totalSlots: number
  totalPhotos: number
  pendingPhotos: number
  approvedPhotos: number
  rejectedPhotos: number
  avgFillRate: number
  avgConfidence: number
  totalDetectedProducts: number
  totalInspectors: number
  activeInspectors: number
  areaBreakdown: VendingAreaMetric[]
  venueNodes: VendingVenueNode[]
  geoStageData: GeoStageData
  alerts: VendingThresholdAlert[]
  cabinetRankList: VendingCabinetRankItem[]
  areaRankList: ScreenRankItem[]
  recentPhotoRows: VendingPhotoBoardRow[]
  hotspots3d: Vending3dHotspotItem[]
  recognitionSummary: VendingRecognitionSummaryItem[]
  fillRateTrend: number[]
  confidenceTrend: number[]
  serverHealth: VendingServerHealthSummary | null
  snapshotAt: number
}

export interface VendingScreenSnapshot {
  seq: number
  fetchedAt: number
  cabinets: Cabinet[]
  cabinetTotal: number
  photos: Photo[]
  photoTotal: number
  inspectors: Inspector[]
  inspectorTotal: number
  recognitions: Recognition[]
  serverInfo: ServerInfo | null
  limitedPermissions: LimitedPermissionInfo[]
  partialErrors: string[]
}

export interface VendingLinkageFilters {
  area?: string
  cabinetCode?: string
}

function toFixedNum(val: number, digits = 1): number {
  if (!Number.isFinite(val)) return 0
  return Number(val.toFixed(digits))
}

function deterministicHash(input: string): number {
  let hash = 2166136261
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return Math.abs(hash)
}

function resolveAreaBaseCoord(areaName: string): GeoCoordinate {
  const known = AREA_BASE_COORDS[areaName]
  if (known) return known
  const h = deterministicHash(areaName || '未分区')
  const angle = ((h % 360) * Math.PI) / 180
  const radiusLng = 0.08 + ((h % 5) * 0.015)
  const radiusLat = 0.06 + ((h % 4) * 0.014)
  return [
    toFixedNum(DISPATCH_HUB_COORD[0] + Math.cos(angle) * radiusLng, 4),
    toFixedNum(DISPATCH_HUB_COORD[1] + Math.sin(angle) * radiusLat, 4),
  ]
}

function resolveVenueCoord(areaName: string, seed: string, indexInArea: number): GeoCoordinate {
  const base = resolveAreaBaseCoord(areaName)
  const h = deterministicHash(`${areaName}:${seed}`)
  const angle = ((indexInArea * 67 + (h % 45)) * Math.PI) / 180
  const ring = 1 + Math.floor(indexInArea / 6)
  const offsetLng = Math.cos(angle) * (0.022 * ring + ((h % 7) * 0.002))
  const offsetLat = Math.sin(angle) * (0.018 * ring + ((h % 5) * 0.002))
  return [toFixedNum(base[0] + offsetLng, 4), toFixedNum(base[1] + offsetLat, 4)]
}

function toShortTime(shotTime?: string): string {
  if (!shotTime) return '--'
  const trimmed = shotTime.trim()
  if (trimmed.length >= 16) {
    return trimmed.slice(5, 16)
  }
  return trimmed
}

function toScreen3dSeverity(sev: GeoSeverity): Screen3dSeverity {
  if (sev === 'critical') return 'danger'
  if (sev === 'warning') return 'warning'
  return 'success'
}

function parseTimestamp(text?: string): number {
  if (!text) return 0
  const normalized = text.replace(' ', 'T')
  const parsed = Date.parse(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * Pure aggregation engine transforming real vending-ops-server entities into
 * KPIs, regional rollups, synthetic geo topology, threshold alerts, rank bars,
 * scroll board rows, and 3D digital twin hotspots.
 */
export function aggregateVendingMetrics(
  cabinets: readonly Cabinet[] = [],
  photos: readonly Photo[] = [],
  inspectors: readonly Inspector[] = [],
  recognitions: readonly Recognition[] = [],
  serverInfo?: ServerInfo | null,
): VendingScreenMetrics {
  const snapshotAt = Date.now()
  const safeCabinets = Array.isArray(cabinets) ? cabinets : []
  const safePhotos = Array.isArray(photos) ? photos : []
  const safeInspectors = Array.isArray(inspectors) ? inspectors : []
  const safeRecognitions = Array.isArray(recognitions) ? recognitions : []

  const recognitionByType = new Map<string, Recognition>()
  for (const rec of safeRecognitions) {
    recognitionByType.set(String(rec.cabinetType), rec)
  }

  const getThresholds = (cabinetType: string) => {
    const rec = recognitionByType.get(String(cabinetType))
    return {
      minConfidence: Number(rec?.minConfidence ?? DEFAULT_THRESHOLDS.minConfidence),
      fillWarnRate: Number(rec?.fillWarnRate ?? DEFAULT_THRESHOLDS.fillWarnRate),
      fillAlertRate: Number(rec?.fillAlertRate ?? DEFAULT_THRESHOLDS.fillAlertRate),
      reviewBelow: Number(rec?.reviewBelow ?? DEFAULT_THRESHOLDS.reviewBelow),
    }
  }

  // Index cabinets by id and code
  const cabinetById = new Map<number, Cabinet>()
  const cabinetByCode = new Map<string, Cabinet>()
  for (const cab of safeCabinets) {
    cabinetById.set(cab.cabinetId, cab)
    cabinetByCode.set(cab.cabinetCode, cab)
  }

  // Sort photos newest first by shotTime then photoId
  const sortedPhotos = [...safePhotos].sort((a, b) => {
    const timeDiff = parseTimestamp(b.shotTime) - parseTimestamp(a.shotTime)
    if (timeDiff !== 0) return timeDiff
    return Number(b.photoId || 0) - Number(a.photoId || 0)
  })

  // Group photos per cabinet
  const photosByCabinetCode = new Map<string, Photo[]>()
  for (const photo of sortedPhotos) {
    const key = photo.cabinetCode || cabinetById.get(photo.cabinetId)?.cabinetCode || String(photo.cabinetId)
    const list = photosByCabinetCode.get(key) ?? []
    list.push(photo)
    photosByCabinetCode.set(key, list)
  }

  // Collect all region names keeping canonical order first
  const areaOrder: string[] = [...CANONICAL_AREAS]
  const extraAreas = new Set<string>()
  for (const cab of safeCabinets) {
    const area = (cab.areaName || '').trim() || '未分区'
    if (!areaOrder.includes(area)) extraAreas.add(area)
  }
  for (const ins of safeInspectors) {
    const area = (ins.areaName || '').trim()
    if (area && !areaOrder.includes(area)) extraAreas.add(area)
  }
  const allAreas = [...areaOrder, ...Array.from(extraAreas).sort()]

  const areaCounters = new Map<
    string,
    {
      cabinetCount: number
      activeCabinetCount: number
      disabledCabinetCount: number
      totalSlots: number
      photoCount: number
      pendingPhotoCount: number
      approvedPhotoCount: number
      rejectedPhotoCount: number
      fillRates: number[]
      confidences: number[]
      inspectorCount: number
      activeInspectorCount: number
      lowFillAlertCount: number
      lowConfidenceAlertCount: number
    }
  >()

  for (const area of allAreas) {
    areaCounters.set(area, {
      cabinetCount: 0,
      activeCabinetCount: 0,
      disabledCabinetCount: 0,
      totalSlots: 0,
      photoCount: 0,
      pendingPhotoCount: 0,
      approvedPhotoCount: 0,
      rejectedPhotoCount: 0,
      fillRates: [],
      confidences: [],
      inspectorCount: 0,
      activeInspectorCount: 0,
      lowFillAlertCount: 0,
      lowConfidenceAlertCount: 0,
    })
  }

  let activeCabinets = 0
  let disabledCabinets = 0
  let totalSlots = 0

  for (const cab of safeCabinets) {
    const area = (cab.areaName || '').trim() || '未分区'
    const bucket = areaCounters.get(area)
    const slots = Math.max(0, Number(cab.slotCount || 0))
    totalSlots += slots
    const isActive = cab.status !== '1'
    if (isActive) {
      activeCabinets += 1
    } else {
      disabledCabinets += 1
    }
    if (bucket) {
      bucket.cabinetCount += 1
      if (isActive) bucket.activeCabinetCount += 1
      else bucket.disabledCabinetCount += 1
      bucket.totalSlots += slots
    }
  }

  let activeInspectors = 0
  for (const ins of safeInspectors) {
    const isActive = ins.status !== '1'
    if (isActive) activeInspectors += 1
    const area = (ins.areaName || '').trim()
    const bucket = area ? areaCounters.get(area) : undefined
    if (bucket) {
      bucket.inspectorCount += 1
      if (isActive) bucket.activeInspectorCount += 1
    }
  }

  let pendingPhotos = 0
  let approvedPhotos = 0
  let rejectedPhotos = 0
  let fillRateSum = 0
  let confidenceSum = 0
  let totalDetectedProducts = 0

  for (const photo of sortedPhotos) {
    const fill = Number(photo.fillRate || 0)
    const conf = Number(photo.confidence || 0)
    const products = Number(photo.productCount || 0)
    fillRateSum += fill
    confidenceSum += conf
    totalDetectedProducts += products

    if (photo.reviewStatus === '0') pendingPhotos += 1
    else if (photo.reviewStatus === '1') approvedPhotos += 1
    else if (photo.reviewStatus === '2') rejectedPhotos += 1

    const cab = cabinetByCode.get(photo.cabinetCode) ?? cabinetById.get(photo.cabinetId)
    const area = (cab?.areaName || '').trim() || '未分区'
    const bucket = areaCounters.get(area)
    if (bucket) {
      bucket.photoCount += 1
      if (photo.reviewStatus === '0') bucket.pendingPhotoCount += 1
      else if (photo.reviewStatus === '1') bucket.approvedPhotoCount += 1
      else if (photo.reviewStatus === '2') bucket.rejectedPhotoCount += 1
      bucket.fillRates.push(fill)
      bucket.confidences.push(conf)
    }
  }

  // Build venue nodes and evaluate real recognition threshold alerts per cabinet
  const alerts: VendingThresholdAlert[] = []
  const areaIndexCounter = new Map<string, number>()
  const venueNodes: VendingVenueNode[] = []

  for (const cab of safeCabinets) {
    const area = (cab.areaName || '').trim() || '未分区'
    const idxInArea = areaIndexCounter.get(area) ?? 0
    areaIndexCounter.set(area, idxInArea + 1)

    const cabPhotos = photosByCabinetCode.get(cab.cabinetCode) ?? []
    const latest = cabPhotos[0]
    const thresholds = getThresholds(cab.cabinetType)
    const latestFillRate = latest ? toFixedNum(Number(latest.fillRate || 0), 1) : 0
    const latestConfidence = latest ? toFixedNum(Number(latest.confidence || 0), 1) : 0
    const latestProductCount = latest ? Number(latest.productCount || 0) : 0
    const pendingCount = cabPhotos.filter((p) => p.reviewStatus === '0').length

    let severity: GeoSeverity = 'normal'
    if (cab.status === '1') {
      severity = 'warning'
    }

    const bucket = areaCounters.get(area)
    if (latest) {
      if (latestFillRate < thresholds.fillAlertRate) {
        severity = 'critical'
        if (bucket) bucket.lowFillAlertCount += 1
        alerts.push({
          id: `fill-crit-${cab.cabinetCode}-${latest.photoId}`,
          dedupeKey: `fill-crit:${cab.cabinetCode}`,
          level: 'critical',
          category: 'fill-rate',
          title: `货柜 ${cab.cabinetCode} 严重缺货 (${latestFillRate}%)`,
          message: `${area} | ${cab.cabinetName} 满载率低于告警线 ${thresholds.fillAlertRate}%`,
          source: cab.cabinetCode,
          areaName: area,
          cabinetCode: cab.cabinetCode,
          photoId: latest.photoId,
          value: latestFillRate,
          threshold: thresholds.fillAlertRate,
          timestamp: parseTimestamp(latest.shotTime) || snapshotAt,
        })
      } else if (latestFillRate < thresholds.fillWarnRate) {
        severity = 'warning'
        if (bucket) bucket.lowFillAlertCount += 1
        alerts.push({
          id: `fill-warn-${cab.cabinetCode}-${latest.photoId}`,
          dedupeKey: `fill-warn:${cab.cabinetCode}`,
          level: 'warning',
          category: 'fill-rate',
          title: `货柜 ${cab.cabinetCode} 补货预警 (${latestFillRate}%)`,
          message: `${area} | ${cab.cabinetName} 满载率低于预警线 ${thresholds.fillWarnRate}%`,
          source: cab.cabinetCode,
          areaName: area,
          cabinetCode: cab.cabinetCode,
          photoId: latest.photoId,
          value: latestFillRate,
          threshold: thresholds.fillWarnRate,
          timestamp: parseTimestamp(latest.shotTime) || snapshotAt,
        })
      }

      if (latestConfidence < thresholds.reviewBelow) {
        if (severity === 'normal') severity = 'warning'
        if (bucket) bucket.lowConfidenceAlertCount += 1
        alerts.push({
          id: `conf-low-${cab.cabinetCode}-${latest.photoId}`,
          dedupeKey: `conf-low:${cab.cabinetCode}`,
          level: 'danger',
          category: 'confidence',
          title: `货柜 ${cab.cabinetCode} 识别置信度偏低 (${latestConfidence}%)`,
          message: `${area} | 低于人工复核阈值 ${thresholds.reviewBelow}%，建议核验货架抓拍`,
          source: cab.cabinetCode,
          areaName: area,
          cabinetCode: cab.cabinetCode,
          photoId: latest.photoId,
          value: latestConfidence,
          threshold: thresholds.reviewBelow,
          timestamp: parseTimestamp(latest.shotTime) || snapshotAt,
        })
      }
    }

    const coord = resolveVenueCoord(area, cab.address || cab.cabinetCode, idxInArea)
    venueNodes.push({
      id: cab.cabinetCode,
      cabinetId: cab.cabinetId,
      cabinetCode: cab.cabinetCode,
      cabinetName: cab.cabinetName || cab.cabinetCode,
      cabinetType: cab.cabinetType,
      cabinetTypeLabel: CABINET_TYPE_LABELS[cab.cabinetType] ?? `类型 ${cab.cabinetType}`,
      areaName: area,
      address: cab.address || `${area}运营点位`,
      contactName: cab.contactName || '--',
      contactPhone: cab.contactPhone || '--',
      validFrom: cab.validFrom || '--',
      validUntil: cab.validUntil || '--',
      slotCount: Math.max(1, Number(cab.slotCount || 0)),
      status: cab.status ?? '0',
      latestFillRate,
      latestConfidence,
      latestProductCount,
      latestPhotoId: latest?.photoId ?? null,
      latestShelfImage: latest?.shelfImage ?? '',
      latestShotTime: latest?.shotTime ?? '',
      photoCount: cabPhotos.length,
      pendingCount,
      coord,
      severity,
      fillAlertRate: thresholds.fillAlertRate,
      fillWarnRate: thresholds.fillWarnRate,
      reviewBelow: thresholds.reviewBelow,
    })
  }

  // Evaluate pending review backlog alert
  if (pendingPhotos >= 5) {
    alerts.push({
      id: `backlog-pending-${pendingPhotos}`,
      dedupeKey: 'backlog:pending-photos',
      level: pendingPhotos >= 15 ? 'danger' : 'warning',
      category: 'backlog',
      title: `待复核陈列照片积压 (${pendingPhotos} 张)`,
      message: `当前共有 ${pendingPhotos} 张待审核抓拍样本，请及时进入复核工作台处理`,
      source: 'photo-review-queue',
      value: pendingPhotos,
      threshold: 5,
      timestamp: snapshotAt,
    })
  }

  // Evaluate server health & CPU/MEM threshold alerts
  let serverHealth: VendingServerHealthSummary | null = null
  if (serverInfo?.cpu && serverInfo?.mem && serverInfo?.jvm && serverInfo?.sys) {
    const cpuUsage = toFixedNum(Math.min(100, Number(serverInfo.cpu.used || 0) + Number(serverInfo.cpu.sys || 0)), 1)
    const memUsage = toFixedNum(Math.min(100, Number(serverInfo.mem.usage || 0)), 1)
    const jvmUsage = toFixedNum(Math.min(100, Number(serverInfo.jvm.usage || 0)), 1)
    const files = Array.isArray(serverInfo.sysFiles) ? serverInfo.sysFiles : []
    const maxDiskUsage = files.reduce((max, f) => Math.max(max, Number(f.usage || 0)), 0)

    serverHealth = {
      cpuUsage,
      cpuUser: toFixedNum(Number(serverInfo.cpu.used || 0), 1),
      cpuSys: toFixedNum(Number(serverInfo.cpu.sys || 0), 1),
      cpuNum: Number(serverInfo.cpu.cpuNum || 0),
      memUsage,
      memUsed: Number(serverInfo.mem.used || 0),
      memTotal: Number(serverInfo.mem.total || 0),
      jvmUsage,
      jvmUsed: Number(serverInfo.jvm.used || 0),
      jvmTotal: Number(serverInfo.jvm.total || 0),
      osName: serverInfo.sys.osName || 'Linux',
      computerName: serverInfo.sys.computerName || 'vending-ops-server',
      runTime: serverInfo.jvm.runTime || '--',
      jdkVersion: serverInfo.jvm.version || '--',
      diskCount: files.length,
      maxDiskUsage: toFixedNum(maxDiskUsage, 1),
    }

    if (cpuUsage > 85) {
      alerts.push({
        id: `server-cpu-${Math.round(cpuUsage)}`,
        dedupeKey: 'server:cpu-high',
        level: 'critical',
        category: 'server',
        title: `云端主机 CPU 负载过高 (${cpuUsage}%)`,
        message: `${serverHealth.computerName} (${serverHealth.cpuNum} 核) CPU 利用率超过 85% 警戒线`,
        source: 'monitor-server',
        value: cpuUsage,
        threshold: 85,
        timestamp: snapshotAt,
      })
    }
    if (memUsage > 85) {
      alerts.push({
        id: `server-mem-${Math.round(memUsage)}`,
        dedupeKey: 'server:mem-high',
        level: 'warning',
        category: 'server',
        title: `云端主机内存水位偏高 (${memUsage}%)`,
        message: `内存已用 ${serverHealth.memUsed} / ${serverHealth.memTotal} GB，超过 85% 预警线`,
        source: 'monitor-server',
        value: memUsage,
        threshold: 85,
        timestamp: snapshotAt,
      })
    }
  }

  // Sort alerts: critical > danger > warning > info, then newest
  const levelPriority: Record<ScreenAlertLevel, number> = {
    critical: 4,
    danger: 3,
    warning: 2,
    info: 1,
  }
  alerts.sort((a, b) => {
    const diff = levelPriority[b.level] - levelPriority[a.level]
    if (diff !== 0) return diff
    return b.timestamp - a.timestamp
  })

  // Build area breakdown
  const areaBreakdown: VendingAreaMetric[] = allAreas.map((area) => {
    const stats = areaCounters.get(area)!
    const avgFillRate =
      stats.fillRates.length > 0
        ? toFixedNum(stats.fillRates.reduce((acc, v) => acc + v, 0) / stats.fillRates.length, 1)
        : 0
    const avgConfidence =
      stats.confidences.length > 0
        ? toFixedNum(stats.confidences.reduce((acc, v) => acc + v, 0) / stats.confidences.length, 1)
        : 0
    const severity: GeoSeverity =
      stats.lowFillAlertCount > 0 && avgFillRate > 0 && avgFillRate < DEFAULT_THRESHOLDS.fillAlertRate
        ? 'critical'
        : stats.lowFillAlertCount > 0 || stats.lowConfidenceAlertCount > 0
          ? 'warning'
          : 'normal'

    return {
      areaName: area,
      cabinetCount: stats.cabinetCount,
      activeCabinetCount: stats.activeCabinetCount,
      disabledCabinetCount: stats.disabledCabinetCount,
      totalSlots: stats.totalSlots,
      photoCount: stats.photoCount,
      pendingPhotoCount: stats.pendingPhotoCount,
      approvedPhotoCount: stats.approvedPhotoCount,
      rejectedPhotoCount: stats.rejectedPhotoCount,
      avgFillRate,
      avgConfidence,
      inspectorCount: stats.inspectorCount,
      activeInspectorCount: stats.activeInspectorCount,
      lowFillAlertCount: stats.lowFillAlertCount,
      lowConfidenceAlertCount: stats.lowConfidenceAlertCount,
      severity,
      coord: resolveAreaBaseCoord(area),
    }
  })

  // Build GeoStageData for @vebk/screen-geo createOfflineGeoAdapter
  const geoPoints: GeoMarkerPoint[] = []
  const geoLines: GeoFlightLine[] = []

  for (const area of areaBreakdown) {
    if (area.cabinetCount === 0 && !CANONICAL_AREAS.includes(area.areaName as CanonicalArea)) {
      continue
    }
    geoPoints.push({
      id: `area:${area.areaName}`,
      label: `${area.areaName}枢纽`,
      coord: area.coord,
      value: `${area.cabinetCount}台 | ${area.avgFillRate}%`,
      severity: area.severity,
      meta: {
        kind: 'area',
        areaName: area.areaName,
        cabinetCount: area.cabinetCount,
        avgFillRate: area.avgFillRate,
        avgConfidence: area.avgConfidence,
        pendingPhotos: area.pendingPhotoCount,
      },
    })
    geoLines.push({
      from: DISPATCH_HUB_COORD,
      to: area.coord,
      fromName: '调度中心',
      toName: area.areaName,
      value: area.cabinetCount,
    })
  }

  for (const venue of venueNodes) {
    geoPoints.push({
      id: venue.cabinetCode,
      label: venue.cabinetCode,
      coord: venue.coord,
      value: `${venue.latestFillRate}%`,
      severity: venue.severity,
      meta: {
        kind: 'cabinet',
        areaName: venue.areaName,
        cabinetCode: venue.cabinetCode,
        cabinetId: venue.cabinetId,
        cabinetName: venue.cabinetName,
        fillRate: venue.latestFillRate,
        confidence: venue.latestConfidence,
      },
    })
    geoLines.push({
      from: resolveAreaBaseCoord(venue.areaName),
      to: venue.coord,
      fromName: venue.areaName,
      toName: venue.cabinetCode,
      value: venue.latestFillRate,
    })
  }

  const geoStageData: GeoStageData = {
    points: geoPoints,
    lines: geoLines,
    center: DISPATCH_HUB_COORD,
    zoom: 11,
  }

  // Cabinet rank list sorted by fillRate desc (with alert tinting)
  const cabinetRankList: VendingCabinetRankItem[] = [...venueNodes]
    .sort((a, b) => b.latestFillRate - a.latestFillRate || a.cabinetCode.localeCompare(b.cabinetCode))
    .map((venue) => ({
      id: venue.cabinetCode,
      label: `${venue.cabinetCode} (${venue.areaName})`,
      value: venue.latestFillRate,
      extra: `置信度 ${venue.latestConfidence}%`,
      color:
        venue.severity === 'critical'
          ? 'var(--vebk-screen-danger)'
          : venue.severity === 'warning'
            ? 'var(--vebk-screen-warning)'
            : undefined,
      cabinetId: venue.cabinetId,
      cabinetCode: venue.cabinetCode,
      areaName: venue.areaName,
      fillRate: venue.latestFillRate,
      confidence: venue.latestConfidence,
      slotCount: venue.slotCount,
      status: venue.status,
    }))

  // Area rank list for ScreenRankBar
  const areaRankList: ScreenRankItem[] = [...areaBreakdown]
    .sort((a, b) => b.avgFillRate - a.avgFillRate || b.cabinetCount - a.cabinetCount)
    .map((area) => ({
      id: area.areaName,
      label: area.areaName,
      value: area.avgFillRate,
      extra: `${area.cabinetCount}台 | 置信 ${area.avgConfidence}%`,
      color:
        area.severity === 'critical'
          ? 'var(--vebk-screen-danger)'
          : area.severity === 'warning'
            ? 'var(--vebk-screen-warning)'
            : undefined,
    }))

  // Recent photo scroll board rows
  const recentPhotoRows: VendingPhotoBoardRow[] = sortedPhotos.slice(0, 60).map((photo) => {
    const cab = cabinetByCode.get(photo.cabinetCode) ?? cabinetById.get(photo.cabinetId)
    const cabType = cab?.cabinetType ?? '1'
    const thresholds = getThresholds(cabType)
    const fill = toFixedNum(Number(photo.fillRate || 0), 1)
    const conf = toFixedNum(Number(photo.confidence || 0), 1)
    const reviewStatusLabel = REVIEW_STATUS_LABELS[photo.reviewStatus] ?? '未知'
    let severityLabel = reviewStatusLabel
    if (fill < thresholds.fillAlertRate) {
      severityLabel = 'P1 缺货'
    } else if (conf < thresholds.reviewBelow) {
      severityLabel = 'P2 复核'
    } else if (photo.reviewStatus === '2') {
      severityLabel = '高危 驳回'
    } else if (photo.reviewStatus === '0') {
      severityLabel = '告警 待审'
    } else {
      severityLabel = '正常 通过'
    }

    return {
      photoId: photo.photoId,
      cabinetId: photo.cabinetId,
      cabinetCode: photo.cabinetCode,
      cabinetName: cab?.cabinetName || photo.cabinetCode,
      areaName: cab?.areaName || '未分区',
      cabinetType: cabType,
      shelfImage: photo.shelfImage || '',
      shotTime: photo.shotTime || '',
      shortTime: toShortTime(photo.shotTime),
      productCount: Number(photo.productCount || 0),
      fillRate: fill,
      fillRateText: `${fill}%`,
      confidence: conf,
      confidenceText: `${conf}%`,
      reviewStatus: photo.reviewStatus,
      reviewStatusLabel,
      severityLabel,
      rejectReason: photo.rejectReason || '',
      reviewer: photo.reviewer || '',
    }
  })

  // 3D digital twin fleet hotspot items
  const colsPerRow = Math.max(2, Math.ceil(Math.sqrt(Math.max(1, venueNodes.length))))
  const hotspots3d: Vending3dHotspotItem[] = venueNodes.map((venue, index) => {
    const col = index % colsPerRow
    const row = Math.floor(index / colsPerRow)
    const x = toFixedNum((col - (colsPerRow - 1) / 2) * 4.4, 2)
    const z = toFixedNum((row - (Math.ceil(venueNodes.length / colsPerRow) - 1) / 2) * 4.4, 2)
    const y = toFixedNum(1.8 + (venue.latestFillRate / 100) * 1.6, 2)
    return {
      id: venue.cabinetCode,
      label: `${venue.cabinetCode} ${venue.areaName}`,
      position: [x, y, z],
      value: `${venue.latestFillRate}%`,
      severity: toScreen3dSeverity(venue.severity),
      category: venue.areaName,
      meta: {
        cabinetId: venue.cabinetId,
        cabinetCode: venue.cabinetCode,
        cabinetName: venue.cabinetName,
        areaName: venue.areaName,
        cabinetType: venue.cabinetType,
        cabinetTypeLabel: venue.cabinetTypeLabel,
        slotCount: venue.slotCount,
        fillRate: venue.latestFillRate,
        confidence: venue.latestConfidence,
        productCount: venue.latestProductCount,
        shelfImage: venue.latestShelfImage,
        status: venue.status,
        fillAlertRate: venue.fillAlertRate,
        fillWarnRate: venue.fillWarnRate,
        reviewBelow: venue.reviewBelow,
      },
    }
  })

  const recognitionSummary: VendingRecognitionSummaryItem[] = safeRecognitions.map((rec) => ({
    recognitionId: rec.recognitionId,
    cabinetType: rec.cabinetType,
    label: CABINET_TYPE_LABELS[rec.cabinetType] ?? `类型 ${rec.cabinetType}`,
    minConfidence: Number(rec.minConfidence || 0),
    fillWarnRate: Number(rec.fillWarnRate || 0),
    fillAlertRate: Number(rec.fillAlertRate || 0),
    reviewBelow: Number(rec.reviewBelow || 0),
    captureInterval: Number(rec.captureInterval || 0),
    blurThreshold: Number(rec.blurThreshold || 0),
  }))

  const trendSample = sortedPhotos.slice(0, 14).reverse()
  const fillRateTrend = trendSample.map((p) => toFixedNum(Number(p.fillRate || 0), 1))
  const confidenceTrend = trendSample.map((p) => toFixedNum(Number(p.confidence || 0), 1))

  const totalCabinets = safeCabinets.length
  const totalPhotos = sortedPhotos.length

  return {
    totalCabinets,
    activeCabinets,
    disabledCabinets,
    activeCabinetRate: totalCabinets > 0 ? toFixedNum((activeCabinets / totalCabinets) * 100, 1) : 0,
    totalSlots,
    totalPhotos,
    pendingPhotos,
    approvedPhotos,
    rejectedPhotos,
    avgFillRate: totalPhotos > 0 ? toFixedNum(fillRateSum / totalPhotos, 1) : 0,
    avgConfidence: totalPhotos > 0 ? toFixedNum(confidenceSum / totalPhotos, 1) : 0,
    totalDetectedProducts,
    totalInspectors: safeInspectors.length,
    activeInspectors,
    areaBreakdown,
    venueNodes,
    geoStageData,
    alerts,
    cabinetRankList,
    areaRankList,
    recentPhotoRows,
    hotspots3d,
    recognitionSummary,
    fillRateTrend,
    confidenceTrend,
    serverHealth,
    snapshotAt,
  }
}

/**
 * Pure helper to filter raw entities by active ScreenLinkage filters (area / cabinetCode)
 * and re-aggregate live metrics for cross-filtered KPIs, charts, and scroll boards.
 */
export function filterVendingSnapshotByLinkage(
  snapshot: VendingScreenSnapshot | undefined,
  filters: VendingLinkageFilters,
): VendingScreenMetrics {
  if (!snapshot) {
    return aggregateVendingMetrics([], [], [], [], null)
  }

  const areaFilter = (filters.area || '').trim()
  const cabinetFilter = (filters.cabinetCode || '').trim()

  if (!areaFilter && !cabinetFilter) {
    return aggregateVendingMetrics(
      snapshot.cabinets,
      snapshot.photos,
      snapshot.inspectors,
      snapshot.recognitions,
      snapshot.serverInfo,
    )
  }

  const filteredCabinets = snapshot.cabinets.filter((cab) => {
    if (areaFilter && cab.areaName !== areaFilter) return false
    if (cabinetFilter && cab.cabinetCode !== cabinetFilter) return false
    return true
  })

  const allowedCodes = new Set(filteredCabinets.map((c) => c.cabinetCode))
  const allowedIds = new Set(filteredCabinets.map((c) => c.cabinetId))

  const filteredPhotos = snapshot.photos.filter(
    (p) => allowedCodes.has(p.cabinetCode) || allowedIds.has(p.cabinetId),
  )

  const filteredInspectors = areaFilter
    ? snapshot.inspectors.filter((ins) => ins.areaName === areaFilter)
    : snapshot.inspectors

  return aggregateVendingMetrics(
    filteredCabinets,
    filteredPhotos,
    filteredInspectors,
    snapshot.recognitions,
    snapshot.serverInfo,
  )
}

/**
 * Pure helper constructing a valid `@vebk/screen-designer` `ScreenSchema` pre-populated
 * with the latest live backend snapshot metrics (passes `validateScreenSchema` with zero errors).
 */
export function buildVendingScreenDesignerSchema(metrics: VendingScreenMetrics): ScreenSchema {
  const areaLabels = metrics.areaBreakdown.map((item) => item.areaName)
  const areaFillRates = metrics.areaBreakdown.map((item) => item.avgFillRate)
  const areaCabinetCounts = metrics.areaBreakdown.map((item) => item.cabinetCount)
  const alertSeverity: ScreenSeverity =
    metrics.alerts.some((a) => a.level === 'critical')
      ? 'danger'
      : metrics.alerts.length > 0
        ? 'warning'
        : 'success'

  const mapPoints = metrics.areaBreakdown.map((area, idx) => {
    const presetPos: Array<[number, number]> = [
      [74, 46],
      [52, 74],
      [26, 48],
      [50, 22],
    ]
    const [x, y] = presetPos[idx] ?? [30 + ((idx * 17) % 45), 28 + ((idx * 19) % 45)]
    const sev: ScreenSeverity =
      area.severity === 'critical'
        ? 'danger'
        : area.severity === 'warning'
          ? 'warning'
          : 'success'
    return {
      id: area.areaName,
      label: `${area.areaName} (${area.cabinetCount}台)`,
      x,
      y,
      value: `${area.avgFillRate}%`,
      severity: sev,
    }
  })

  const scrollRows = metrics.recentPhotoRows.slice(0, 12).map((row) => ({
    level: row.severityLabel,
    cabinet: `${row.cabinetCode} (${row.areaName})`,
    summary: `满载率 ${row.fillRateText} | 置信度 ${row.confidenceText} | 商品 ${row.productCount} 件`,
    time: row.shortTime,
  }))

  const rankItems = metrics.areaRankList.map((item) => ({
    id: item.id,
    label: item.label,
    value: item.value,
    extra: item.extra,
  }))

  const syncStamp = new Date(metrics.snapshotAt || Date.now()).toLocaleTimeString('zh-CN', {
    hour12: false,
  })

  return {
    id: 'vending-ops-live-studio',
    title: 'VendingOps 智能货柜实时运维大屏',
    subtitle: `云端实时快照 ${syncStamp} | 在网货柜 ${metrics.totalCabinets} 台 | 陈列样本 ${metrics.totalPhotos} 份`,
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
    initialFilters: { area: '' },
    nodes: [
      {
        id: 'vo-sec-kpi',
        type: 'decoration',
        title: '核心运营分节',
        grid: { colSpan: 18, rowSpan: 1 },
        rect: { x: 20, y: 16, w: 1380, h: 56, zIndex: 1 },
        props: {
          type: 'section-title',
          variant: 'slash-flag',
          title: 'VendingOps 实时运维态势快照',
          subtitle: `SYNC ${syncStamp}`,
        },
      },
      {
        id: 'vo-live-badge',
        type: 'decoration',
        title: '遥测状态徽章',
        grid: { colSpan: 6, rowSpan: 1 },
        rect: { x: 1420, y: 16, w: 480, h: 56, zIndex: 2 },
        props: {
          type: 'status-badge',
          variant: 'live',
          title: '云端实时直连',
          subtitle: `${metrics.totalCabinets} 台货柜`,
        },
      },
      {
        id: 'vo-kpi-cabinets',
        type: 'metric-card',
        title: '在网售货柜规模',
        grid: { colSpan: 6, rowSpan: 1 },
        rect: { x: 20, y: 88, w: 452, h: 148, zIndex: 3 },
        props: {
          title: '在网售货柜规模',
          value: metrics.totalCabinets,
          unit: '台',
          decimals: 0,
          trend: metrics.activeCabinetRate,
          trendLabel: `在线运行 ${metrics.activeCabinets} 台 | 总货道 ${metrics.totalSlots} 格`,
          sparkline: areaCabinetCounts.length >= 2 ? areaCabinetCounts : [0, metrics.totalCabinets],
          severity: metrics.disabledCabinets > 0 ? 'warning' : 'success',
          clickable: true,
        },
      },
      {
        id: 'vo-kpi-fillrate',
        type: 'metric-card',
        title: '全网平均满载率',
        grid: { colSpan: 6, rowSpan: 1 },
        rect: { x: 492, y: 88, w: 452, h: 148, zIndex: 4 },
        props: {
          title: '全网平均满载率',
          value: metrics.avgFillRate,
          unit: '%',
          decimals: 1,
          trend: metrics.avgConfidence,
          trendLabel: `AI 视觉置信度 ${metrics.avgConfidence}%`,
          sparkline: metrics.fillRateTrend.length >= 2 ? metrics.fillRateTrend : [0, metrics.avgFillRate],
          severity: metrics.avgFillRate < 50 ? 'warning' : 'success',
        },
      },
      {
        id: 'vo-kpi-pending',
        type: 'metric-card',
        title: '待复核陈列样本',
        grid: { colSpan: 6, rowSpan: 1 },
        rect: { x: 964, y: 88, w: 452, h: 148, zIndex: 5 },
        props: {
          title: '待复核陈列样本',
          value: metrics.pendingPhotos,
          unit: '张',
          decimals: 0,
          trend:
            metrics.totalPhotos > 0
              ? toFixedNum((metrics.pendingPhotos / metrics.totalPhotos) * 100, 1)
              : 0,
          trendLabel: `通过 ${metrics.approvedPhotos} 张 | 驳回 ${metrics.rejectedPhotos} 张`,
          reverseTrendColor: true,
          sparkline: [metrics.approvedPhotos, metrics.rejectedPhotos, metrics.pendingPhotos],
          severity: metrics.pendingPhotos >= 5 ? 'warning' : 'normal',
        },
      },
      {
        id: 'vo-kpi-alerts',
        type: 'metric-card',
        title: '阈值告警事件数',
        grid: { colSpan: 6, rowSpan: 1 },
        rect: { x: 1436, y: 88, w: 464, h: 148, zIndex: 6 },
        props: {
          title: '阈值告警事件数',
          value: metrics.alerts.length,
          unit: '条',
          decimals: 0,
          trendLabel: `累计识别商品 ${metrics.totalDetectedProducts} 件`,
          severity: alertSeverity,
          tileMode: true,
        },
      },
      {
        id: 'vo-rank-area',
        type: 'rank-bar',
        title: '片区平均满载率排行',
        panel: true,
        panelVariant: 'title-notch',
        grid: { colSpan: 7, rowSpan: 2 },
        rect: { x: 20, y: 256, w: 540, h: 356, zIndex: 7 },
        props: {
          items: rankItems,
          max: 100,
          unit: '%',
          clickable: true,
          linkageDimension: 'area',
        },
      },
      {
        id: 'vo-map-areas',
        type: 'map-stage',
        title: '四大运营片区态势分布',
        panel: false,
        grid: { colSpan: 10, rowSpan: 2 },
        rect: { x: 580, y: 256, w: 760, h: 356, zIndex: 8 },
        props: {
          title: '四大运营片区态势分布',
          height: '100%',
          linkageDimension: 'area',
          points: mapPoints,
        },
      },
      {
        id: 'vo-chart-area-fill',
        type: 'chart-card',
        title: '片区货柜规模与满载率分布',
        panelVariant: 'chamfer-hud',
        grid: { colSpan: 7, rowSpan: 2 },
        rect: { x: 1360, y: 256, w: 540, h: 356, zIndex: 9 },
        props: {
          title: '片区货柜规模与满载率分布',
          height: '100%',
          linkageDimension: 'area',
          option: {
            tooltip: { trigger: 'axis' },
            legend: { top: 0, right: 8, textStyle: { fontSize: 11 } },
            grid: { left: 42, right: 42, top: 32, bottom: 26 },
            xAxis: { type: 'category', data: areaLabels },
            yAxis: [
              { type: 'value', name: '台数', minInterval: 1 },
              { type: 'value', name: '%', min: 0, max: 100, splitLine: { show: false } },
            ],
            series: [
              {
                name: '货柜数',
                type: 'bar',
                barWidth: 20,
                data: areaCabinetCounts,
              },
              {
                name: '满载率',
                type: 'line',
                yAxisIndex: 1,
                smooth: true,
                data: areaFillRates,
              },
            ],
          },
        },
      },
      {
        id: 'vo-scroll-photos',
        type: 'scroll-board',
        title: '最新陈列抓拍与视觉审核流',
        panel: true,
        panelVariant: 'tech',
        grid: { colSpan: 16, rowSpan: 2 },
        rect: { x: 20, y: 632, w: 1240, h: 320, zIndex: 10 },
        props: {
          columns: [
            { prop: 'level', label: '状态', width: 96, badge: true, align: 'center' },
            { prop: 'cabinet', label: '货柜与片区', width: 200 },
            { prop: 'summary', label: 'AI 识别指标摘要' },
            { prop: 'time', label: '抓拍时间', width: 116, align: 'right' },
          ],
          data: scrollRows,
          visibleRows: 5,
          rowHeight: 38,
          autoScroll: false,
        },
      },
      {
        id: 'vo-chart-review',
        type: 'chart-card',
        title: '陈列样本审核占比',
        panelVariant: 'cyber-corners',
        grid: { colSpan: 8, rowSpan: 2 },
        rect: { x: 1280, y: 632, w: 620, h: 320, zIndex: 11 },
        props: {
          title: '陈列样本审核占比',
          height: '100%',
          option: {
            tooltip: { trigger: 'item', formatter: '{b}: {c} 张 ({d}%)' },
            legend: { bottom: 0, textStyle: { fontSize: 11 } },
            series: [
              {
                name: '审核状态',
                type: 'pie',
                radius: ['46%', '72%'],
                center: ['50%', '43%'],
                itemStyle: { borderRadius: 4 },
                data: [
                  { name: '已通过', value: metrics.approvedPhotos },
                  { name: '待审核', value: metrics.pendingPhotos },
                  { name: '已驳回', value: metrics.rejectedPhotos },
                ],
              },
            ],
          },
        },
      },
    ],
  }
}

export interface UseVendingScreenDataOptions {
  pollInterval?: number
  immediate?: boolean
  serverThrottleMs?: number
}

export interface UseVendingScreenDataReturn {
  snapshot: ShallowRef<VendingScreenSnapshot | undefined>
  metrics: ComputedRef<VendingScreenMetrics>
  status: Ref<ScreenDataStatus>
  error: ShallowRef<Error | null>
  updatedAt: Ref<number | null>
  paused: Ref<boolean>
  limitedPermissions: ComputedRef<LimitedPermissionInfo[]>
  partialErrors: ComputedRef<string[]>
  refresh: () => Promise<VendingScreenSnapshot | undefined>
  start: () => void
  stop: () => void
  streamDebugger: StreamDebuggerController<VendingScreenSnapshot>
  streamStats: Ref<StreamDebuggerStats>
  streamFrames: Ref<RecordedStreamFrame<VendingScreenSnapshot>[]>
  streamGaps: Ref<StreamGapRange[]>
  simulatedOffline: Ref<boolean>
  toggleSimulatedOffline: () => void
  triggerGapBackfill: () => Promise<number>
  replayRecordedFrames: (speed?: number) => void
  stopReplayFrames: () => void
  clearRecordedFrames: () => void
}

/**
 * Live vending-ops command-center data composable powered by `@vebk/screen`'s `useScreenData`
 * and `@vebk/screen-3d`'s `createStreamDebugger`. Zero mock fallback: strictly calls real
 * `vending-ops-server` endpoints with permission guards and >=15s throttling on `/monitor/server`.
 */
export function useVendingScreenData(
  options: UseVendingScreenDataOptions = {},
): UseVendingScreenDataReturn {
  const authStore = useAuthStore()
  const serverThrottleMs = Math.max(15_000, options.serverThrottleMs ?? SERVER_POLL_MIN_INTERVAL_MS)

  let sequenceNo = 0
  let lastServerFetchedAt = 0
  let cachedServerInfo: ServerInfo | null = null
  let lastCabinets: Cabinet[] = []
  let lastCabinetTotal = 0
  let lastPhotos: Photo[] = []
  let lastPhotoTotal = 0
  let lastInspectors: Inspector[] = []
  let lastInspectorTotal = 0
  let lastRecognitions: Recognition[] = []

  const simulatedOffline = ref(false)
  const streamFrames = ref<RecordedStreamFrame<VendingScreenSnapshot>[]>([])
  const streamGaps = ref<StreamGapRange[]>([])

  let upstreamOnMessage: ((payload: VendingScreenSnapshot) => void) | null = null
  let upstreamOnStatus: ((connected: boolean) => void) | null = null

  async function fetchLiveSnapshot(overrideSeq?: number): Promise<VendingScreenSnapshot> {
    const now = Date.now()
    const limitedPermissions: LimitedPermissionInfo[] = []
    const partialErrors: string[] = []

    const canCabinet = authStore.can('vending:cabinet:list')
    const canPhoto = authStore.can('vending:photo:list')
    const canInspector = authStore.can('vending:inspector:list')
    const canRecognition = authStore.can('vending:recognition:list')
    const canServer = authStore.can('monitor:server:list')

    if (!canCabinet) {
      limitedPermissions.push({
        permission: 'vending:cabinet:list',
        resource: '货柜台账',
        reason: '当前角色未授予货柜列表查看权限',
      })
    }
    if (!canPhoto) {
      limitedPermissions.push({
        permission: 'vending:photo:list',
        resource: '陈列抓拍照片',
        reason: '当前角色未授予照片列表查看权限',
      })
    }
    if (!canInspector) {
      limitedPermissions.push({
        permission: 'vending:inspector:list',
        resource: '巡检员档案',
        reason: '已按权限自动跳过 /vending/inspector/list 请求',
      })
    }
    if (!canRecognition) {
      limitedPermissions.push({
        permission: 'vending:recognition:list',
        resource: 'AI 识别阈值策略',
        reason: '已按权限自动跳过 /vending/recognition/list 请求',
      })
    }
    if (!canServer) {
      limitedPermissions.push({
        permission: 'monitor:server:list',
        resource: '云端主机监控',
        reason: '已按权限自动跳过 /monitor/server 轮询',
      })
    }

    const shouldFetchServer =
      canServer && (cachedServerInfo === null || now - lastServerFetchedAt >= serverThrottleMs)

    const tasks: Array<Promise<{ key: string; ok: boolean; err?: string }>> = []
    let coreAttempted = 0
    let coreSucceeded = 0

    if (canCabinet) {
      coreAttempted += 1
      tasks.push(
        listCabinets({ pageNum: 1, pageSize: 200 }, { silentError: true })
          .then((res) => {
            lastCabinets = res.rows ?? []
            lastCabinetTotal = res.total ?? lastCabinets.length
            coreSucceeded += 1
            return { key: 'cabinet', ok: true }
          })
          .catch((err) => {
            const msg = err instanceof Error ? err.message : '货柜数据拉取失败'
            partialErrors.push(`货柜列表: ${msg}`)
            return { key: 'cabinet', ok: false, err: msg }
          }),
      )
    }

    if (canPhoto) {
      coreAttempted += 1
      tasks.push(
        listPhotos({ pageNum: 1, pageSize: 200 }, { silentError: true })
          .then((res) => {
            lastPhotos = res.rows ?? []
            lastPhotoTotal = res.total ?? lastPhotos.length
            coreSucceeded += 1
            return { key: 'photo', ok: true }
          })
          .catch((err) => {
            const msg = err instanceof Error ? err.message : '照片数据拉取失败'
            partialErrors.push(`陈列照片: ${msg}`)
            return { key: 'photo', ok: false, err: msg }
          }),
      )
    }

    if (canInspector) {
      tasks.push(
        listInspectors({ pageNum: 1, pageSize: 100 }, { silentError: true })
          .then((res) => {
            lastInspectors = res.rows ?? []
            lastInspectorTotal = res.total ?? lastInspectors.length
            return { key: 'inspector', ok: true }
          })
          .catch((err) => {
            const msg = err instanceof Error ? err.message : '巡检员数据拉取失败'
            partialErrors.push(`巡检员: ${msg}`)
            return { key: 'inspector', ok: false, err: msg }
          }),
      )
    }

    if (canRecognition) {
      tasks.push(
        listRecognitions({ pageNum: 1, pageSize: 50 }, { silentError: true })
          .then((res) => {
            lastRecognitions = res.rows ?? []
            return { key: 'recognition', ok: true }
          })
          .catch((err) => {
            const msg = err instanceof Error ? err.message : '识别阈值拉取失败'
            partialErrors.push(`识别阈值: ${msg}`)
            return { key: 'recognition', ok: false, err: msg }
          }),
      )
    }

    if (shouldFetchServer) {
      tasks.push(
        getServerInfo({ silentError: true })
          .then((res) => {
            cachedServerInfo = res.data ?? null
            lastServerFetchedAt = Date.now()
            return { key: 'server', ok: true }
          })
          .catch((err) => {
            const msg = err instanceof Error ? err.message : '主机指标拉取失败'
            partialErrors.push(`主机监控: ${msg}`)
            return { key: 'server', ok: false, err: msg }
          }),
      )
    }

    await Promise.all(tasks)

    if (coreAttempted > 0 && coreSucceeded === 0) {
      throw new Error(partialErrors[0] || '实时业务接口暂时不可用')
    }

    const nextSeq = typeof overrideSeq === 'number' ? overrideSeq : ++sequenceNo
    if (nextSeq > sequenceNo) {
      sequenceNo = nextSeq
    }

    return {
      seq: nextSeq,
      fetchedAt: Date.now(),
      cabinets: [...lastCabinets],
      cabinetTotal: lastCabinetTotal,
      photos: [...lastPhotos],
      photoTotal: lastPhotoTotal,
      inspectors: [...lastInspectors],
      inspectorTotal: lastInspectorTotal,
      recognitions: [...lastRecognitions],
      serverInfo: cachedServerInfo,
      limitedPermissions,
      partialErrors,
    }
  }

  const streamStats = ref<StreamDebuggerStats>({
    connected: true,
    recording: true,
    replaying: false,
    frameCount: 0,
    gapCount: 0,
    backfilledFrames: 0,
    lastSeq: null,
  })

  const streamDebugger = createStreamDebugger<VendingScreenSnapshot>({
    maxFrames: 120,
    getSeq: (payload) => payload.seq,
    fetchGap: async (fromSeq, toSeq) => {
      const recovered: VendingScreenSnapshot[] = []
      const clampedTo = Math.min(toSeq, fromSeq + 2)
      for (let seq = fromSeq; seq <= clampedTo; seq++) {
        try {
          const snap = await fetchLiveSnapshot(seq)
          recovered.push(snap)
        } catch {
          break
        }
      }
      return recovered
    },
    onChange: (stats) => {
      streamStats.value = stats
      streamFrames.value = streamDebugger.getFrames()
      streamGaps.value = streamDebugger.getGaps()
      simulatedOffline.value = !stats.connected && stats.frameCount > 0
    },
  })

  const upstreamSubscribe: StreamSubscribeFn<VendingScreenSnapshot> = (onMessage, onStatus) => {
    upstreamOnMessage = onMessage
    upstreamOnStatus = onStatus
    onStatus(true)
    return () => {
      if (upstreamOnMessage === onMessage) upstreamOnMessage = null
      if (upstreamOnStatus === onStatus) upstreamOnStatus = null
    }
  }

  const screenData = useScreenData<VendingScreenSnapshot>({
    pollInterval: options.pollInterval ?? 15_000,
    pauseWhenHidden: true,
    immediate: options.immediate !== false,
    demoMode: false,
    subscribe: streamDebugger.wrapSubscribe(upstreamSubscribe),
    fetcher: async () => {
      if (simulatedOffline.value) {
        throw new Error('已开启流调试器模拟断线状态，保留末次有效业务快照')
      }
      const snapshot = await fetchLiveSnapshot()
      if (upstreamOnMessage) {
        upstreamOnMessage(snapshot)
      } else {
        await streamDebugger.ingest(snapshot, 'live')
      }
      upstreamOnStatus?.(true)
      return snapshot
    },
  })

  const snapshot: ShallowRef<VendingScreenSnapshot | undefined> = screenData.data

  const metrics = computed<VendingScreenMetrics>(() => {
    const snap = snapshot.value
    if (!snap) {
      return aggregateVendingMetrics([], [], [], [], null)
    }
    return aggregateVendingMetrics(
      snap.cabinets,
      snap.photos,
      snap.inspectors,
      snap.recognitions,
      snap.serverInfo,
    )
  })

  const limitedPermissions = computed<LimitedPermissionInfo[]>(
    () => snapshot.value?.limitedPermissions ?? [],
  )
  const partialErrors = computed<string[]>(() => snapshot.value?.partialErrors ?? [])

  function toggleSimulatedOffline() {
    if (simulatedOffline.value) {
      simulatedOffline.value = false
      streamDebugger.simulateReconnect()
      void screenData.refresh()
    } else {
      simulatedOffline.value = true
      streamDebugger.simulateDisconnect()
    }
  }

  async function triggerGapBackfill(): Promise<number> {
    const nextMissingSeq = (streamDebugger.getStats().lastSeq ?? sequenceNo) + 1
    return streamDebugger.backfillRange(nextMissingSeq, nextMissingSeq)
  }

  function replayRecordedFrames(speed = 2) {
    streamDebugger.replay({ speed, baseIntervalMs: 360 })
  }

  function stopReplayFrames() {
    streamDebugger.stopReplay()
  }

  function clearRecordedFrames() {
    streamDebugger.clear()
  }

  onScopeDispose(() => {
    streamDebugger.dispose()
  })

  return {
    snapshot,
    metrics,
    status: screenData.status,
    error: screenData.error,
    updatedAt: screenData.updatedAt,
    paused: screenData.paused,
    limitedPermissions,
    partialErrors,
    refresh: screenData.refresh,
    start: screenData.start,
    stop: screenData.stop,
    streamDebugger,
    streamStats,
    streamFrames,
    streamGaps,
    simulatedOffline,
    toggleSimulatedOffline,
    triggerGapBackfill,
    replayRecordedFrames,
    stopReplayFrames,
    clearRecordedFrames,
  }
}
