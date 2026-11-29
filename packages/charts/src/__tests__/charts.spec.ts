import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import VebkCharts, { ProChart, ProStatCard, setEChartsProvider } from '../index'
import type { EChartsLikeInstance, EChartsLikeModule } from '../index'

function createMockECharts() {
  let clickHandler: ((params: any) => void) | null = null
  let disposed = false

  const instance: EChartsLikeInstance = {
    setOption: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn(() => {
      disposed = true
    }),
    isDisposed: vi.fn(() => disposed),
    on: vi.fn((eventName: string, handler: (params: any) => void) => {
      if (eventName === 'click') clickHandler = handler
    }),
    getDataURL: vi.fn(() => 'data:image/png;base64,MOCK_CHART_DATA'),
  }

  const mod: EChartsLikeModule = {
    init: vi.fn(() => {
      disposed = false
      return instance
    }),
  }

  return {
    mod,
    instance,
    triggerClick: (payload: any) => clickHandler?.(payload),
  }
}

describe('@vebk/charts', () => {
  afterEach(() => {
    setEChartsProvider(null)
    document.documentElement.classList.remove('dark')
  })

  it('ProStatCard formats values, trends, reverseTrendColor, sparklines, loading, and click', async () => {
    const moneyCard = mount(ProStatCard, {
      props: {
        title: '月度营收',
        value: 128500,
        valueType: 'money',
        precision: 2,
        trend: 12.4,
        trendLabel: '环比上月',
        description: '目标达成',
        sparkline: [10, 25, 18, 40],
        sparklineType: 'area',
        clickable: true,
      },
    })

    expect(moneyCard.text()).toContain('月度营收')
    expect(moneyCard.text()).toContain('¥128,500.00')
    expect(moneyCard.text()).toContain('+12.4%')
    expect(moneyCard.text()).toContain('环比上月')
    expect(moneyCard.find('.vebk-pro-stat-card__trend').classes()).toContain('is-positive')
    expect(moneyCard.findAll('.vebk-pro-stat-card__sparkline path')).toHaveLength(2)

    await moneyCard.trigger('click')
    expect(moneyCard.emitted('click')).toHaveLength(1)
    expect(moneyCard.attributes('role')).toBe('button')
    expect(moneyCard.attributes('tabindex')).toBe('0')
    await moneyCard.trigger('keydown.enter')
    await moneyCard.trigger('keydown.space')
    expect(moneyCard.emitted('click')).toHaveLength(3)

    // Reverse trend color + bar sparkline + percent formatting
    const errorCard = mount(ProStatCard, {
      props: {
        title: '故障率',
        value: 0.015,
        valueType: 'percent',
        precision: 1,
        trend: -2.1,
        reverseTrendColor: true,
        sparkline: [5, 4, 3, 2, 1.5],
        sparklineType: 'bar',
      },
    })
    expect(errorCard.text()).toContain('1.5%')
    expect(errorCard.text()).toContain('-2.1%')
    expect(errorCard.find('.vebk-pro-stat-card__trend').classes()).toContain('is-positive')
    expect(errorCard.findAll('.vebk-pro-stat-card__sparkline rect')).toHaveLength(5)

    // Raw, empty, flat trend, line sparkline, and loading skeleton
    const rawCard = mount(ProStatCard, {
      props: {
        title: '健康等级',
        value: 'A+',
        valueType: 'raw',
        trend: 0,
        sparkline: [1, 2, 3],
        sparklineType: 'line',
      },
    })
    expect(rawCard.text()).toContain('A+')
    expect(rawCard.find('.vebk-pro-stat-card__trend').classes()).toContain('is-flat')
    expect(rawCard.findAll('.vebk-pro-stat-card__sparkline path')).toHaveLength(1)

    await rawCard.setProps({ value: null, loading: true })
    expect(rawCard.find('.el-skeleton').exists()).toBe(true)
  })

  it('ProChart initializes via provider/prop, updates options, exports image, syncs dark mode, and disposes', async () => {
    const { mod, instance, triggerClick } = createMockECharts()

    const wrapper = mount(ProChart, {
      props: {
        echarts: mod,
        option: { series: [{ type: 'bar', data: [1, 2, 3] }] },
        height: 260,
      },
    })

    await vi.waitFor(() => expect(mod.init).toHaveBeenCalledTimes(1))
    expect(wrapper.find('.vebk-pro-chart__canvas').attributes('role')).toBe('img')
    expect(instance.setOption).toHaveBeenCalledWith(
      { series: [{ type: 'bar', data: [1, 2, 3] }] },
      true,
    )
    expect(wrapper.emitted('ready')).toHaveLength(1)

    triggerClick({ name: 'Mon', value: 120 })
    expect(wrapper.emitted('chart-click')?.[0]).toEqual([{ name: 'Mon', value: 120 }])

    const vm = wrapper.vm as any
    expect(vm.getInstance()).toBe(instance)
    vm.resize()
    expect(instance.resize).toHaveBeenCalledTimes(1)

    vm.setOption({ title: { text: 'Updated' } }, false)
    expect(instance.setOption).toHaveBeenLastCalledWith({ title: { text: 'Updated' } }, false)

    const exported = vm.exportImage('report.png')
    expect(exported).toBe('data:image/png;base64,MOCK_CHART_DATA')

    // Update option prop
    await wrapper.setProps({
      option: { series: [{ type: 'line', data: [4, 5, 6] }] },
    })
    await nextTick()
    expect(instance.setOption).toHaveBeenLastCalledWith(
      { series: [{ type: 'line', data: [4, 5, 6] }] },
      true,
    )

    // Switch to dark mode -> MutationObserver triggers dark re-init with transparent background
    document.documentElement.classList.add('dark')
    await vi.waitFor(() => expect(mod.init).toHaveBeenCalledTimes(2))
    expect((mod.init as any).mock.calls[1][1]).toBe('dark')
    expect(instance.setOption).toHaveBeenLastCalledWith(
      expect.objectContaining({ backgroundColor: 'transparent' }),
      true,
    )

    // Empty state disposes instance and shows ElEmpty
    await wrapper.setProps({ empty: true, emptyText: '暂无趋势数据' })
    await nextTick()
    expect(wrapper.text()).toContain('暂无趋势数据')
    expect(instance.dispose).toHaveBeenCalled()

    wrapper.unmount()
  })

  it('VebkCharts plugin registers global provider and components', async () => {
    const { mod } = createMockECharts()
    const wrapper = mount(
      {
        template: '<ProChart :option="{ xAxis: {} }" />',
      },
      {
        global: {
          plugins: [[VebkCharts, { echarts: mod }]],
        },
      },
    )

    await vi.waitFor(() => expect(mod.init).toHaveBeenCalledTimes(1))
    expect(wrapper.find('.vebk-pro-chart__canvas').attributes('role')).toBe('img')
    wrapper.unmount()
  })

  it('ProChart handles explicit dark export, array title aria-label, and ProStatCard default precision & edge sparklines', async () => {
    const { mod, instance } = createMockECharts()
    const chart = mount(ProChart, {
      props: {
        echarts: mod,
        theme: 'dark',
        autoDarkTheme: false,
        option: { title: [{ text: '多标题图表' }], series: [{ type: 'line', data: [1, 2] }] },
      },
    })

    await vi.waitFor(() => expect(mod.init).toHaveBeenCalledTimes(1))
    expect(chart.find('.vebk-pro-chart__canvas').attributes('aria-label')).toBe('多标题图表')

    // Explicit theme="dark" exports dark background even when html.dark is absent
    ;(chart.vm as any).exportImage('dark.png')
    expect(instance.getDataURL).toHaveBeenCalledWith(
      expect.objectContaining({ backgroundColor: '#141414' }),
    )

    // Imperative setOption is preserved across theme rebuilds
    ;(chart.vm as any).setOption({ series: [{ type: 'bar', data: [9, 8] }] }, false)
    await chart.setProps({ theme: undefined })
    await vi.waitFor(() => expect(mod.init).toHaveBeenCalledTimes(2))
    expect(instance.setOption).toHaveBeenLastCalledWith(
      { series: [{ type: 'bar', data: [9, 8] }] },
      false,
    )

    // ProStatCard default precision is 2 for money/percent, 0 for number; handles NaN, negative, and >24 bars
    const defaultMoney = mount(ProStatCard, {
      props: {
        title: '默认两位小数',
        value: 1234.5,
        valueType: 'money',
        sparkline: [-10, Number.NaN, 5, 15, ...Array.from({ length: 28 }, (_, i) => i - 5)],
        sparklineType: 'bar',
      },
    })
    expect(defaultMoney.text()).toContain('¥1,234.50')
    const rects = defaultMoney.findAll('.vebk-pro-stat-card__sparkline rect')
    expect(rects).toHaveLength(31) // NaN filtered out
    const lastRect = rects[rects.length - 1]
    const rightEdge = Number(lastRect.attributes('x')) + Number(lastRect.attributes('width'))
    expect(rightEdge).toBeLessThanOrEqual(120.05)

    // Single-point bar sparkline renders cleanly
    const singleBar = mount(ProStatCard, {
      props: { title: '单点柱状', value: 42, sparkline: [10], sparklineType: 'bar' },
    })
    expect(singleBar.findAll('.vebk-pro-stat-card__sparkline rect')).toHaveLength(1)
  })
})
