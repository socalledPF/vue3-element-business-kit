import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { compileScript, compileTemplate, parse as parseSfc } from 'vue/compiler-sfc'
import {
  ScreenRenderer,
  registerScreenWidget,
  unregisterScreenWidget,
} from '@vebk/screen'
import VebkScreenDesigner, {
  DESIGNER_PRESET_TEMPLATES,
  ScreenDesigner,
  clampNumber,
  computeAlignedRect,
  computeBatchAlignedRects,
  computeContrastRatio,
  computeResizedRect,
  computeSnapAlignment,
  convertCanvasToGridSpans,
  convertGridToCanvasRects,
  createDefaultNodeProps,
  createDefaultScreenSchema,
  exportScreenThemeCss,
  exportScreenThemeJson,
  generateScreenSfc,
  parseCssColorToRgb,
  parseScreenSchema,
  rectsIntersect,
  serializeScreenSchema,
  snapToGrid,
  toHexColorInput,
  useScreenDesigner,
  validateScreenSchema,
} from '../index'
import type { ScreenSchema } from '../index'

describe('@vebk/screen-designer geometry & alignment helpers', () => {
  it('snaps coordinates to grid and magnetic sibling alignment guides', () => {
    expect(clampNumber(Number.NaN, 10, 20)).toBe(10)
    expect(clampNumber(50, 10, 20)).toBe(20)
    expect(clampNumber(5, 20, 10)).toBe(20)
    expect(snapToGrid(25, 16)).toBe(32)
    expect(snapToGrid(25, 1)).toBe(25)
    expect(snapToGrid(Number.NaN, 16)).toBe(0)

    const sibling = { x: 400, y: 200, w: 300, h: 180 }
    // Moving left edge close to sibling left edge (403 -> snaps to 400) & top edge close to 204 -> snaps to 200
    const aligned = computeSnapAlignment(
      { x: 403, y: 204, w: 280, h: 160 },
      [sibling],
      { canvasWidth: 1920, canvasHeight: 1080, snapStep: 16, snapEnabled: true, threshold: 8 },
    )
    expect(aligned.x).toBe(400)
    expect(aligned.y).toBe(200)
    expect(aligned.guides).toEqual([
      { axis: 'x', position: 400 },
      { axis: 'y', position: 200 },
    ])

    // Fallback to grid snap when far from siblings
    const gridOnly = computeSnapAlignment(
      { x: 103, y: 419, w: 280, h: 160 },
      [sibling],
      { canvasWidth: 1920, canvasHeight: 1080, snapStep: 16, snapEnabled: true, threshold: 6 },
    )
    expect(gridOnly.x).toBe(96)
    expect(gridOnly.y).toBe(416)
    expect(gridOnly.guides).toHaveLength(0)

    // Disabled snap rounds raw coordinates
    const free = computeSnapAlignment(
      { x: 103.4, y: 119.6, w: 280, h: 160 },
      [sibling],
      { canvasWidth: 1920, canvasHeight: 1080, snapEnabled: false },
    )
    expect(free).toEqual({ x: 103, y: 120, guides: [] })
  })

  it('computes resized rects for all edges/corners, aligns nodes, and converts grid <-> canvas', () => {
    const start = { x: 200, y: 160, w: 400, h: 240, zIndex: 2 }
    const se = computeResizedRect(start, 'se', 50, 40, { canvasWidth: 1920, canvasHeight: 1080 })
    expect(se.w).toBe(448)
    expect(se.h).toBe(288)

    const nw = computeResizedRect(start, 'nw', -32, -32, { canvasWidth: 1920, canvasHeight: 1080 })
    expect(nw.x).toBe(176)
    expect(nw.y).toBe(128)
    expect(nw.w).toBe(424)
    expect(nw.h).toBe(272)

    expect(computeAlignedRect(start, 'left', 1920, 1080).x).toBe(0)
    expect(computeAlignedRect(start, 'center-x', 1920, 1080).x).toBe(760)
    expect(computeAlignedRect(start, 'right', 1920, 1080).x).toBe(1520)
    expect(computeAlignedRect(start, 'top', 1920, 1080).y).toBe(0)
    expect(computeAlignedRect(start, 'center-y', 1920, 1080).y).toBe(420)
    expect(computeAlignedRect(start, 'bottom', 1920, 1080).y).toBe(840)

    const gridOnlyNodes = [
      { id: 'n1', type: 'metric-card', grid: { colSpan: 12, rowSpan: 1 } },
      { id: 'n2', type: 'metric-card', grid: { colSpan: 12, rowSpan: 1 } },
      { id: 'n3', type: 'rank-bar', grid: { colSpan: 16, rowSpan: 2 } },
    ]
    const withRects = convertGridToCanvasRects(gridOnlyNodes, 1920, 1080, 24, 16)
    expect(withRects.every((n) => n.rect && n.rect.w > 0 && n.rect.h > 0)).toBe(true)
    expect(withRects[2].rect!.y).toBeGreaterThan(withRects[0].rect!.y)

    const canvasOnlyNodes = [{ id: 'c1', type: 'metric-card', rect: { x: 0, y: 0, w: 640, h: 340 } }]
    const withSpans = convertCanvasToGridSpans(canvasOnlyNodes, 1920, 24)
    expect(withSpans[0].grid).toEqual({ colSpan: 8, rowSpan: 2 })
  })
})

describe('@vebk/screen-designer Schema JSON protocol validation', () => {
  it('validates schema fields, rejects malformed input, and warns on unregistered widget types', () => {
    expect(parseScreenSchema('').valid).toBe(false)
    expect(parseScreenSchema('{bad json').valid).toBe(false)
    expect(validateScreenSchema('not-an-object').valid).toBe(false)

    const badFields = validateScreenSchema({
      id: '',
      title: '',
      theme: 'unknown',
      scaleMode: 'bad',
      headerVariant: 'bad',
      layoutMode: 'bad',
      designWidth: -1,
      designHeight: 0,
      gridColumns: 99,
      gridGap: -5,
      nodes: [
        'invalid-node',
        { id: 'dup', type: 'metric-card', grid: { colSpan: 0 }, rect: { x: 0, y: 0, w: 0, h: -1 }, props: [] },
        { id: 'dup', type: '' },
      ],
    })
    expect(badFields.valid).toBe(false)
    expect(badFields.errors.length).toBeGreaterThanOrEqual(10)

    const unknownTypeResult = validateScreenSchema({
      id: 'warn-screen',
      title: '含未知组件的大屏',
      nodes: [{ id: 'x1', type: 'non-existent-widget', grid: { colSpan: 8 } }],
    })
    expect(unknownTypeResult.valid).toBe(true)
    expect(unknownTypeResult.warnings.length).toBe(1)

    // All built-in widget types produce pure JSON-serializable default props
    for (const type of [
      'metric-card',
      'number-flip',
      'chart-card',
      'scroll-board',
      'rank-bar',
      'map-stage',
      'video-wall',
      'decoration',
      'other',
    ]) {
      expect(() => JSON.stringify(createDefaultNodeProps(type))).not.toThrow()
    }

    // Validates extended headerVariant, panelVariant (screen & node), and animated boolean
    const invalidChrome = validateScreenSchema({
      id: 'bad-chrome',
      title: '无效边框',
      panelVariant: 'unknown-frame',
      animated: 'yes',
      nodes: [{ id: 'n1', type: 'rank-bar', panelVariant: 'bad-node-frame' }],
    })
    expect(invalidChrome.valid).toBe(false)
    expect(invalidChrome.errors.length).toBeGreaterThanOrEqual(3)

    const richSchema = createDefaultScreenSchema({
      headerVariant: 'cyber-wing',
      panelVariant: 'title-notch',
      animated: true,
      nodes: [
        {
          id: 'd1',
          type: 'decoration',
          title: '分节标题',
          panel: true,
          panelVariant: 'chamfer-hud',
          grid: { colSpan: 12, rowSpan: 1 },
          props: { type: 'section-title', variant: 'chevron', title: '核心监测' },
        },
      ],
    })
    const richParsed = parseScreenSchema(serializeScreenSchema(richSchema))
    expect(richParsed.valid).toBe(true)
    expect(richParsed.schema?.headerVariant).toBe('cyber-wing')
    expect(richParsed.schema?.panelVariant).toBe('title-notch')
    expect(richParsed.schema?.animated).toBe(true)
    expect(richParsed.schema?.nodes[0].panelVariant).toBe('chamfer-hud')
  })

  it('round-trips serialized ScreenSchema JSON cleanly through parseScreenSchema', () => {
    const schema = createDefaultScreenSchema({ theme: 'ops-graphite', layoutMode: 'canvas' })
    const json = serializeScreenSchema(schema, true)
    const parsed = parseScreenSchema(json)
    expect(parsed.valid).toBe(true)
    expect(parsed.schema?.id).toBe(schema.id)
    expect(parsed.schema?.theme).toBe('ops-graphite')
    expect(parsed.schema?.nodes.length).toBe(schema.nodes.length)
  })

  it('strips prototype-polluting keys during parseScreenSchema and emits warnings (P0-02)', () => {
    const maliciousJson =
      '{"id":"sec-screen","title":"安全校验大屏","initialFilters":{"region":"east","__proto__":{"polluted":true}},"nodes":[{"id":"n1","type":"metric-card","grid":{"colSpan":8},"props":{"title":"安全卡片","__proto__":{"isAdmin":true},"constructor":{"prototype":{"hacked":1}},"nested":{"prototype":{"bad":true},"ok":42}}}]}'

    const res = parseScreenSchema(maliciousJson)
    expect(res.valid).toBe(true)
    expect(res.warnings.length).toBeGreaterThan(0)
    expect(res.warnings[0]).toContain('__proto__')

    const cleanFilters = res.schema!.initialFilters!
    const cleanProps = res.schema!.nodes[0].props!
    expect(Object.getPrototypeOf(cleanFilters)).toBe(Object.prototype)
    expect(Object.getPrototypeOf(cleanProps)).toBe(Object.prototype)
    expect(Object.prototype.hasOwnProperty.call(cleanFilters, '__proto__')).toBe(false)
    expect(Object.prototype.hasOwnProperty.call(cleanProps, '__proto__')).toBe(false)
    expect(Object.prototype.hasOwnProperty.call(cleanProps, 'constructor')).toBe(false)
    expect(Object.prototype.hasOwnProperty.call(cleanProps.nested, 'prototype')).toBe(false)
    expect('polluted' in cleanFilters).toBe(false)
    expect('isAdmin' in cleanProps).toBe(false)
    expect(cleanFilters.region).toBe('east')
    expect(cleanProps.title).toBe('安全卡片')
    expect(cleanProps.nested.ok).toBe(42)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })
})

describe('@vebk/screen-designer composable & studio component', () => {
  it('supports undo/redo, layers, templates, alignment, and node CRUD in useScreenDesigner', () => {
    const onChange = vi.fn()
    const d = useScreenDesigner({ onChange })
    expect(d.canUndo.value).toBe(false)
    expect(d.templates.value.length).toBe(DESIGNER_PRESET_TEMPLATES.length)

    const added = d.addWidget('number-flip', { title: '实时交易额' })
    expect(added).not.toBeNull()
    expect(d.canUndo.value).toBe(true)
    expect(d.selectedNodeId.value).toBe(added!.id)

    const copy = d.duplicateNode(added!.id)
    expect(copy).not.toBeNull()
    expect(d.schema.value.nodes.some((n) => n.id === copy!.id)).toBe(true)

    expect(d.reorderLayer(copy!.id, 'bottom')).toBe(true)
    expect(d.schema.value.nodes[0].id).toBe(copy!.id)
    expect(d.reorderLayer(copy!.id, 'top')).toBe(true)
    expect(d.schema.value.nodes[d.schema.value.nodes.length - 1].id).toBe(copy!.id)

    d.updateScreenMeta({ layoutMode: 'canvas', theme: 'executive-light' })
    expect(d.schema.value.layoutMode).toBe('canvas')
    expect(d.alignNode(copy!.id, 'center-x')).toBe(true)
    expect(d.updateNodeGrid(copy!.id, { colSpan: 12, rowSpan: 2 })).toBe(true)
    expect(d.updateNodeProps(copy!.id, { value: 77777 })).toBe(true)
    expect(d.selectedNode.value?.props?.value).toBe(77777)

    expect(d.undo()).toBe(true)
    expect(d.canRedo.value).toBe(true)
    expect(d.redo()).toBe(true)

    expect(d.applyTemplate('ioc-canvas')).toBe(true)
    expect(d.schema.value.id).toBe('vebk-ioc-canvas')
    expect(d.applyTemplate('missing')).toBe(false)

    expect(d.removeNode(d.schema.value.nodes[0].id)).toBe(true)
    d.setZoom(0.8)
    expect(d.zoom.value).toBe(0.8)
    d.togglePreview(true)
    expect(d.previewMode.value).toBe(true)

    d.paletteQuery.value = 'video'
    expect(d.filteredWidgets.value.some((w) => w.type === 'video-wall')).toBe(true)
    expect(onChange).toHaveBeenCalled()
  })

  it('EXIT CRITERION: reflects host registerScreenWidget() in palette reactively and round-trips exported JSON to ScreenRenderer with zero edits', async () => {
    const CustomBeacon = defineComponent({
      name: 'CustomQuantumBeacon',
      props: {
        title: { type: String, default: '量子节点' },
        beaconCode: { type: String, default: 'QB-01' },
      },
      setup(props) {
        return () =>
          h('div', { class: 'custom-quantum-beacon', 'data-beacon-code': props.beaconCode }, [
            h('strong', props.title),
            h('span', ` [${props.beaconCode}]`),
          ])
      },
    })

    const customType = 'custom-quantum-beacon'
    try {
      const designerWrapper = mount(ScreenDesigner, {
        props: {
          height: 680,
          modelValue: createDefaultScreenSchema({
            id: 'roundtrip-screen',
            title: '端到端协议验证大屏',
          }),
        },
      })

      // 1. Before registration, custom widget is absent from palette
      expect(designerWrapper.find(`[data-palette-widget="${customType}"]`).exists()).toBe(false)

      // 2. Host dynamically registers custom widget -> appears in palette immediately without remount
      registerScreenWidget(customType, CustomBeacon, {
        label: '自定义量子信标',
        category: 'custom',
        defaultSize: { colSpan: 8, rowSpan: 2 },
        defaultProps: { beaconCode: 'QB-99' },
      })
      await nextTick()

      const paletteBtn = designerWrapper.find(`[data-palette-widget="${customType}"]`)
      expect(paletteBtn.exists()).toBe(true)
      expect(paletteBtn.text()).toContain('自定义量子信标')

      // 3. Click palette card to add custom widget & switch theme to executive-light
      await paletteBtn.trigger('click')
      await designerWrapper.find('[data-designer-theme="executive-light"]').trigger('click')
      await nextTick()

      expect(designerWrapper.find('[data-beacon-code="QB-99"]').exists()).toBe(true)

      // 4. Export Schema JSON from designer -> pass directly to ScreenRenderer with ZERO edits
      const vm = designerWrapper.vm as unknown as {
        exportJson: (pretty?: boolean) => string
      }
      const exportedJson = vm.exportJson(true)
      const parsedSchema = JSON.parse(exportedJson) as ScreenSchema

      expect(parsedSchema.id).toBe('roundtrip-screen')
      expect(parsedSchema.theme).toBe('executive-light')
      expect(parsedSchema.nodes.some((n) => n.type === customType)).toBe(true)

      const rendererWrapper = mount(ScreenRenderer, {
        props: {
          schema: parsedSchema,
          height: 680,
        },
      })
      await nextTick()

      expect(rendererWrapper.text()).toContain('端到端协议验证大屏')
      expect(rendererWrapper.find(`[data-widget-type="${customType}"]`).exists()).toBe(true)
      expect(rendererWrapper.find('[data-beacon-code="QB-99"]').exists()).toBe(true)
      expect(rendererWrapper.findAll('[data-widget-id]').length).toBe(parsedSchema.nodes.length)

      // 5. Switch to Canvas mode, export again, and verify zero-edit Canvas render in ScreenRenderer
      await designerWrapper.find('[data-designer-action="mode-canvas"]').trigger('click')
      await nextTick()
      const canvasJson = vm.exportJson(true)
      const parsedCanvasSchema = JSON.parse(canvasJson) as ScreenSchema
      expect(parsedCanvasSchema.layoutMode).toBe('canvas')

      const canvasRenderer = mount(ScreenRenderer, {
        props: { schema: parsedCanvasSchema, height: 680 },
      })
      await nextTick()
      expect(canvasRenderer.find('.vebk-screen-renderer__canvas').exists()).toBe(true)
      expect(canvasRenderer.find(`[data-widget-type="${customType}"]`).exists()).toBe(true)

      rendererWrapper.unmount()
      canvasRenderer.unmount()
      designerWrapper.unmount()
    } finally {
      unregisterScreenWidget(customType)
    }
  })

  it('handles live preview toggle, JSON import/export modal, props editor, layers, canvas drag/resize, and keyboard shortcuts', async () => {
    const wrapper = mount(ScreenDesigner, {
      props: { height: 700 },
    })

    // Switch to Layers tab and verify layer items
    await wrapper.find('[data-designer-tab="layers"]').trigger('click')
    const initialCount = wrapper.findAll('[data-layer-id]').length
    expect(initialCount).toBeGreaterThan(0)

    // Edit node title & Props JSON (invalid first, then valid)
    const titleInput = wrapper.find('[data-inspector-node-title]')
    await titleInput.setValue('核心营收主卡片')
    expect(wrapper.text()).toContain('核心营收主卡片')

    const propsTextarea = wrapper.find('[data-inspector-props-json]')
    await propsTextarea.setValue('{broken')
    await wrapper.find('[data-inspector-apply-props]').trigger('click')
    expect(wrapper.find('.vebk-screen-designer__error').exists()).toBe(true)

    await propsTextarea.setValue('{"title":"核心营收主卡片","value":9999,"unit":"万元"}')
    await wrapper.find('[data-inspector-apply-props]').trigger('click')
    expect(wrapper.find('.vebk-screen-designer__error').exists()).toBe(false)

    // Switch to Screen settings tab and edit screen title
    await wrapper.find('[data-inspector-tab="screen"]').trigger('click')
    await wrapper.find('[data-inspector-screen-title]').setValue('集团经营驾驶舱 V3')
    expect(wrapper.text()).toContain('集团经营驾驶舱 V3')

    // Open Schema JSON modal -> test invalid JSON import -> then valid JSON import
    await wrapper.find('[data-designer-action="open-json"]').trigger('click')
    const jsonTextarea = wrapper.find('[data-designer-json-textarea]')
    await jsonTextarea.setValue('{"id":"","nodes":[]}')
    await wrapper.find('[data-designer-action="import-json"]').trigger('click')
    expect(wrapper.find('[data-designer-json-feedback]').classes()).toContain('is-error')

    const validSchemaJson = JSON.stringify({
      id: 'imported-studio',
      title: '导入恢复大屏',
      layoutMode: 'canvas',
      theme: 'ops-graphite',
      nodes: [
        {
          id: 'imp-kpi',
          type: 'metric-card',
          title: '导入 KPI',
          rect: { x: 48, y: 48, w: 420, h: 160, zIndex: 1 },
          props: { title: '导入 KPI', value: 520, unit: '台' },
        },
      ],
    })
    await jsonTextarea.setValue(validSchemaJson)
    await wrapper.find('[data-designer-action="import-json"]').trigger('click')
    expect(wrapper.find('[data-designer-json-feedback]').classes()).toContain('is-ok')
    await wrapper.find('.vebk-screen-designer__modal-mask').trigger('click')

    // Verify canvas drag & resize pointer handlers + keyboard ArrowRight & Undo
    const canvasNode = wrapper.find('[data-designer-node-id="imp-kpi"]')
    expect(canvasNode.exists()).toBe(true)
    await canvasNode.trigger('pointerdown', { button: 0, clientX: 100, clientY: 100 })
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 140, clientY: 130 }))
    window.dispatchEvent(new PointerEvent('pointerup'))
    await nextTick()

    const seHandle = wrapper.find('[data-resize-handle="se"]')
    expect(seHandle.exists()).toBe(true)
    await seHandle.trigger('pointerdown', { button: 0, clientX: 300, clientY: 200 })
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 340, clientY: 240 }))
    window.dispatchEvent(new PointerEvent('pointerup'))
    await nextTick()

    await wrapper.trigger('keydown', { key: 'ArrowRight' })
    await wrapper.trigger('keydown', { key: 'z', ctrlKey: true })
    await wrapper.trigger('keydown', { key: 'y', ctrlKey: true })

    // Toggle Live Preview mode -> ScreenRenderer renders directly inside stage
    await wrapper.find('[data-designer-action="toggle-preview"]').trigger('click')
    expect(wrapper.find('[data-designer-preview-stage]').exists()).toBe(true)
    expect(wrapper.find('.vebk-screen-renderer').exists()).toBe(true)

    wrapper.unmount()
  })

  it('installs cleanly as a Vue plugin and renders safely under Node SSR', async () => {
    const app = createApp(defineComponent({ template: '<div />' }))
    app.use(VebkScreenDesigner)
    expect(app.component('ScreenDesigner')).toBeTruthy()

    const ssrApp = createSSRApp({
      render: () => h(ScreenDesigner, { height: '640px' }),
    })
    const html = await renderToString(ssrApp)
    expect(html).toContain('vebk-screen-designer')
    expect(html).toContain('ScreenDesigner')
  })

  it('skips self-echoed v-model serialization while still syncing subsequent external mutations (P2-02)', async () => {
    const model = ref<ScreenSchema>(
      createDefaultScreenSchema({ id: 'vmodel-sync', title: '初始大屏标题' }),
    )
    const host = mount({
      components: { ScreenDesigner },
      setup() {
        return { model }
      },
      template: `<ScreenDesigner v-model="model" :height="640" />`,
    })

    const stringifySpy = vi.spyOn(JSON, 'stringify')
    stringifySpy.mockClear()

    // Internal theme switch emits v-model back to host -> watcher skips redundant serializeScreenSchema pair
    await host.find('[data-designer-theme="ops-graphite"]').trigger('click')
    await nextTick()
    expect(model.value.theme).toBe('ops-graphite')
    const schemaEchoCalls = stringifySpy.mock.calls.filter(
      ([arg]) => Boolean(arg && typeof arg === 'object' && (arg as Record<string, unknown>).id === 'vmodel-sync'),
    )
    expect(schemaEchoCalls).toHaveLength(0)
    stringifySpy.mockRestore()

    // Subsequent external in-place mutation on the SAME emitted object still syncs cleanly
    model.value.title = '外部实时注入标题'
    await nextTick()
    expect(host.text()).toContain('外部实时注入标题')
    host.unmount()
  })

  it('syncs extended header/panel border selectors, opt-in animated toggle, decoration palette/inspector, and hud-command preset into ScreenRenderer', async () => {
    const wrapper = mount(ScreenDesigner, { props: { height: 700 } })

    // Default motion switch is OFF
    const animBtn = wrapper.find('[data-designer-action="toggle-animated"]')
    expect(animBtn.exists()).toBe(true)
    expect(animBtn.classes()).not.toContain('is-active')
    expect(wrapper.find('.vebk-screen-header.is-animated').exists()).toBe(false)

    // Built-in decoration widget is listed in palette
    const decPaletteBtn = wrapper.find('[data-palette-widget="decoration"]')
    expect(decPaletteBtn.exists()).toBe(true)
    await decPaletteBtn.trigger('click')
    await nextTick()

    // Change decoration type via quick inspector & node panelVariant
    await wrapper.find('[data-inspector-decoration-type]').setValue('kpi-pedestal')
    await wrapper.find('[data-inspector-node-panel-variant]').setValue('chamfer-hud')

    // Switch to Screen settings tab -> pick cyber-wing header + scan-beam default panel + enable animated
    await wrapper.find('[data-inspector-tab="screen"]').trigger('click')
    await wrapper.find('[data-inspector-header-variant]').setValue('cyber-wing')
    await wrapper.find('[data-inspector-panel-variant]').setValue('scan-beam')
    await wrapper.find('[data-inspector-screen-animated]').trigger('click')
    await nextTick()

    expect(animBtn.classes()).toContain('is-active')
    expect(wrapper.find('.vebk-screen-header--cyber-wing.is-animated').exists()).toBe(true)

    const vm = wrapper.vm as unknown as { exportJson: () => string }
    const exported = JSON.parse(vm.exportJson()) as ScreenSchema
    expect(exported.headerVariant).toBe('cyber-wing')
    expect(exported.panelVariant).toBe('scan-beam')
    expect(exported.animated).toBe(true)

    // Switch to built-in 'hud-command' preset template and verify zero-edit render in ScreenRenderer
    await wrapper.find('[data-designer-action="template-select"]').setValue('hud-command')
    await nextTick()
    const hudSchema = JSON.parse(vm.exportJson()) as ScreenSchema
    expect(hudSchema.id).toBe('vebk-hud-command')
    expect(hudSchema.headerVariant).toBe('cyber-wing')
    expect(hudSchema.animated).toBe(false)

    const renderer = mount(ScreenRenderer, { props: { schema: hudSchema, height: 680 } })
    expect(renderer.find('.vebk-screen-header--cyber-wing').exists()).toBe(true)
    expect(renderer.find('.vebk-screen-header.is-animated').exists()).toBe(false)
    expect(renderer.find('.vebk-screen-panel--chamfer-hud').exists()).toBe(true)
    expect(renderer.find('.vebk-screen-decoration--kpi-pedestal').exists()).toBe(true)
    renderer.unmount()
    wrapper.unmount()
  })

  it('Phase 4A: supports multi-select, marquee geometry, grouping, locking, copy/paste, batch alignment, and canvas rulers', async () => {
    expect(rectsIntersect({ x: 0, y: 0, w: 100, h: 100 }, { x: 80, y: 80, w: 50, h: 50 })).toBe(true)
    expect(rectsIntersect({ x: 0, y: 0, w: 100, h: 100 }, { x: 120, y: 0, w: 50, h: 50 })).toBe(false)

    const batchAligned = computeBatchAlignedRects(
      [
        { id: 'a', rect: { x: 100, y: 50, w: 200, h: 100 } },
        { id: 'b', rect: { x: 400, y: 200, w: 100, h: 100 } },
      ],
      'left',
      1920,
      1080,
    )
    expect(batchAligned.a.x).toBe(100)
    expect(batchAligned.b.x).toBe(100)

    const d = useScreenDesigner({
      initialSchema: createDefaultScreenSchema({ layoutMode: 'canvas' }),
    })
    const n1 = d.schema.value.nodes[0].id
    const n2 = d.schema.value.nodes[1].id

    // Multi-select + Group -> clicking one selects whole group -> Ungroup
    d.selectNode(n1)
    d.selectNode(n2, { additive: true })
    expect(d.selectedNodeIds.value).toEqual([n1, n2])
    expect(d.canGroup.value).toBe(true)

    const gid = d.groupSelectedNodes()
    expect(gid).toBeTruthy()
    d.selectNode(n1)
    expect(d.selectedNodeIds.value).toContain(n2)

    // Batch align on multi-selection
    expect(d.alignSelectedNodes('top')).toBe(true)

    // Locking protects from move & delete
    expect(d.toggleNodeLock(n1, true)).toBe(true)
    const beforeX = d.schema.value.nodes.find((n) => n.id === n1)!.rect!.x
    expect(d.updateNodeRect(n1, { x: beforeX + 100 })).toBe(false)
    expect(d.removeNode(n1)).toBe(false)

    // Copy & paste creates unlocked copies with a fresh groupId
    d.selectNodes([n1, n2])
    expect(d.copySelectedNodes()).toBe(2)
    const pasted = d.pasteNodes()
    expect(pasted).toHaveLength(2)
    expect(pasted[0].locked).toBeUndefined()
    expect(pasted[0].groupId).toBeTruthy()
    expect(pasted[0].groupId).not.toBe(gid)

    // Unlock and ungroup
    expect(d.toggleNodeLock(n1, false)).toBe(true)
    d.selectNode(n1)
    expect(d.ungroupSelectedNodes()).toBe(true)
    expect(d.schema.value.nodes.find((n) => n.id === n1)?.groupId).toBeUndefined()

    // UI verification: canvas rulers, Shift+Click batch bar, shortcuts modal, keyboard Ctrl+C/V/L
    const wrapper = mount(ScreenDesigner, {
      props: {
        height: 700,
        modelValue: createDefaultScreenSchema({ layoutMode: 'canvas' }),
      },
    })
    expect(wrapper.find('.vebk-screen-designer__ruler-x').exists()).toBe(true)
    expect(wrapper.find('.vebk-screen-designer__ruler-y').exists()).toBe(true)

    const nodes = wrapper.findAll('[data-designer-node-id]')
    await nodes[0].trigger('click')
    await nodes[1].trigger('click', { shiftKey: true })
    await nextTick()
    expect(wrapper.find('[data-inspector-batch]').exists()).toBe(true)

    // Open shortcuts sheet via '?'
    await wrapper.trigger('keydown', { key: '?' })
    expect(wrapper.text()).toContain('编排器快捷键速查')
    await wrapper.trigger('keydown', { key: 'Escape' })
    expect(wrapper.text()).not.toContain('编排器快捷键速查')

    // Copy & paste via keyboard Ctrl+C / Ctrl+V
    const beforeCount = wrapper.findAll('[data-designer-node-id]').length
    await wrapper.trigger('keydown', { key: 'c', ctrlKey: true })
    await wrapper.trigger('keydown', { key: 'v', ctrlKey: true })
    await nextTick()
    expect(wrapper.findAll('[data-designer-node-id]').length).toBe(beforeCount + 2)
    wrapper.unmount()
  })

  it('Phase 4A EXIT CRITERION: generates valid compilable Vue 3 SFC code (renderer & Pro-Code component modes) and visual linkage controls', async () => {
    const complexSchema = createDefaultScreenSchema({
      id: 'codegen-demo',
      title: '出码安全测试 </script> 大屏',
      headerVariant: 'cyber-wing',
      panelVariant: 'title-notch',
      animated: true,
      themeTokens: {
        '--vebk-screen-accent': '#ff6b00',
      },
      nodes: [
        {
          id: 'chart-1',
          type: 'chart-card',
          title: '趋势图',
          dataSourceKey: 'revenueStream',
          grid: { colSpan: 12, rowSpan: 2 },
          rect: { x: 20, y: 20, w: 600, h: 300, zIndex: 1 },
          props: { linkageDimension: 'region', option: { series: [] } },
        },
        {
          id: 'dec-1',
          type: 'decoration',
          title: '分节',
          grid: { colSpan: 12, rowSpan: 1 },
          rect: { x: 640, y: 20, w: 500, h: 120, zIndex: 2 },
          props: { type: 'kpi-pedestal', value: '99.9', unit: '%' },
        },
        {
          id: 'rank-1',
          type: 'rank-bar',
          title: '排行',
          panel: true,
          panelVariant: 'chamfer-hud',
          grid: { colSpan: 12, rowSpan: 2 },
          rect: { x: 20, y: 340, w: 600, h: 300, zIndex: 3 },
          props: { items: [{ label: '华东', value: 100 }], linkageDimension: 'region' },
        },
      ],
    })

    for (const mode of ['renderer', 'components'] as const) {
      for (const layoutMode of ['grid', 'canvas'] as const) {
        const sfc = generateScreenSfc({ ...complexSchema, layoutMode }, { mode })
        // Must safely escape script breakout
        expect(sfc).not.toContain('出码安全测试 </script>')
        expect(sfc).toContain('revenueStream')

        const parsed = parseSfc(sfc, { filename: `Generated_${mode}_${layoutMode}.vue` })
        expect(parsed.errors).toEqual([])
        const scriptRes = compileScript(parsed.descriptor, { id: `sfc-${mode}-${layoutMode}` })
        expect(scriptRes.content).toBeTruthy()
        const tplRes = compileTemplate({
          source: parsed.descriptor.template!.content,
          filename: `Generated_${mode}_${layoutMode}.vue`,
          id: `sfc-${mode}-${layoutMode}`,
          compilerOptions: { bindingMetadata: scriptRes.bindings },
        })
        expect(tplRes.errors).toEqual([])
      }
    }

    // Designer UI: SFC tab & visual linkageDimension / dataSourceKey inputs
    const wrapper = mount(ScreenDesigner, {
      props: {
        height: 700,
        modelValue: complexSchema,
        dataSources: { revenueStream: { mockData: [] } },
      },
    })
    await wrapper.find('[data-designer-node-id="chart-1"]').trigger('click')
    await wrapper.find('[data-inspector-linkage-dimension]').setValue('category')
    await wrapper.find('[data-inspector-datasource-key]').setValue('customFeed')
    await nextTick()

    await wrapper.find('[data-designer-action="open-json"]').trigger('click')
    await wrapper.find('[data-code-tab="sfc"]').trigger('click')
    await nextTick()
    const sfcBox = wrapper.find('[data-designer-sfc-textarea]')
    expect((sfcBox.element as HTMLTextAreaElement).value).toContain('<ScreenRenderer')
    expect((sfcBox.element as HTMLTextAreaElement).value).toContain('customFeed')

    await wrapper.find('[data-sfc-mode="components"]').trigger('click')
    await nextTick()
    expect((sfcBox.element as HTMLTextAreaElement).value).toContain('<ScreenContainer')
    expect((sfcBox.element as HTMLTextAreaElement).value).toContain('<ScreenChartCard')
    wrapper.unmount()
  })

  it('Phase 4A: powers Screen Theme Studio contrast/CSS export, local draft autosave/recovery, and zero-edit themeTokens render', async () => {
    expect(parseCssColorToRgb('#0ff')).toEqual([0, 255, 255])
    expect(toHexColorInput('rgb(16 185 129 / 68%)')).toBe('#10b981')
    expect(computeContrastRatio('#ffffff', '#000000')).toBe(21)
    expect(exportScreenThemeCss('cyber-dark', { '--vebk-screen-accent': '#ff00aa' })).toContain(
      '--vebk-screen-accent: #ff00aa;',
    )
    expect(exportScreenThemeJson('ops-graphite')).toContain('"baseTheme": "ops-graphite"')

    // Sanitization rejects non---vebk-screen-* token keys cleanly with warning
    const tokenCheck = validateScreenSchema({
      id: 'tok-test',
      title: '令牌校验',
      themeTokens: {
        '--vebk-screen-accent': '#ff0088',
        background: 'url(evil)',
      },
      nodes: [],
    })
    expect(tokenCheck.valid).toBe(true)
    expect(tokenCheck.warnings.some((w) => w.includes('background'))).toBe(true)
    expect(tokenCheck.schema?.themeTokens).toEqual({ '--vebk-screen-accent': '#ff0088' })

    // Local draft persistence & recovery via draftKey
    const draftKey = 'vebk:test:phase4a-draft'
    window.localStorage.removeItem(draftKey)
    try {
      const d1 = useScreenDesigner({ draftKey })
      d1.updateScreenMeta({ title: '本地草稿恢复标题' })
      d1.updateThemeToken('--vebk-screen-accent', '#f97316')
      d1.saveDraftNow()

      const wrapper = mount(ScreenDesigner, {
        props: { height: 700, draftKey },
      })
      expect(wrapper.find('[data-designer-draft-banner]').exists()).toBe(true)
      await wrapper.find('[data-designer-action="restore-draft"]').trigger('click')
      await nextTick()
      expect(wrapper.text()).toContain('本地草稿恢复标题')

      // Theme Studio tab updates schema.themeTokens and round-trips into ScreenRenderer
      await wrapper.find('[data-inspector-tab="theme"]').trigger('click')
      expect(wrapper.find('[data-inspector-theme-studio]').exists()).toBe(true)
      await wrapper.find('[data-theme-token="--vebk-screen-accent"]').setValue('#a855f7')
      await nextTick()

      const vm = wrapper.vm as unknown as { exportJson: () => string }
      const exported = JSON.parse(vm.exportJson()) as ScreenSchema
      expect(exported.themeTokens?.['--vebk-screen-accent']).toBe('#a855f7')

      const renderer = mount(ScreenRenderer, { props: { schema: exported, height: 640 } })
      expect(renderer.find('.vebk-screen-container').attributes('style')).toContain(
        '--vebk-screen-accent: #a855f7',
      )
      renderer.unmount()

      // Clear draft removes localStorage key
      const clearVm = wrapper.vm as unknown as { clearDraft: () => void }
      clearVm.clearDraft()
      expect(window.localStorage.getItem(draftKey)).toBeNull()
      wrapper.unmount()
    } finally {
      window.localStorage.removeItem(draftKey)
    }
  })

  it('Phase 4B: exposes all 3 industry templates in Studio presets with zero validation errors and compilable SFC output', async () => {
    const industryIds = ['smart-energy', 'smart-manufacturing', 'financial-risk']
    expect(DESIGNER_PRESET_TEMPLATES.length).toBeGreaterThanOrEqual(6)

    for (const id of industryIds) {
      const preset = DESIGNER_PRESET_TEMPLATES.find((tpl) => tpl.id === id)
      expect(preset, `Missing industry preset ${id}`).toBeDefined()

      const checked = validateScreenSchema(preset!.schema)
      expect(checked.valid).toBe(true)
      expect(checked.errors).toEqual([])
      expect(checked.warnings).toEqual([])

      const sfc = generateScreenSfc(checked.schema!, { mode: 'components' })
      const parsed = parseSfc(sfc, { filename: `${id}.vue` })
      expect(parsed.errors).toEqual([])
      const compiledScript = compileScript(parsed.descriptor, { id: `tpl-${id}` })
      const compiledTpl = compileTemplate({
        id: `tpl-${id}`,
        filename: `${id}.vue`,
        source: parsed.descriptor.template!.content,
        compilerOptions: { bindingMetadata: compiledScript.bindings },
      })
      expect(compiledTpl.errors).toEqual([])
    }

    // Selecting an industry template inside ScreenDesigner updates stage immediately
    const wrapper = mount(ScreenDesigner, { props: { height: 700 } })
    await wrapper.find('[data-designer-action="template-select"]').setValue('financial-risk')
    await nextTick()
    expect(wrapper.text()).toContain('金融风控与反欺诈实时监控大厅')
    wrapper.unmount()
  })
})
