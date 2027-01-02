import type { TableDataInfo } from '@/types/api'

export interface ProTableRequestResult<T> {
  data: T[]
  list: T[]
  total: number
}

export interface RuoYiTableParamsOptions {
  defaultSort?: {
    column: string
    order: 'asc' | 'desc'
  }
  extra?: Record<string, unknown>
}

/**
 * Converts `ProTable` request params (`page`/`pageNum`, `pageSize`, `sortField`, `sortOrder`)
 * into RuoYi query params (`pageNum`, `pageSize`, `orderByColumn`, `isAsc`).
 */
export function toRuoYiTableParams(
  rawParams: Record<string, unknown>,
  options: RuoYiTableParamsOptions = {},
): Record<string, unknown> {
  const result: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(rawParams)) {
    if (key === 'page' || key === 'pageNum' || key === 'pageSize' || key === 'sortField' || key === 'sortOrder') {
      continue
    }
    if (value === undefined || value === null || value === '') continue
    result[key] = value
  }

  const pageNum = rawParams.pageNum ?? rawParams.page
  if (pageNum !== undefined && pageNum !== null && pageNum !== '') {
    result.pageNum = Number(pageNum)
  }

  if (rawParams.pageSize !== undefined && rawParams.pageSize !== null && rawParams.pageSize !== '') {
    result.pageSize = Number(rawParams.pageSize)
  }

  const sortField = typeof rawParams.sortField === 'string' ? rawParams.sortField.trim() : ''
  const sortOrder = typeof rawParams.sortOrder === 'string' ? rawParams.sortOrder.trim() : ''
  if (sortField && sortOrder) {
    result.orderByColumn = sortField
    result.isAsc = sortOrder === 'ascending' || sortOrder === 'asc' ? 'asc' : 'desc'
  } else if (options.defaultSort) {
    result.orderByColumn = options.defaultSort.column
    result.isAsc = options.defaultSort.order
  }

  if (options.extra) {
    Object.assign(result, options.extra)
  }

  return result
}

/**
 * Maps RuoYi `TableDataInfo<T>` (`{ rows, total }`) to `{ data, list, total }` consumed by `ProTable`.
 */
export function toProTableResult<T>(res: TableDataInfo<T>): ProTableRequestResult<T> {
  const rows = Array.isArray(res?.rows) ? res.rows : []
  const total = typeof res?.total === 'number' && Number.isFinite(res.total) ? res.total : rows.length
  return {
    data: rows,
    list: rows,
    total,
  }
}

/**
 * Wraps a RuoYi paginated API fetcher into a `ProTable`-compatible `request` callback.
 */
export function createRuoYiTableRequest<
  T,
  TQuery extends Record<string, unknown> = Record<string, unknown>,
>(
  fetcher: (params: TQuery) => Promise<TableDataInfo<T>>,
  mapParams?: (raw: Record<string, unknown>) => Record<string, unknown>,
  options: RuoYiTableParamsOptions = {},
): (rawParams: Record<string, unknown>) => Promise<ProTableRequestResult<T>> {
  return async (rawParams: Record<string, unknown>) => {
    const base = toRuoYiTableParams(rawParams, options)
    const mapped = mapParams ? mapParams(base) : base
    const response = await fetcher(mapped as TQuery)
    return toProTableResult(response)
  }
}
