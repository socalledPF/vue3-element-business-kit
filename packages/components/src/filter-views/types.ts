import type { MaybePromise, Recordable } from '@vebk/utils'

export interface ProFilterView {
  id: string
  name: string
  params: Recordable
  count?: number
  preset?: boolean
}

export interface ProFilterViewsProps {
  modelValue?: string
  presetViews?: ProFilterView[]
  currentParams?: Recordable
  persistenceKey?: string
  showAll?: boolean
  allText?: string
  savable?: boolean
  onSaveView?: (view: ProFilterView) => MaybePromise<ProFilterView | void>
  onDeleteView?: (view: ProFilterView) => MaybePromise<void>
}
