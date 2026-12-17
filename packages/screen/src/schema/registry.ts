import type { Component } from 'vue'
import { shallowRef } from 'vue'
import {
  ScreenChartCard,
  ScreenDecoration,
  ScreenMapStage,
  ScreenMetricCard,
  ScreenNumberFlip,
  ScreenRankBar,
  ScreenScrollBoard,
  ScreenVideoWall,
} from '../components'
import type { ScreenWidgetDefinition, ScreenWidgetMeta } from './types'

const widgetRegistry = new Map<string, ScreenWidgetDefinition>()
const registryVersion = shallowRef(0)
let builtinsSeeded = false

function ensureBuiltins(): void {
  if (builtinsSeeded) return
  builtinsSeeded = true
  const builtins: Array<[string, Component, Omit<ScreenWidgetMeta, 'type'>]> = [
    [
      'metric-card',
      ScreenMetricCard,
      { label: 'KPI 指标卡', category: 'metric', defaultSize: { colSpan: 6, rowSpan: 1 } },
    ],
    [
      'number-flip',
      ScreenNumberFlip,
      { label: '数字翻牌器', category: 'metric', defaultSize: { colSpan: 6, rowSpan: 1 } },
    ],
    [
      'chart-card',
      ScreenChartCard,
      { label: '联动图表卡', category: 'chart', defaultSize: { colSpan: 8, rowSpan: 2 } },
    ],
    [
      'scroll-board',
      ScreenScrollBoard,
      { label: '实时滚动告警榜', category: 'list', defaultSize: { colSpan: 8, rowSpan: 2 } },
    ],
    [
      'rank-bar',
      ScreenRankBar,
      { label: '胶囊进度排行', category: 'list', defaultSize: { colSpan: 8, rowSpan: 2 } },
    ],
    [
      'map-stage',
      ScreenMapStage,
      { label: 'IOC 地理/3D 舞台', category: 'stage', defaultSize: { colSpan: 10, rowSpan: 3 } },
    ],
    [
      'video-wall',
      ScreenVideoWall,
      { label: '多宫格视频墙', category: 'media', defaultSize: { colSpan: 8, rowSpan: 2 } },
    ],
    [
      'decoration',
      ScreenDecoration,
      {
        label: '装饰元素 / HUD',
        category: 'decoration',
        defaultSize: { colSpan: 6, rowSpan: 1 },
        defaultProps: {
          type: 'section-title',
          variant: 'slash-flag',
          title: '核心运行指标分区',
          subtitle: '01',
        },
      },
    ],
  ]

  for (const [type, component, meta] of builtins) {
    if (!widgetRegistry.has(type)) {
      widgetRegistry.set(type, {
        component,
        meta: { ...meta, type },
      })
    }
  }
}

export function registerScreenWidget(
  type: string,
  component: Component,
  meta: Omit<ScreenWidgetMeta, 'type'> & { type?: string },
): void {
  ensureBuiltins()
  widgetRegistry.set(type, {
    component,
    meta: {
      ...meta,
      type,
    },
  })
  registryVersion.value += 1
}

export function unregisterScreenWidget(type: string): boolean {
  ensureBuiltins()
  const removed = widgetRegistry.delete(type)
  if (removed) {
    registryVersion.value += 1
  }
  return removed
}

export function getScreenWidget(type: string): ScreenWidgetDefinition | undefined {
  ensureBuiltins()
  void registryVersion.value
  return widgetRegistry.get(type)
}

export function listScreenWidgets(): ScreenWidgetMeta[] {
  ensureBuiltins()
  void registryVersion.value
  return Array.from(widgetRegistry.values()).map((entry) => entry.meta)
}
