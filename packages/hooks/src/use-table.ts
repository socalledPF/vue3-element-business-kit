import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, ref, shallowRef, toValue, watch } from 'vue'
import type { Recordable } from '@vebk/utils'
import { deepClone, getByPath } from '@vebk/utils'
import type { VebkTableConfig } from './context'
import { useGlobalConfig } from './context'

export interface TableSortState {
  prop?: string | null
  order?: 'ascending' | 'descending' | null
}

export interface TablePaginationOption {
  currentPage?: number
  pageSize?: number
  pageSizes?: number[]
}

export interface UseTableOptions<TRow = Recordable, TQuery extends Recordable = Recordable> {
  request?: (params: Recordable) => Promise<any>
  staticData?: MaybeRefOrGetter<TRow[] | undefined>
  defaultParams?: TQuery
  immediate?: boolean
  pagination?: boolean | TablePaginationOption
  tableConfig?: VebkTableConfig
  beforeSearch?: (params: Recordable) => Recordable
  transformResponse?: (response: unknown) => { list: TRow[]; total: number }
  onLoadSuccess?: (list: TRow[], total: number) => void
  onLoadError?: (error: Error) => void
}

export interface UseTableReturn<TRow = Recordable, TQuery extends Recordable = Recordable> {
  data: Ref<TRow[]>
  loading: Ref<boolean>
  error: Ref<Error | null>
  total: Ref<number>
  currentPage: Ref<number>
  pageSize: Ref<number>
  pageSizes: ComputedRef<number[]>
  searchParams: Ref<TQuery>
  sortState: Ref<TableSortState>
  fetchData: () => Promise<void>
  search: (params?: Partial<TQuery>) => Promise<void>
  reload: () => Promise<void>
  refresh: () => Promise<void>
  reset: () => Promise<void>
  handlePageChange: (page: number) => Promise<void>
  handleSizeChange: (size: number) => Promise<void>
  handleSortChange: (sort: TableSortState) => Promise<void>
}

export function useTable<TRow = Recordable, TQuery extends Recordable = Recordable>(
  options: UseTableOptions<TRow, TQuery> = {},
): UseTableReturn<TRow, TQuery> {
  const globalConfig = useGlobalConfig()

  const mergedTableConfig = computed(() => ({
    ...globalConfig.value.table,
    ...(options.tableConfig ?? {}),
  }))

  const paginationEnabled = computed(() => options.pagination !== false)
  const initialPagination = typeof options.pagination === 'object' ? options.pagination : {}

  const data = shallowRef<TRow[]>([])
  const loading = ref(false)
  const error = shallowRef<Error | null>(null)
  const total = ref(0)
  const currentPage = ref(initialPagination.currentPage ?? 1)
  const pageSize = ref(
    initialPagination.pageSize ?? mergedTableConfig.value.defaultPageSize ?? 20,
  )
  const pageSizes = computed(
    () => initialPagination.pageSizes ?? mergedTableConfig.value.pageSizes ?? [10, 20, 50, 100],
  )
  const searchParams = ref<TQuery>(deepClone((options.defaultParams ?? {}) as TQuery)) as Ref<TQuery>
  const sortState = ref<TableSortState>({})

  let latestRequestId = 0

  const extractListAndTotal = (res: unknown): { list: TRow[]; total: number } => {
    const customTransform = options.transformResponse ?? mergedTableConfig.value.transformResponse
    if (customTransform) {
      return customTransform(res)
    }
    if (Array.isArray(res)) {
      return { list: res as TRow[], total: res.length }
    }
    const listField = mergedTableConfig.value.listField || 'list'
    const totalField = mergedTableConfig.value.totalField || 'total'

    const list =
      getByPath<TRow[]>(res, listField) ??
      getByPath<TRow[]>(res, 'records') ??
      getByPath<TRow[]>(res, 'data.list') ??
      getByPath<TRow[]>(res, 'data') ??
      []
    const normalizedList = Array.isArray(list) ? list : []
    const rawTotal =
      getByPath<number>(res, totalField) ??
      getByPath<number>(res, 'data.total') ??
      normalizedList.length

    return {
      list: normalizedList,
      total: Number.isFinite(Number(rawTotal)) ? Number(rawTotal) : normalizedList.length,
    }
  }

  const syncStaticData = () => {
    const source = toValue(options.staticData)
    if (!source) return
    total.value = source.length
    if (paginationEnabled.value) {
      const start = (currentPage.value - 1) * pageSize.value
      data.value = source.slice(start, start + pageSize.value)
    } else {
      data.value = [...source]
    }
  }

  const fetchData = async (): Promise<void> => {
    if (!options.request) {
      syncStaticData()
      return
    }

    const requestId = ++latestRequestId
    loading.value = true
    error.value = null

    try {
      const cfg = mergedTableConfig.value
      let queryPayload: Recordable = {
        ...deepClone(searchParams.value),
      }
      if (paginationEnabled.value) {
        queryPayload[cfg.pageField] = currentPage.value
        queryPayload[cfg.pageSizeField] = pageSize.value
      }
      if (sortState.value.prop && sortState.value.order) {
        queryPayload.sortField = sortState.value.prop
        queryPayload.sortOrder = sortState.value.order === 'ascending' ? 'asc' : 'desc'
      }
      if (options.beforeSearch) {
        queryPayload = options.beforeSearch(queryPayload)
      }

      const response = await options.request(queryPayload)
      if (requestId !== latestRequestId) return

      const parsed = extractListAndTotal(response)
      data.value = parsed.list
      total.value = parsed.total
      options.onLoadSuccess?.(parsed.list, parsed.total)
    } catch (err) {
      if (requestId !== latestRequestId) return
      const normalized = err instanceof Error ? err : new Error(String(err))
      error.value = normalized
      options.onLoadError?.(normalized)
    } finally {
      if (requestId === latestRequestId) {
        loading.value = false
      }
    }
  }

  const search = async (params?: Partial<TQuery>): Promise<void> => {
    if (params) {
      searchParams.value = {
        ...searchParams.value,
        ...params,
      }
    }
    currentPage.value = 1
    await fetchData()
  }

  const reload = async (): Promise<void> => {
    currentPage.value = 1
    await fetchData()
  }

  const refresh = async (): Promise<void> => {
    await fetchData()
  }

  const reset = async (): Promise<void> => {
    searchParams.value = deepClone((options.defaultParams ?? {}) as TQuery)
    sortState.value = {}
    currentPage.value = 1
    await fetchData()
  }

  const handlePageChange = async (page: number): Promise<void> => {
    currentPage.value = page
    await fetchData()
  }

  const handleSizeChange = async (size: number): Promise<void> => {
    pageSize.value = size
    currentPage.value = 1
    await fetchData()
  }

  const handleSortChange = async (sort: TableSortState): Promise<void> => {
    sortState.value = sort
    currentPage.value = 1
    await fetchData()
  }

  watch(
    () => toValue(options.staticData),
    () => {
      if (!options.request) {
        syncStaticData()
      }
    },
    { immediate: !options.request },
  )

  if (options.request && options.immediate !== false) {
    void fetchData()
  }

  return {
    data,
    loading,
    error,
    total,
    currentPage,
    pageSize,
    pageSizes,
    searchParams,
    sortState,
    fetchData,
    search,
    reload,
    refresh,
    reset,
    handlePageChange,
    handleSizeChange,
    handleSortChange,
  }
}
