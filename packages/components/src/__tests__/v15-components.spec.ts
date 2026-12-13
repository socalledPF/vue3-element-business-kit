import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ElementPlus from 'element-plus'
import { computeStructuredDiff, ProDiff } from '../diff'
import { ProTable } from '../table'
import { ProTimeline } from '../timeline'
import { ProUpload } from '../upload'
import { compressUploadImage, runChunkedUpload } from '../upload/upload-pipeline'

afterEach(() => {
  window.localStorage.clear()
  window.history.replaceState(null, '', '/')
})

describe('v1.5.0 components & enhancements', () => {
  it('ProTimeline supports status filtering, maxVisible expansion, detail toggle, reverse, and keyboard activation', async () => {
    const clicked: string[] = []
    const wrapper = mount(ProTimeline, {
      global: { plugins: [ElementPlus] },
      props: {
        showFilter: true,
        maxVisible: 2,
        card: true,
        clickable: true,
        statusLabels: {
          approved: '已通过',
          rejected: '已驳回',
          processing: '审批中',
        },
        items: [
          {
            id: 1,
            title: '提交采购申请',
            operator: '林致远',
            role: '研发负责人',
            timestamp: '2026-12-10 09:30:00',
            status: 'approved',
            description: '年度云资源扩容预算',
            meta: [{ label: '单号', value: 'PO-2026-001' }],
            attachments: [
              { name: '报价单.pdf', url: 'https://cdn.example.com/quote.pdf' },
              { name: 'bad.js', url: 'javascript:alert(1)' },
            ],
            detail: { amount: 128000, dept: 'RD' },
          },
          {
            id: 2,
            title: '财务初审驳回',
            operator: '陈知行',
            role: '财务BP',
            timestamp: '2026-12-10 11:00:00',
            status: 'rejected',
            description: '请补充供应商比价说明',
          },
          {
            id: 3,
            title: 'CFO 终审处理中',
            operator: '苏清澜',
            role: 'CFO',
            timestamp: '2026-12-10 14:15:00',
            status: 'processing',
          },
        ],
        onItemClick: (item: { title: string }) => clicked.push(item.title),
      },
    })

    // maxVisible=2 renders 2 items + expand button
    expect(wrapper.findAll('.vebk-pro-timeline__item')).toHaveLength(2)
    expect(wrapper.text()).toContain('展开其余 1 条记录')

    // XSS URL is sanitized
    const links = wrapper.findAll('.vebk-pro-timeline__attachment')
    expect(links[0].attributes('href')).toBe('https://cdn.example.com/quote.pdf')
    expect(links[1].attributes('href')).toBeUndefined()

    // Expand detail panel
    await wrapper.find('.vebk-pro-timeline__detail-toggle button').trigger('click')
    expect(wrapper.find('.vebk-pro-timeline__detail-box').text()).toContain('128000')

    // Keyboard activation emits item-click
    const firstBody = wrapper.find('.vebk-pro-timeline__body')
    await firstBody.trigger('keydown.enter')
    expect(clicked).toEqual(['提交采购申请'])

    // Expand all items
    await wrapper.find('.vebk-pro-timeline__footer button').trigger('click')
    expect(wrapper.findAll('.vebk-pro-timeline__item')).toHaveLength(3)

    // Filter by rejected status
    const filterButtons = wrapper.findAll('.vebk-pro-timeline__filter-pill')
    const rejectedBtn = filterButtons.find((btn) => btn.text().includes('已驳回'))!
    await rejectedBtn.trigger('click')
    expect(rejectedBtn.attributes('aria-pressed')).toBe('true')
    expect(wrapper.findAll('.vebk-pro-timeline__item')).toHaveLength(1)
    expect(wrapper.text()).toContain('财务初审驳回')

    // Reverse mode flips ordering when filter returns to all
    await filterButtons[0].trigger('click')
    await wrapper.setProps({ reverse: true })
    expect(wrapper.findAll('.vebk-pro-timeline__title')[0].text()).toBe('CFO 终审处理中')
  })

  it('ProDiff & computeStructuredDiff handle schema formatting, recursive deep diff, split/inline modes, and onlyChanged', async () => {
    // 1. Recursive deep diff with ignoreKeys & circular safety
    const cyclicA: Record<string, any> = { name: 'Alpha', limits: { qps: 100, burst: 20 }, updatedAt: 't1' }
    cyclicA.self = cyclicA
    const cyclicB: Record<string, any> = { name: 'Alpha', limits: { qps: 250, burst: 20 }, extra: true, updatedAt: 't2' }
    cyclicB.self = cyclicB

    const deepRes = computeStructuredDiff(cyclicA, cyclicB, { ignoreKeys: ['updatedAt', 'self'] })
    expect(deepRes.stats).toEqual({ total: 4, added: 1, removed: 0, changed: 1, unchanged: 2 })
    expect(deepRes.entries.find((e) => e.path === 'limits.qps')?.status).toBe('changed')
    expect(deepRes.entries.find((e) => e.path === 'extra')?.status).toBe('added')

    // 2. Schema-driven ProDiff component with money, dict, desensitize, mode switch & onlyChanged
    const wrapper = mount(ProDiff, {
      global: { plugins: [ElementPlus] },
      props: {
        title: '合同变更对比',
        before: {
          customer: '星辰云',
          amount: 100000,
          status: 'draft',
          phone: '13812345678',
          remark: '首期签约',
        },
        after: {
          customer: '星辰云',
          amount: 128000,
          status: 'approved',
          phone: '13812349999',
          owner: '林致远',
        },
        fields: [
          { prop: 'customer', label: '客户名称' },
          { prop: 'amount', label: '合同金额', valueType: 'money' },
          {
            prop: 'status',
            label: '审批状态',
            valueType: 'dict',
            dictOptions: [
              { label: '草稿', value: 'draft' },
              { label: '已生效', value: 'approved' },
            ],
          },
          { prop: 'phone', label: '联系电话', desensitize: 'phone' },
          { prop: 'remark', label: '旧备注' },
          { prop: 'owner', label: '负责人' },
        ],
      },
    })

    expect(wrapper.text()).toContain('+1 新增')
    expect(wrapper.text()).toContain('~3 修改')
    expect(wrapper.text()).toContain('-1 删除')
    expect(wrapper.text()).toContain('138****5678')
    expect(wrapper.text()).toContain('¥128,000.00')
    expect(wrapper.findAll('.vebk-pro-diff__row')).toHaveLength(6)

    // Filter to only changed rows (6 -> 5)
    await wrapper.setProps({ onlyChanged: true })
    expect(wrapper.findAll('.vebk-pro-diff__row')).toHaveLength(5)

    // Switch to inline mode
    const inlineBtn = wrapper
      .findAll('.vebk-pro-diff__toolbar-right button')
      .find((b) => b.text().includes('行内对比'))!
    await inlineBtn.trigger('click')
    expect(inlineBtn.attributes('aria-pressed')).toBe('true')
    expect(wrapper.findAll('.vebk-pro-diff__inline-pair').length).toBeGreaterThan(0)

    // P1-01: copyDiffJson must preserve PII desensitization instead of copying plaintext phone
    let copiedText = ''
    const writeTextMock = vi.fn(async (text: string) => {
      copiedText = text
    })
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    })
    const copied = await (wrapper.vm as any).copyDiffJson()
    expect(copied).toBe(true)
    expect(copiedText).toContain('138****5678')
    expect(copiedText).toContain('138****9999')
    expect(copiedText).not.toContain('13812345678')
    expect(copiedText).not.toContain('13812349999')
    const parsedCopied = JSON.parse(copiedText) as Array<Record<string, unknown>>
    const amountRow = parsedCopied.find((item) => item.path === 'amount')
    expect(amountRow).toMatchObject({ before: 100000, after: 128000 })
    wrapper.unmount()

    // P1-02: DAG shared object references (sibling & cross-snapshot) and unignored cycles
    const sharedAddr = { city: 'Shanghai', zip: '200000' }
    const dagRes = computeStructuredDiff(
      { shipping: sharedAddr, billing: sharedAddr },
      { shipping: sharedAddr, billing: { city: 'Beijing', zip: '100000' } },
    )
    expect(dagRes.entries.find((e) => e.path === 'shipping.city')?.status).toBe('unchanged')
    expect(dagRes.entries.find((e) => e.path === 'billing.city')?.status).toBe('changed')
    expect(dagRes.entries.find((e) => e.path === 'billing.zip')?.status).toBe('changed')

    const sharedItem = { id: 1 }
    const arrDagRes = computeStructuredDiff(
      { items: [sharedItem, sharedItem] },
      { items: [{ id: 1 }, { id: 1 }] },
    )
    expect(arrDagRes.entries.find((e) => e.path === 'items')?.status).toBe('unchanged')

    const rawCycA: Record<string, any> = { name: 'A' }
    rawCycA.self = rawCycA
    const rawCycB: Record<string, any> = { name: 'B' }
    rawCycB.self = rawCycB
    const unignoredCycleRes = computeStructuredDiff(rawCycA, rawCycB)
    expect(unignoredCycleRes.entries.find((e) => e.path === 'name')?.status).toBe('changed')
  })

  it('ProTable persists dragged column widths to localStorage and syncs query state with URL via syncUrl', async () => {
    window.history.replaceState(
      null,
      '',
      '/orders?tab=active&t_name=Alice&t_page=2&t_pageSize=20&t_sortField=salary&t_sortOrder=desc#detail',
    )

    const requestSpy = vi.fn(async (params: Record<string, any>) => ({
      list: [{ id: 1, name: params.name ?? 'Default', salary: 18000 }],
      total: 42,
    }))
    const resizeEvents: Array<[string, number, number]> = []

    const wrapper = mount(ProTable, {
      global: { plugins: [ElementPlus] },
      props: {
        rowKey: 'id',
        persistenceKey: 'v15-resize-table',
        columnResizable: true,
        syncUrl: { prefix: 't_' },
        columns: [
          { prop: 'name', label: '姓名', width: 140, search: true },
          { prop: 'salary', label: '薪资', width: 120, valueType: 'money', sortable: 'custom' },
        ],
        request: requestSpy,
        onColumnResize: (key: string, nextW: number, oldW: number) => resizeEvents.push([key, nextW, oldW]),
      },
    })

    await nextTick()
    await new Promise((r) => setTimeout(r, 30))

    // Restored URL state triggers a SINGLE initial fetch with restored filters + pagination + sort
    expect(requestSpy).toHaveBeenCalledTimes(1)
    expect(requestSpy.mock.calls[0][0]).toMatchObject({
      name: 'Alice',
      page: 2,
      pageSize: 20,
      sortField: 'salary',
      sortOrder: 'desc',
    })

    // Triggering search updates URL query while preserving unrelated `tab=active` and `#detail` hash
    await (wrapper.vm as any).search({ name: 'Bob' })
    await nextTick()
    expect(window.location.search).toContain('tab=active')
    expect(window.location.search).toContain('t_name=Bob')
    expect(window.location.search).not.toContain('t_page=2')
    expect(window.location.hash).toBe('#detail')

    // Simulate ElTable header-dragend event -> persists width to localStorage
    const elTable = wrapper.findComponent({ name: 'ElTable' })
    elTable.vm.$emit('header-dragend', 268.4, 140, { columnKey: 'name', property: 'name' }, new Event('mouseup'))
    await nextTick()

    expect(resizeEvents).toEqual([['name', 268, 140]])
    const savedCols = JSON.parse(window.localStorage.getItem('vebk:pro-table:cols:v15-resize-table') || '[]')
    expect(savedCols.find((c: any) => c.key === 'name')?.width).toBe(268)

    // Remounting a fresh ProTable restores the persisted column width automatically
    wrapper.unmount()
    const wrapper2 = mount(ProTable, {
      global: { plugins: [ElementPlus] },
      props: {
        rowKey: 'id',
        persistenceKey: 'v15-resize-table',
        columnResizable: true,
        columns: [
          { prop: 'name', label: '姓名', width: 140 },
          { prop: 'salary', label: '薪资', width: 120 },
        ],
        data: [{ id: 1, name: 'Bob', salary: 18000 }],
      },
    })
    await nextTick()
    const cols = wrapper2.findAllComponents({ name: 'ElTableColumn' })
    const nameCol = cols.find((c) => c.props('prop') === 'name')
    expect(nameCol?.props('width')).toBe(268)
    wrapper2.unmount()

    // P1-05: syncUrl on static-data ProTable slices initial page from URL & respects defaultPageSize=20
    window.history.replaceState(null, '', '/static-orders?s_page=2&s_pageSize=10')
    const staticRows = Array.from({ length: 25 }, (_, i) => ({
      id: i + 1,
      name: `ROW-${i + 1}`,
    }))
    const staticWrapper = mount(ProTable, {
      global: { plugins: [ElementPlus] },
      props: {
        rowKey: 'id',
        search: false,
        syncUrl: { prefix: 's_' },
        columns: [{ prop: 'name', label: '名称' }],
        data: staticRows,
      },
    })
    await nextTick()
    await nextTick()
    const slicedRows = (staticWrapper.vm as any).data as Array<{ id: number; name: string }>
    expect(slicedRows).toHaveLength(10)
    expect(slicedRows[0].name).toBe('ROW-11')
    expect(slicedRows[9].name).toBe('ROW-20')
    expect(staticWrapper.text()).toContain('ROW-11')
    expect(staticWrapper.text()).not.toContain('ROW-21')

    // Switching back to default pageSize=20 omits redundant s_pageSize=20 query param
    const pagination = staticWrapper.findComponent({ name: 'ElPagination' })
    pagination.vm.$emit('size-change', 20)
    await nextTick()
    expect(window.location.search).not.toContain('s_pageSize=20')
    staticWrapper.unmount()
  })

  it('ProUpload supports chunked resumable/instant upload protocol and client-side image compression hook', async () => {
    // 1. Chunked upload with resume skipping chunk 0 & retrying transient failure on chunk 1
    const bigFile = new File(['0123456789'], 'archive.bin', { type: 'application/octet-stream' })
    const uploadedIndices: number[] = []
    let failedOnce = false
    const progressLog: number[] = []

    const mergedRes = await runChunkedUpload(
      bigFile,
      {
        chunkSize: 4,
        concurrency: 2,
        retries: 1,
        getFileId: () => 'sha256-archive',
        checkUploaded: async () => ({ uploadedChunks: [0] }),
        uploadChunk: async ({ index, chunk }) => {
          if (index === 1 && !failedOnce) {
            failedOnce = true
            throw new Error('transient network blip')
          }
          uploadedIndices.push(index)
          return { index, size: chunk.size }
        },
        mergeChunks: async ({ fileId, totalChunks }) => ({
          url: `https://cdn.example.com/${fileId}?chunks=${totalChunks}`,
        }),
      },
      {
        onChunkProgress: (p) => progressLog.push(p.percent),
      },
    )

    expect(uploadedIndices.sort()).toEqual([1, 2])
    expect(mergedRes).toEqual({ url: 'https://cdn.example.com/sha256-archive?chunks=3' })
    expect(progressLog[progressLog.length - 1]).toBe(100)

    // 2. Instant upload (秒传) skips uploadChunk completely
    const uploadChunkSpy = vi.fn()
    const instantRes = await runChunkedUpload(bigFile, {
      chunkSize: 4,
      checkUploaded: async () => ({ uploaded: true, url: 'https://cdn.example.com/instant.bin' }),
      uploadChunk: uploadChunkSpy,
      mergeChunks: vi.fn(),
    })
    expect(uploadChunkSpy).not.toHaveBeenCalled()
    expect(instantRes).toEqual({ url: 'https://cdn.example.com/instant.bin', name: 'archive.bin' })

    // 3. Client-side image compression hook compresses oversized photo to pass maxSize check
    const rawPhoto = new File([new Uint8Array(200 * 1024)], 'photo.jpg', { type: 'image/jpeg' })
    const compressedFile = await compressUploadImage(rawPhoto, {
      minSize: 1024,
      compress: async (f) => new File([new Uint8Array(12 * 1024)], f.name, { type: 'image/webp' }),
    })
    expect(compressedFile.size).toBe(12 * 1024)
    expect(compressedFile.type).toBe('image/webp')

    // Non-image file is returned untouched
    const pdfFile = new File([new Uint8Array(200 * 1024)], 'doc.pdf', { type: 'application/pdf' })
    expect(await compressUploadImage(pdfFile, true)).toBe(pdfFile)

    // Component integration: ProUpload accepts chunked + compressImage props cleanly
    const wrapper = mount(ProUpload, {
      global: { plugins: [ElementPlus] },
      props: {
        maxSize: 1,
        accept: 'image/*',
        compressImage: {
          minSize: 1024,
          compress: async (f) => new File([new Uint8Array(4096)], f.name, { type: 'image/jpeg' }),
        },
        chunked: {
          chunkSize: 2048,
          threshold: 2048,
          uploadChunk: async ({ index }) => ({ index }),
          mergeChunks: async () => ({ url: 'https://cdn.example.com/compressed-photo.jpg' }),
        },
      },
    })
    expect(wrapper.find('.vebk-pro-upload').exists()).toBe(true)
    wrapper.unmount()
  })
})
