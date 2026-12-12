import type { DictTagType } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'

export type ProTimelineStatus =
  | 'pending'
  | 'processing'
  | 'approved'
  | 'rejected'
  | 'canceled'
  | 'info'
  | 'warning'

export interface ProTimelineMetaItem {
  label: string
  value: string | number
}

export interface ProTimelineAttachment {
  name: string
  url: string
}

export interface ProTimelineItem {
  id?: string | number
  title: string
  description?: string
  timestamp?: string | number | Date
  operator?: string
  role?: string
  avatar?: string
  status?: ProTimelineStatus
  tag?: string
  tagType?: DictTagType
  meta?: ProTimelineMetaItem[]
  attachments?: ProTimelineAttachment[]
  detail?: string | Recordable
  raw?: Recordable
}

export interface ProTimelineProps {
  items?: ProTimelineItem[]
  reverse?: boolean
  maxVisible?: number
  showFilter?: boolean
  statusLabels?: Partial<Record<ProTimelineStatus, string>>
  dateFormat?: string
  card?: boolean
  compact?: boolean
  clickable?: boolean
  emptyText?: string
}
