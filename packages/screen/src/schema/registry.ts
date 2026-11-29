import type { Component } from 'vue'
import {
  ScreenChartCard,
  ScreenMapStage,
  ScreenMetricCard,
  ScreenNumberFlip,
  ScreenRankBar,
  ScreenScrollBoard,
  ScreenVideoWall,
} from '../components'
import type { ScreenWidgetDefinition, ScreenWidgetMeta } from './types'

const widgetRegistry = new Map<string, ScreenWidgetDefinition>()

export function registerScreenWidget(
  type: string,
  component: Component,
  meta: Omit<ScreenWidgetMeta, 'type'> & { type?: string },
): void {
  widgetRegistry.set(type, {
    component,
    meta: {
      ...meta,
      type,
    },
  })
}

export function unregisterScreenWidget(type: string): boolean {
  return widgetRegistry.delete(type)
}

export function getScreenWidget(type: string): ScreenWidgetDefinition | undefined {
  return widgetRegistry.get(type)
}

export function listScreenWidgets(): ScreenWidgetMeta[] {
  return Array.from(widgetRegistry.values()).map((entry) => entry.meta)
}

// Register built-in Phase 1 MVP widgets by default
registerScreenWidget('metric-card', ScreenMetricCard, {
  label: 'KPI 指标卡',
  category: 'metric',
  defaultSize: { colSpan: 6, rowSpan: 1 },
})
registerScreenWidget('number-flip', ScreenNumberFlip, {
  label: '数字翻牌器',
  category: 'metric',
  defaultSize: { colSpan: 6, rowSpan: 1 },
})
registerScreenWidget('chart-card', ScreenChartCard, {
  label: '联动图表卡',
  category: 'chart',
  defaultSize: { colSpan: 8, rowSpan: 2 },
})
registerScreenWidget('scroll-board', ScreenScrollBoard, {
  label: '实时滚动告警榜',
  category: 'list',
  defaultSize: { colSpan: 8, rowSpan: 2 },
})
registerScreenWidget('rank-bar', ScreenRankBar, {
  label: '胶囊进度排行',
  category: 'list',
  defaultSize: { colSpan: 8, rowSpan: 2 },
})
registerScreenWidget('map-stage', ScreenMapStage, {
  label: 'IOC 地理/3D 舞台',
  category: 'stage',
  defaultSize: { colSpan: 10, rowSpan: 3 },
})
registerScreenWidget('video-wall', ScreenVideoWall, {
  label: '多宫格视频墙',
  category: 'media',
  defaultSize: { colSpan: 8, rowSpan: 2 },
})
