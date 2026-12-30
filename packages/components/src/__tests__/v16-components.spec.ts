import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { ProConfigProvider } from '../config-provider'
import {
  countQueryRules,
  createQueryGroup,
  createQueryRule,
  evaluateQueryGroup,
  flattenQueryGroupToParams,
  normalizeQueryGroup,
  ProQueryBuilder,
} from '../query-builder'
import type { ProQueryField, ProQueryGroup } from '../query-builder'
import { ProTable } from '../table'
import type { ProTableColumn } from '../table'

afterEach(() => {
  window.localStorage.clear()
})

describe('v1.6.0 ProTable grouped headers, drag-reorder persistence & ProQueryBuilder', () => {
  it('ProTable supports multi-level grouped headers, nested search/summary, drag-to-reorder, and unified persistenceKey reset', async () => {
    const persistenceKey = 'v16-grouped-table'
    const columns: ProTableColumn[] = [
      {
        key: 'basic-group',
        label: '基础信息',
        children: [
          { prop: 'name', label: '客户名称', search: true, width: 160 },
          { prop: 'region', label: '所属大区', width: 120 },
        ],
      },
      {
        key: 'finance-group',
        label: '财务指标',
        children: [
          { prop: 'amount', label: '合同金额', valueType: 'money', summary: 'sum', width: 140 },
          { prop: 'margin', label: '毛利率', valueType: 'percent', summary: 'avg', width: 120 },
        ],
      },
      { prop: 'owner', label: '负责人', width: 110 },
    ]
    const data = [
      { id: 1, name: '星辰云', region: '华东', amount: 1200, margin: 0.4, owner: '陈知行' },
      { id: 2, name: '极光数科', region: '华南', amount: 800, margin: 0.6, owner: '林婉清' },
    ]

    const wrapper = mount(ProTable, {
      props: {
        columns,
        data,
        rowKey: 'id',
        persistenceKey,
        columnResizable: true,
        columnDraggable: true,
        showSummary: true,
        pagination: false,
      },
    })
    await nextTick()

    // Grouped headers and nested search schema render properly
    await vi.waitFor(() => expect(wrapper.text()).toContain('基础信息'))
    expect(wrapper.text()).toContain('财务指标')
    expect(wrapper.text()).toContain('客户名称')
    expect(wrapper.text()).toContain('星辰云')
    expect(wrapper.find('.vebk-pro-search').text()).toContain('客户名称')

    // Drag header reorder emits column-reorder and persists order into localStorage
    const vm = wrapper.vm as unknown as {
      reorderColumns: (from: string, to: string) => boolean
      resetColumnSettings: () => void
    }
    expect(vm.reorderColumns('owner', 'basic-group')).toBe(true)
    await nextTick()
    const reorderEvents = wrapper.emitted('column-reorder')
    expect(reorderEvents?.[0]?.[0]).toEqual(['owner', 'basic-group', 'finance-group'])

    // Trigger DOM dragstart/dragover/drop on draggable headers too
    const ownerHeader = wrapper.find('[data-draggable-col="owner"]')
    const financeHeader = wrapper.find('[data-draggable-col="finance-group"]')
    expect(ownerHeader.exists()).toBe(true)
    expect(financeHeader.exists()).toBe(true)
    await ownerHeader.trigger('dragstart')
    await financeHeader.trigger('dragover')
    await financeHeader.trigger('drop')
    await ownerHeader.trigger('dragend')
    await nextTick()

    // Persisted nested leaf width resize + order survive remount
    const elTable = wrapper.findComponent({ name: 'ElTable' })
    elTable.vm.$emit('header-dragend', 220, 160, { columnKey: 'basic-group.name', property: 'name' })
    elTable.vm.$emit('header-dragend', 180, 110, { columnKey: 'owner', property: 'owner' })
    await nextTick()

    const saved = JSON.parse(
      window.localStorage.getItem(`vebk:pro-table:cols:${persistenceKey}`) || '[]',
    )
    expect(saved.map((item: any) => item.key)).toEqual(['basic-group', 'finance-group', 'owner'])
    const basicSaved = saved.find((item: any) => item.key === 'basic-group')
    expect(basicSaved?.childWidths?.['basic-group.name']).toBe(220)
    const ownerSaved = saved.find((item: any) => item.key === 'owner')
    expect(ownerSaved?.width).toBe(180)

    // Remount restores persisted order & widths
    wrapper.unmount()
    const wrapper2 = mount(ProTable, {
      props: {
        columns,
        data,
        rowKey: 'id',
        persistenceKey,
        columnResizable: true,
        columnDraggable: true,
        pagination: false,
      },
    })
    await nextTick()
    await vi.waitFor(() => expect(wrapper2.text()).toContain('基础信息'))
    const headersAfterReload = wrapper2
      .findAll('[data-draggable-col]')
      .map((node) => node.attributes('data-draggable-col'))
    expect(headersAfterReload).toEqual(['basic-group', 'finance-group', 'owner'])

    // Reset clears localStorage and restores defaults
    ;(wrapper2.vm as any).resetColumnSettings()
    expect(window.localStorage.getItem(`vebk:pro-table:cols:${persistenceKey}`)).toBeNull()
    wrapper2.unmount()
  })

  it('ProQueryBuilder pure engine evaluates nested AND/OR/NOT rules, enforces maxDepth, strips prototype keys, and flattens to ProTable params', () => {
    const ast: ProQueryGroup = createQueryGroup('and', [
      createQueryRule(undefined, 'r1', { field: 'status', operator: 'eq', value: 'active' }),
      createQueryRule(undefined, 'r2', { field: 'amount', operator: 'between', value: [500, 1500] }),
      createQueryGroup(
        'or',
        [
          createQueryRule(undefined, 'r3', { field: 'name', operator: 'contains', value: '星辰' }),
          createQueryRule(undefined, 'r4', { field: 'region', operator: 'in', value: ['华南', '西南'] }),
        ],
        'g-sub',
      ),
      createQueryGroup(
        'and',
        [createQueryRule(undefined, 'r5', { field: 'tags', operator: 'isEmpty' })],
        'g-not',
        true,
      ),
    ])

    expect(countQueryRules(ast)).toBe(5)

    expect(
      evaluateQueryGroup(ast, {
        status: 'active',
        amount: 1000,
        name: '星辰云科技',
        region: '华东',
        tags: ['vip'],
      }),
    ).toBe(true)

    expect(
      evaluateQueryGroup(ast, {
        status: 'active',
        amount: 1000,
        name: '其他公司',
        region: '华东',
        tags: ['vip'],
      }),
    ).toBe(false)

    // Extra operators check
    expect(
      evaluateQueryGroup(
        createQueryGroup('and', [
          { id: 'op1', field: 'code', operator: 'startsWith', value: 'ORD' },
          { id: 'op2', field: 'code', operator: 'endsWith', value: '99' },
          { id: 'op3', field: 'score', operator: 'gte', value: 80 },
          { id: 'op4', field: 'score', operator: 'lt', value: 100 },
          { id: 'op5', field: 'note', operator: 'notContains', value: 'spam' },
          { id: 'op6', field: 'tier', operator: 'notIn', value: ['C', 'D'] },
          { id: 'op7', field: 'owner', operator: 'isNotEmpty' },
          { id: 'op8', field: 'flag', operator: 'ne', value: 'blocked' },
        ]),
        { code: 'ORD-2026-99', score: 92, note: 'vip order', tier: 'A', owner: 'Alice', flag: 'ok' },
      ),
    ).toBe(true)

    // Flatten to params hoists simple top-level AND eq rules alongside structured queryAst
    const params = flattenQueryGroupToParams(ast)
    expect(params.status).toBe('active')
    expect(params.queryAst).toBeDefined()
    expect(params.queryAst.rules).toHaveLength(4)

    // Prototype safety & maxDepth clamping
    const polluted = JSON.parse(
      '{"combinator":"and","rules":[{"field":"__proto__","operator":"eq","value":"bad"},{"field":"name","operator":"eq","value":"ok"},{"combinator":"or","rules":[{"combinator":"and","rules":[{"field":"deep","operator":"eq","value":1}]}]}]}',
    )
    const normalized = normalizeQueryGroup(polluted, 2)
    expect(normalized.rules).toHaveLength(2)
    expect((normalized.rules[0] as any).field).toBe('name')
    // Depth 3 nested group was pruned by maxDepth = 2
    expect((normalized.rules[1] as ProQueryGroup).rules).toHaveLength(0)
  })

  it('ProQueryBuilder component supports nested rule editing, dict options, maxDepth guard, apply/reset, and readonly mode', async () => {
    const dictRequest = vi.fn().mockResolvedValue([
      { label: '启用', value: 'active' },
      { label: '停用', value: 'disabled' },
    ])
    const fields: ProQueryField[] = [
      { prop: 'name', label: '客户名称', type: 'text' },
      { prop: 'status', label: '状态', type: 'dict', dictType: 'qb_status' },
      { prop: 'amount', label: '金额', type: 'number' },
      { prop: 'createdAt', label: '创建日期', type: 'date' },
      { prop: 'vip', label: 'VIP 客户', type: 'boolean' },
    ]

    const host = mount(ProConfigProvider, {
      props: { dict: { request: dictRequest } },
      slots: {
        default: () =>
          h(ProQueryBuilder, {
            fields,
            maxDepth: 2,
            showFooter: true,
          }),
      },
    })
    await nextTick()
    const qb = host.findComponent(ProQueryBuilder)
    expect(dictRequest).toHaveBeenCalledWith('qb_status')

    // Initially empty -> add rule & add sub-group
    expect(qb.text()).toContain('暂无筛选条件')
    await qb.find('[data-qb-action="add-rule"]').trigger('click')
    expect(qb.findAll('[data-query-rule-id]')).toHaveLength(1)

    await qb.find('[data-qb-action="add-group"]').trigger('click')
    const nestedGroups = qb.findAll('[data-query-depth="2"]')
    expect(nestedGroups).toHaveLength(1)
    // At maxDepth = 2, nested group must NOT expose add-group button
    expect(nestedGroups[0].find('[data-qb-action="add-group"]').exists()).toBe(false)

    // Switch combinator & NOT toggle
    await qb.find('[data-qb-combinator="or"]').trigger('click')
    await qb.find('[data-qb-action="toggle-not"]').trigger('click')

    const vm = qb.vm as unknown as {
      getQuery: () => ProQueryGroup
      countRules: () => number
      toQueryParams: () => Record<string, any>
      reset: () => void
    }
    expect(vm.getQuery().combinator).toBe('or')
    expect(vm.getQuery().not).toBe(true)
    expect(vm.countRules()).toBe(2)

    // Apply emits AST + params
    await qb.find('[data-qb-action="apply"]').trigger('click')
    expect(qb.emitted('apply')).toHaveLength(1)
    expect(qb.emitted('apply')![0][1]).toHaveProperty('queryAst')

    // Reset clears all rules
    await qb.find('[data-qb-action="reset"]').trigger('click')
    expect(vm.countRules()).toBe(0)
    expect(qb.emitted('reset')).toHaveLength(1)
    host.unmount()

    // Readonly hides action buttons
    const readonlyQb = mount(ProQueryBuilder, {
      props: { fields, readonly: true },
    })
    expect(readonlyQb.find('[data-qb-action="add-rule"]').exists()).toBe(false)
    readonlyQb.unmount()
  })
})
