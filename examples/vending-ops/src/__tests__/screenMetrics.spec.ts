import { describe, expect, it } from 'vitest'
import { validateScreenSchema } from '@vebk/screen-designer'
import {
  aggregateVendingMetrics,
  buildVendingScreenDesignerSchema,
  filterVendingSnapshotByLinkage,
  type VendingScreenSnapshot,
} from '@/composables/useVendingScreenData'
import type { ServerInfo } from '@/types/monitor'
import type { Cabinet, Inspector, Photo, Recognition } from '@/types/vending'

const SAMPLE_CABINETS: Cabinet[] = [
  {
    cabinetId: 1,
    cabinetCode: 'CAB-E01',
    cabinetName: '张江科技园1号柜',
    cabinetType: '1',
    areaName: '东区',
    address: '浦东新区张江路88号',
    slotCount: 60,
    contactName: '张三',
    contactPhone: '13800138001',
    validFrom: '2026-01-01',
    validUntil: '2027-01-01',
    status: '0',
  },
  {
    cabinetId: 2,
    cabinetCode: 'CAB-S01',
    cabinetName: '徐汇滨江2号柜',
    cabinetType: '2',
    areaName: '南区',
    address: '徐汇区龙腾大道66号',
    slotCount: 48,
    contactName: '李四',
    contactPhone: '13800138002',
    validFrom: '2026-01-01',
    validUntil: '2026-12-31',
    status: '0',
  },
  {
    cabinetId: 3,
    cabinetCode: 'CAB-W01',
    cabinetName: '虹桥枢纽3号柜',
    cabinetType: '3',
    areaName: '西区',
    address: '闵行区申虹路18号',
    slotCount: 36,
    contactName: '王五',
    contactPhone: '13800138003',
    validFrom: '2025-06-01',
    validUntil: '2026-06-01',
    status: '1',
  },
]

const SAMPLE_RECOGNITIONS: Recognition[] = [
  {
    recognitionId: 1,
    cabinetType: '1',
    minConfidence: 80,
    overlapThreshold: 45,
    minBoxSize: 20,
    maxBoxCount: 100,
    brightnessMin: 30,
    brightnessMax: 220,
    blurThreshold: 120,
    tiltMax: 15,
    fillWarnRate: 50,
    fillAlertRate: 30,
    misplaceTolerance: 10,
    reviewBelow: 75,
    captureInterval: 300,
    retryTimes: 3,
    timeoutSeconds: 15,
  },
  {
    recognitionId: 2,
    cabinetType: '2',
    minConfidence: 82,
    overlapThreshold: 45,
    minBoxSize: 20,
    maxBoxCount: 100,
    brightnessMin: 30,
    brightnessMax: 220,
    blurThreshold: 120,
    tiltMax: 15,
    fillWarnRate: 55,
    fillAlertRate: 35,
    misplaceTolerance: 10,
    reviewBelow: 78,
    captureInterval: 300,
    retryTimes: 3,
    timeoutSeconds: 15,
  },
]

const SAMPLE_PHOTOS: Photo[] = [
  {
    photoId: 101,
    cabinetId: 1,
    cabinetCode: 'CAB-E01',
    shelfImage: '/profile/upload/2026/04/e01-latest.svg',
    shotTime: '2026-04-10 10:00:00',
    productCount: 12,
    fillRate: 22.5, // critical (< 30)
    confidence: 70.0, // low confidence (< 75)
    reviewStatus: '0',
  },
  {
    photoId: 102,
    cabinetId: 2,
    cabinetCode: 'CAB-S01',
    shelfImage: '/profile/upload/2026/04/s01-latest.svg',
    shotTime: '2026-04-10 10:05:00',
    productCount: 28,
    fillRate: 48.0, // warning (< 55, >= 35)
    confidence: 92.4,
    reviewStatus: '1',
  },
  {
    photoId: 103,
    cabinetId: 3,
    cabinetCode: 'CAB-W01',
    shelfImage: '/profile/upload/2026/04/w01-latest.svg',
    shotTime: '2026-04-10 09:50:00',
    productCount: 30,
    fillRate: 84.5,
    confidence: 96.2,
    reviewStatus: '2',
    rejectReason: '画面反光',
  },
]

const SAMPLE_INSPECTORS: Inspector[] = [
  {
    inspectorId: 1,
    inspectorCode: 'INS-01',
    inspectorName: '陈巡检',
    phone: '13900139001',
    areaName: '东区',
    status: '0',
  },
  {
    inspectorId: 2,
    inspectorCode: 'INS-02',
    inspectorName: '赵巡检',
    phone: '13900139002',
    areaName: '南区',
    status: '1',
  },
]

const SAMPLE_SERVER: ServerInfo = {
  cpu: { cpuNum: 4, total: 100, sys: 20, used: 70, wait: 0, free: 10 }, // 90% -> critical alert
  mem: { total: 16, used: 14.2, free: 1.8, usage: 88.8 }, // >85% -> warning alert
  jvm: {
    total: 4,
    max: 4,
    free: 1.5,
    used: 2.5,
    usage: 62.5,
    name: 'OpenJDK',
    version: '17.0.10',
    home: '/usr/lib/jvm',
    startTime: '2026-04-01 00:00:00',
    runTime: '9天10小时',
    inputArgs: '-Xmx4g',
  },
  sys: {
    computerName: 'vending-prod-01',
    computerIp: '10.0.0.12',
    userDir: '/app',
    osName: 'Linux',
    osArch: 'amd64',
  },
  sysFiles: [
    {
      dirName: '/',
      sysTypeName: 'ext4',
      typeName: 'root',
      total: '100 GB',
      free: '40 GB',
      used: '60 GB',
      usage: 60,
    },
  ],
}

describe('screenMetrics helpers', () => {
  describe('aggregateVendingMetrics', () => {
    it('handles empty inputs gracefully with canonical regions and zero alerts', () => {
      const metrics = aggregateVendingMetrics([], [], [], [], null)

      expect(metrics.totalCabinets).toBe(0)
      expect(metrics.activeCabinetRate).toBe(0)
      expect(metrics.totalPhotos).toBe(0)
      expect(metrics.avgFillRate).toBe(0)
      expect(metrics.avgConfidence).toBe(0)
      expect(metrics.areaBreakdown.map((a) => a.areaName)).toEqual(['东区', '南区', '西区', '北区'])
      expect(metrics.alerts).toEqual([])
      expect(metrics.serverHealth).toBeNull()
    })

    it('aggregates KPIs, geo topology, 3D hotspots, and threshold alerts accurately', () => {
      const metrics = aggregateVendingMetrics(
        SAMPLE_CABINETS,
        SAMPLE_PHOTOS,
        SAMPLE_INSPECTORS,
        SAMPLE_RECOGNITIONS,
        SAMPLE_SERVER,
      )

      expect(metrics.totalCabinets).toBe(3)
      expect(metrics.activeCabinets).toBe(2)
      expect(metrics.disabledCabinets).toBe(1)
      expect(metrics.activeCabinetRate).toBe(66.7)
      expect(metrics.totalSlots).toBe(144)

      expect(metrics.totalPhotos).toBe(3)
      expect(metrics.pendingPhotos).toBe(1)
      expect(metrics.approvedPhotos).toBe(1)
      expect(metrics.rejectedPhotos).toBe(1)
      expect(metrics.totalDetectedProducts).toBe(70)
      expect(metrics.avgFillRate).toBe(51.7)
      expect(metrics.avgConfidence).toBe(86.2)

      expect(metrics.totalInspectors).toBe(2)
      expect(metrics.activeInspectors).toBe(1)

      expect(metrics.venueNodes).toHaveLength(3)
      expect(metrics.hotspots3d).toHaveLength(3)
      expect(metrics.cabinetRankList.map((r) => r.cabinetCode)).toEqual([
        'CAB-W01',
        'CAB-S01',
        'CAB-E01',
      ])
      expect(metrics.geoStageData.points?.length ?? 0).toBeGreaterThanOrEqual(7)
      expect(metrics.geoStageData.lines?.length ?? 0).toBeGreaterThanOrEqual(7)

      expect(metrics.serverHealth).toMatchObject({
        cpuUsage: 90,
        memUsage: 88.8,
        cpuNum: 4,
        maxDiskUsage: 60,
      })

      // Expect critical fill alert (CAB-E01), warning fill alert (CAB-S01),
      // danger confidence alert (CAB-E01), critical server CPU alert, warning server MEM alert
      const dedupeKeys = metrics.alerts.map((a) => a.dedupeKey)
      expect(dedupeKeys).toContain('fill-crit:CAB-E01')
      expect(dedupeKeys).toContain('conf-low:CAB-E01')
      expect(dedupeKeys).toContain('fill-warn:CAB-S01')
      expect(dedupeKeys).toContain('server:cpu-high')
      expect(dedupeKeys).toContain('server:mem-high')

      // Alerts sorted highest severity first
      expect(metrics.alerts[0].level).toBe('critical')
    })
  })

  describe('filterVendingSnapshotByLinkage', () => {
    const snapshot: VendingScreenSnapshot = {
      seq: 1,
      fetchedAt: Date.now(),
      cabinets: SAMPLE_CABINETS,
      cabinetTotal: SAMPLE_CABINETS.length,
      photos: SAMPLE_PHOTOS,
      photoTotal: SAMPLE_PHOTOS.length,
      inspectors: SAMPLE_INSPECTORS,
      inspectorTotal: SAMPLE_INSPECTORS.length,
      recognitions: SAMPLE_RECOGNITIONS,
      serverInfo: SAMPLE_SERVER,
      limitedPermissions: [],
      partialErrors: [],
    }

    it('returns empty metrics when snapshot is undefined', () => {
      const empty = filterVendingSnapshotByLinkage(undefined, { area: '东区' })
      expect(empty.totalCabinets).toBe(0)
      expect(empty.totalPhotos).toBe(0)
    })

    it('returns full snapshot metrics when no linkage filters are active', () => {
      const full = filterVendingSnapshotByLinkage(snapshot, {})
      expect(full.totalCabinets).toBe(3)
      expect(full.totalPhotos).toBe(3)
      expect(full.totalInspectors).toBe(2)
    })

    it('cross-filters cabinets, photos, and inspectors by area', () => {
      const east = filterVendingSnapshotByLinkage(snapshot, { area: '东区' })
      expect(east.totalCabinets).toBe(1)
      expect(east.venueNodes[0].cabinetCode).toBe('CAB-E01')
      expect(east.totalPhotos).toBe(1)
      expect(east.totalInspectors).toBe(1)
    })

    it('cross-filters cabinets and photos by cabinetCode', () => {
      const cab = filterVendingSnapshotByLinkage(snapshot, { cabinetCode: 'CAB-S01' })
      expect(cab.totalCabinets).toBe(1)
      expect(cab.venueNodes[0].areaName).toBe('南区')
      expect(cab.totalPhotos).toBe(1)
      expect(cab.avgFillRate).toBe(48)
    })
  })

  describe('buildVendingScreenDesignerSchema', () => {
    it('builds a valid @vebk/screen-designer ScreenSchema for both empty and populated metrics', () => {
      const emptySchema = buildVendingScreenDesignerSchema(
        aggregateVendingMetrics([], [], [], [], null),
      )
      const emptyValidation = validateScreenSchema(emptySchema)
      expect(emptyValidation.valid).toBe(true)
      expect(emptyValidation.errors).toEqual([])

      const liveMetrics = aggregateVendingMetrics(
        SAMPLE_CABINETS,
        SAMPLE_PHOTOS,
        SAMPLE_INSPECTORS,
        SAMPLE_RECOGNITIONS,
        SAMPLE_SERVER,
      )
      const liveSchema = buildVendingScreenDesignerSchema(liveMetrics)
      const liveValidation = validateScreenSchema(liveSchema)

      expect(liveValidation.valid).toBe(true)
      expect(liveValidation.errors).toEqual([])
      expect(liveSchema.nodes.length).toBeGreaterThanOrEqual(11)

      for (const node of liveSchema.nodes) {
        expect(node.grid).toBeDefined()
        expect(node.rect).toBeDefined()
      }

      const kpiCabinets = liveSchema.nodes.find((n) => n.id === 'vo-kpi-cabinets')
      expect(kpiCabinets?.props?.value).toBe(3)
    })
  })
})
