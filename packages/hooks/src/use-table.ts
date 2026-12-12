import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, getCurrentInstance, onMounted, onScopeDispose, ref, shallowRef, toValue, watch } from 'vue'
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
  request?: MaybeRefOrGetter<((params: Recordable) => Promise<any>) | undefined>
  staticData?: MaybeRefOrGetter<TRow[] | undefined>
  defaultParams?: MaybeRefOrGetter<TQuery | undefined>
  immediate?: boolean
  pagination?: MaybeRefOrGetter<boolean | TablePaginationOption | undefined>
  tableConfig?: MaybeRefOrGetter<VebkTableConfig | undefined>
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

function resolveRequestFn(
  reqOpt?: MaybeRefOrGetter<((params: Recordable) => Promise<any>) | undefined>,
): ((params: Recordable) => Promise<any>) | undefined {
  if (!reqOpt) return undefined
  if (typeof reqOpt === 'function') {
    // Disambiguate getter () => fn vs request (params) => Promise
    if (reqOpt.length === 0) {
      const maybeFn = (reqOpt as () => ((params: Recordable) => Promise<any>) | undefined)()
      if (typeof maybeFn === 'function' || maybeFn === undefined) {
        return maybeFn
      }
    }
    return reqOpt as (params: Recordable) => Promise<any>
  }
  return toValue(reqOpt)
}

export function useTable<TRow = Recordable, TQuery extends Recordable = Recordable>(
  options: UseTableOptions<TRow, TQuery> = {},
): UseTableReturn<TRow, TQuery> {
  const globalConfig = useGlobalConfig()

  const mergedTableConfig = computed(() => ({
    ...globalConfig.value.table,
    ...(toValue(options.tableConfig) ?? {}),
  }))

  const resolvedPagination = computed(() => toValue(options.pagination))
  const paginationEnabled = computed(() => resolvedPagination.value !== false)
  const initialPagination =
    typeof resolvedPagination.value === 'object' && resolvedPagination.value
      ? resolvedPagination.value
      : {}

  const resolveDefaultParams = (): TQuery =>
    deepClone((toValue(options.defaultParams) ?? {}) as TQuery)

  const data = shallowRef<TRow[]>([])
  const loading = ref(false)
  const error = shallowRef<Error | null>(null)
  const total = ref(0)
  const currentPage = ref(initialPagination.currentPage ?? 1)
  const pageSize = ref(
    initialPagination.pageSize ?? mergedTableConfig.value.defaultPageSize ?? 20,
  )
  const pageSizes = computed(() => {
    const pag = resolvedPagination.value
    const customSizes = typeof pag === 'object' && pag ? pag.pageSizes : undefined
    return customSizes ?? mergedTableConfig.value.pageSizes ?? [10, 20, 50, 100]
  })
  const searchParams = ref<TQuery>(resolveDefaultParams()) as Ref<TQuery>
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
      getByPath<unknown>(res, totalField) ??
      getByPath<unknown>(res, 'data.total') ??
      normalizedList.length

    const parsedTotal =
      rawTotal === null ||
      rawTotal === undefined ||
      rawTotal === '' ||
      typeof rawTotal === 'boolean' ||
      typeof rawTotal === 'object'
        ? Number.NaN
        : Number(rawTotal)

    return {
      list: normalizedList,
      total: Number.isFinite(parsedTotal) && parsedTotal >= 0 ? parsedTotal : normalizedList.length,
    }
  }

  const syncStaticData = () => {
    const source = toValue(options.staticData)
    if (!source) {
      data.value = []
      total.value = 0
      currentPage.value = 1
      return
    }
    total.value = source.length
    if (paginationEnabled.value) {
      const safeSize = Math.max(1, pageSize.value || 20)
      const maxPage = Math.max(1, Math.ceil(source.length / safeSize))
      if (currentPage.value > maxPage) {
        currentPage.value = maxPage
      }
      const start = (currentPage.value - 1) * safeSize
      data.value = source.slice(start, start + safeSize)
    } else {
      data.value = [...source]
    }
  }

  const fetchData = async (): Promise<void> => {
    const reqFn = resolveRequestFn(options.request)
    if (!reqFn) {
      syncStaticData()
      return
    }

    const requestId = ++latestRequestId
    loading.value = true
    error.value = null

    let parsedResult: { list: TRow[]; total: number } | null = null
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

      const response = await reqFn(queryPayload)
      if (requestId !== latestRequestId) return

      parsedResult = extractListAndTotal(response)
      data.value = parsedResult.list
      total.value = parsedResult.total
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

    if (parsedResult && requestId === latestRequestId) {
      options.onLoadSuccess?.(parsedResult.list, parsedResult.total)
    }
  }

  const search = async (params?: Partial<TQuery>): Promise<void> => {
    if (params) {
      searchParams.value = {
        ...resolveDefaultParams(),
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
    searchParams.value = resolveDefaultParams()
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
      if (!resolveRequestFn(options.request)) {
        syncStaticData()
      }
    },
    { immediate: !resolveRequestFn(options.request) },
  )

  onScopeDispose(() => {
    latestRequestId += 1
  })

  if (resolveRequestFn(options.request) && options.immediate !== false && typeof window !== 'undefined') {
    if (getCurrentInstance()) {
      onMounted(() => {
        void fetchData()
      })
    } else {
      void fetchData()
    }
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
