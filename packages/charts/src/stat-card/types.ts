import type { Component } from 'vue'

export type ProStatCardValueType = 'number' | 'money' | 'percent' | 'raw'
export type ProStatSparklineType = 'line' | 'area' | 'bar'

export interface ProStatCardProps {
  title: string
  value?: number | string | null
  valueType?: ProStatCardValueType
  prefix?: string
  suffix?: string
  precision?: number
  currency?: string
  trend?: number
  trendLabel?: string
  reverseTrendColor?: boolean
  description?: string
  icon?: Component
  loading?: boolean
  sparkline?: number[]
  sparklineType?: ProStatSparklineType
  sparklineColor?: string
  clickable?: boolean
  bordered?: boolean
}
