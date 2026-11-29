import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import {
  applyTheme,
  clearDictCache,
  mixHexColor,
  setDefaultGlobalConfig,
  useDict,
  useFormDraft,
  useModal,
  usePermission,
  useRequest,
  useTable,
  useTheme,
  VEBK_THEME_PRESETS,
} from '../index'

describe('@vebk/hooks', () => {
  afterEach(() => {
    clearDictCache()
    setDefaultGlobalConfig(undefined)
  })

  it('useRequest guards against race conditions and supports retry', async () => {
    let resolveFirst!: (val: string) => void
    let resolveSecond!: (val: string) => void
    let callIdx = 0

    const service = vi.fn(() => {
      callIdx += 1
      if (callIdx === 1) {
        return new Promise<string>((r) => {
          resolveFirst = r
        })
      }
      return new Promise<string>((r) => {
        resolveSecond = r
      })
    })

    const scope = effectScope()
    const state = scope.run(() => useRequest(service, { immediate: false }))!

    const p1 = state.runAsync()
    const p2 = state.runAsync()

    resolveSecond('fresh')
    await p2
    resolveFirst('stale')
    await p1

    expect(state.data.value).toBe('fresh')
    scope.stop()

    // Retry test
    let attempts = 0
    const flaky = vi.fn(async () => {
      attempts += 1
      if (attempts < 2) throw new Error('temporary')
      return 'recovered'
    })
    const scope2 = effectScope()
    const retryState = scope2.run(() =>
      useRequest(flaky, { retryCount: 2, retryIntervalMs: 5 }),
    )!
    const res = await retryState.runAsync()
    expect(res).toBe('recovered')
    expect(flaky).toHaveBeenCalledTimes(2)
    scope2.stop()
  })

  it('useDict caches results and deduplicates concurrent in-flight requests', async () => {
    const fetcher = vi.fn(async (type: string) => {
      await new Promise((r) => setTimeout(r, 15))
      return [
        { label: `${type}-Active`, value: '1', tagType: 'success' as const },
        { label: `${type}-Disabled`, value: '0', tagType: 'danger' as const },
      ]
    })

    setDefaultGlobalConfig({ dict: { request: fetcher } })

    const scope = effectScope()
    const d1 = scope.run(() => useDict('user_status'))!
    const d2 = scope.run(() => useDict('user_status'))!

    await new Promise((r) => setTimeout(r, 30))
    await nextTick()

    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(d1.getLabel('1')).toBe('user_status-Active')
    expect(d2.getTagType('0')).toBe('danger')

    // Subsequent call hits cache without triggering fetcher
    const d3 = scope.run(() => useDict('user_status'))!
    await nextTick()
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(d3.options.value).toHaveLength(2)
    scope.stop()
  })

  it('useTable manages remote pagination, search, reset, and custom field mapping', async () => {
    const request = vi.fn(async (params: Record<string, any>) => ({
      records: [{ id: 1, name: `page-${params.current}-${params.keyword ?? ''}` }],
      count: 42,
    }))

    const scope = effectScope()
    const table = scope.run(() =>
      useTable<Record<string, any>, { tenant: string; keyword?: string }>({
        request,
        defaultParams: { tenant: 'acme' },
        tableConfig: {
          pageField: 'current',
          pageSizeField: 'size',
          listField: 'records',
          totalField: 'count',
          defaultPageSize: 10,
        },
      }),
    )!

    await vi.waitFor(() => expect(table.loading.value).toBe(false))
    expect(request).toHaveBeenCalledWith({ tenant: 'acme', current: 1, size: 10 })
    expect(table.total.value).toBe(42)

    await table.handlePageChange(2)
    expect(request).toHaveBeenLastCalledWith({ tenant: 'acme', current: 2, size: 10 })

    await table.search({ keyword: 'bob' })
    expect(table.currentPage.value).toBe(1)
    expect(request).toHaveBeenLastCalledWith({
      tenant: 'acme',
      keyword: 'bob',
      current: 1,
      size: 10,
    })

    await table.reset()
    expect(request).toHaveBeenLastCalledWith({ tenant: 'acme', current: 1, size: 10 })
    scope.stop()
  })

  it('useTable slices staticData locally when pagination is enabled', async () => {
    const source = ref([
      { id: 1 },
      { id: 2 },
      { id: 3 },
      { id: 4 },
      { id: 5 },
    ])
    const scope = effectScope()
    const table = scope.run(() =>
      useTable({
        staticData: source,
        pagination: { pageSize: 2 },
      }),
    )!

    expect(table.data.value).toEqual([{ id: 1 }, { id: 2 }])
    expect(table.total.value).toBe(5)

    await table.handlePageChange(3)
    expect(table.data.value).toEqual([{ id: 5 }])
    scope.stop()
  })

  it('usePermission respects global checker and some/every modes', () => {
    const granted = new Set(['user:read', 'user:edit'])
    setDefaultGlobalConfig({
      permission: {
        hasPermission: (code, mode = 'some') => {
          const list = Array.isArray(code) ? code : [code]
          return mode === 'every' ? list.every((c) => granted.has(c)) : list.some((c) => granted.has(c))
        },
      },
    })

    const { hasPermission, hasAnyPermission, hasAllPermissions } = usePermission()
    expect(hasPermission('user:edit')).toBe(true)
    expect(hasPermission('user:delete')).toBe(false)
    expect(hasAnyPermission(['user:delete', 'user:read'])).toBe(true)
    expect(hasAllPermissions(['user:read', 'user:delete'])).toBe(false)
    expect(hasAllPermissions(['user:read', 'user:edit'])).toBe(true)
  })

  it('useModal tracks open/close and confirm loading lock', async () => {
    const modal = useModal<{ id: number }>()
    modal.open({ id: 7 })
    expect(modal.visible.value).toBe(true)
    expect(modal.payload.value).toEqual({ id: 7 })

    await modal.runConfirm(async () => {
      expect(modal.confirmLoading.value).toBe(true)
      modal.close() // ignored while loading
      expect(modal.visible.value).toBe(true)
      await new Promise((r) => setTimeout(r, 10))
      return 'ok'
    })

    expect(modal.confirmLoading.value).toBe(false)
    expect(modal.visible.value).toBe(false)
  })

  it('useFormDraft persists, detects, restores, and clears drafts', async () => {
    window.localStorage.clear()
    const model1 = ref({ title: 'Initial', note: '' })
    const scope1 = effectScope()
    const draft1 = scope1.run(() =>
      useFormDraft('unit-draft-key', model1, { debounceMs: 0 }),
    )!

    expect(draft1.hasDraft.value).toBe(false)
    model1.value.title = 'Draft Title'
    draft1.saveDraft()
    scope1.stop()

    const model2 = ref({ title: '', note: '' })
    const scope2 = effectScope()
    const draft2 = scope2.run(() =>
      useFormDraft('unit-draft-key', model2, { debounceMs: 0 }),
    )!

    expect(draft2.hasDraft.value).toBe(true)
    draft2.restoreDraft()
    expect(model2.value.title).toBe('Draft Title')
    expect(draft2.hasDraft.value).toBe(false)

    draft2.clearDraft()
    expect(window.localStorage.getItem('vebk:form-draft:unit-draft-key')).toBeNull()
    scope2.stop()
  })

  it('useTheme, applyTheme, and mixHexColor manage presets, density, dark mode, and persistence', async () => {
    window.localStorage.clear()
    document.documentElement.classList.remove('dark')
    document.documentElement.removeAttribute('style')

    expect(mixHexColor('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(mixHexColor('#fff', '#000', 0)).toBe('#ffffff')

    applyTheme({ preset: 'crimson', density: 'compact', radius: 4, dark: true })
    expect(document.documentElement.style.getPropertyValue('--el-color-primary')).toBe(
      VEBK_THEME_PRESETS.crimson.primaryColor,
    )
    expect(document.documentElement.style.getPropertyValue('--vebk-spacing-md')).toBe('8px')
    expect(document.documentElement.style.getPropertyValue('--vebk-radius-base')).toBe('4px')
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    const scope1 = effectScope()
    const t1 = scope1.run(() =>
      useTheme({ initialPreset: 'enterprise-indigo', persistenceKey: 'unit-theme' }),
    )!

    expect(t1.preset.value).toBe('enterprise-indigo')
    expect(t1.primaryColor.value).toBe('#3b5bdb')
    expect(t1.componentSize.value).toBe('default')

    t1.setPreset('emerald')
    t1.setDensity('compact')
    t1.setDark(true)
    await nextTick()

    expect(t1.primaryColor.value).toBe('#0f9d58')
    expect(t1.componentSize.value).toBe('small')
    expect(document.documentElement.style.getPropertyValue('--el-color-primary')).toBe('#0f9d58')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    scope1.stop()

    // Second scope restores persisted state from localStorage
    const scope2 = effectScope()
    const t2 = scope2.run(() => useTheme({ persistenceKey: 'unit-theme' }))!
    expect(t2.preset.value).toBe('emerald')
    expect(t2.density.value).toBe('compact')
    expect(t2.dark.value).toBe(true)

    t2.setPrimaryColor('#123456')
    t2.setDensity('comfortable')
    await nextTick()
    expect(t2.componentSize.value).toBe('large')
    expect(document.documentElement.style.getPropertyValue('--el-color-primary')).toBe('#123456')

    t2.resetTheme()
    await nextTick()
    expect(t2.preset.value).toBe('default')
    expect(t2.dark.value).toBe(false)
    scope2.stop()
    document.documentElement.classList.remove('dark')
  })

  it('useRequest isolates onSuccess errors from retries and settles cancelled debounced calls', async () => {
    const postApi = vi.fn(async () => 'created')
    const onSuccess = vi.fn(() => {
      throw new Error('ui callback error')
    })

    const scope = effectScope()
    const req = scope.run(() =>
      useRequest(postApi, { retryCount: 2, retryIntervalMs: 5, onSuccess }),
    )!

    await expect(req.runAsync()).rejects.toThrow('ui callback error')
    expect(postApi).toHaveBeenCalledTimes(1)
    expect(req.loading.value).toBe(false)
    scope.stop()

    // Debounced runAsync settles cleanly (rejects with cancellation error) when superseded or cancelled
    const searchApi = vi.fn(async (q: string) => `res:${q}`)
    const scope2 = effectScope()
    const debounced = scope2.run(() => useRequest(searchApi, { debounceMs: 40 }))!

    const supersededPromise = debounced.runAsync('first').catch((e: Error) => e)
    const cancelledPromise = debounced.runAsync('second').catch((e: Error) => e)
    debounced.cancel()

    const err1 = await supersededPromise
    const err2 = await cancelledPromise
    expect(err1).toBeInstanceOf(Error)
    expect((err1 as Error).message).toContain('cancelled')
    expect(err2).toBeInstanceOf(Error)
    expect((err2 as Error).message).toContain('cancelled')
    expect(searchApi).not.toHaveBeenCalled()
    scope2.stop()
  })

  it('useDict respects cacheTtl=0 and empty staticOptions, while useTable replaces search params & clamps shrink', async () => {
    const fetcher = vi.fn(async () => [{ label: 'Remote', value: 'r' }])
    setDefaultGlobalConfig({ dict: { request: fetcher, cacheTtl: 0 } })

    const scope = effectScope()
    const d1 = scope.run(() => useDict('status_no_cache', { staticOptions: [] }))!
    await vi.waitFor(() => expect(d1.options.value).toHaveLength(1))
    const d2 = scope.run(() => useDict('status_no_cache'))!
    await vi.waitFor(() => expect(d2.options.value).toHaveLength(1))
    expect(fetcher).toHaveBeenCalledTimes(2)
    scope.stop()

    // useTable search({}) clears prior search terms instead of merging stale values
    const tableReq = vi.fn(async (_params: Record<string, any>) => ({ list: [], total: 0 }))
    const scope2 = effectScope()
    const tbl = scope2.run(() =>
      useTable<Record<string, any>, { tenant: string; keyword?: string }>({
        request: tableReq,
        defaultParams: { tenant: 't1' },
      }),
    )!
    await vi.waitFor(() => expect(tbl.loading.value).toBe(false))
    await tbl.search({ keyword: 'foo' })
    expect(tableReq).toHaveBeenLastCalledWith(expect.objectContaining({ tenant: 't1', keyword: 'foo' }))
    await tbl.search({})
    expect(tableReq.mock.calls.at(-1)?.[0]).not.toHaveProperty('keyword')
    scope2.stop()

    // Static pagination clamps currentPage when data shrinks
    const rows = ref([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }])
    const scope3 = effectScope()
    const staticTbl = scope3.run(() => useTable({ staticData: rows, pagination: { pageSize: 2 } }))!
    await staticTbl.handlePageChange(2)
    expect(staticTbl.currentPage.value).toBe(2)
    rows.value = [{ id: 1 }]
    await nextTick()
    expect(staticTbl.currentPage.value).toBe(1)
    expect(staticTbl.data.value).toEqual([{ id: 1 }])
    scope3.stop()
  })

  it('useFormDraft cancels pending save timer when storageKey changes', async () => {
    vi.useFakeTimers()
    const key = ref('record-a')
    const model = ref({ title: 'A-1' })
    const scope = effectScope()
    scope.run(() => useFormDraft(key, model, { debounceMs: 200 }))

    model.value.title = 'A-edited'
    await nextTick()
    // Switch storageKey before debounce fires
    key.value = 'record-b'
    await nextTick()
    await vi.advanceTimersByTimeAsync(250)

    expect(window.localStorage.getItem('vebk:form-draft:record-b')).toBeNull()
    scope.stop()
    vi.useRealTimers()
  })
})
