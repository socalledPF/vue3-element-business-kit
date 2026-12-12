import { expect, test } from '@playwright/test'

const VIEWPORTS = [
  { name: 'narrow-390', width: 390, height: 844, expectedCols: 1 },
  { name: 'split-640', width: 640, height: 900, expectedCols: 1 },
  { name: 'docs-720', width: 720, height: 900, expectedCols: 2 },
  { name: 'sidebar-1024', width: 1024, height: 900, expectedCols: 3 },
  { name: 'wide-1440', width: 1440, height: 900, expectedCols: 4 },
]

test.describe('@vebk/ui layout & E2E regression', () => {
  for (const vp of VIEWPORTS) {
    test(`ProSearch aligns with ProTable card and keeps buttons single-line at ${vp.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.goto('/')

      const searchCard = page.locator('.vebk-pro-search--card').first()
      const tableCard = page.locator('.vebk-pro-table__card').first()
      await expect(searchCard).toBeVisible()
      await expect(tableCard).toBeVisible()

      // Wait for ResizeObserver column layout to settle
      await page.waitForTimeout(150)

      const searchBox = await searchCard.boundingBox()
      const tableBox = await tableCard.boundingBox()
      expect(searchBox).not.toBeNull()
      expect(tableBox).not.toBeNull()

      // Regression guard: search card must never overflow table card width
      expect(Math.abs(searchBox!.width - tableBox!.width)).toBeLessThanOrEqual(2)

      // Regression guard: ProSearch action buttons stay on a single horizontal row
      const actionButtons = searchCard.locator('.vebk-pro-search__actions button')
      const count = await actionButtons.count()
      expect(count).toBeGreaterThanOrEqual(2)
      const firstBtnBox = await actionButtons.nth(0).boundingBox()
      const lastBtnBox = await actionButtons.nth(count - 1).boundingBox()
      expect(Math.abs(firstBtnBox!.y - lastBtnBox!.y)).toBeLessThanOrEqual(6)

      // Verify responsive CSS Grid column track count adapts to container width
      const trackCount = await searchCard.locator('.vebk-pro-search__grid').evaluate((el) => {
        const cols = window.getComputedStyle(el).gridTemplateColumns.trim()
        return cols ? cols.split(/\s+/).length : 0
      })
      expect(trackCount).toBe(vp.expectedCols)
    })
  }

  test('ProTable supports inline edit, expand sub-row, summary row, and dark mode', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')

    await expect(page.getByRole('cell', { name: '林致远' })).toBeVisible()
    // Summary row renders formatted currency sum
    await expect(page.locator('.el-table__footer-wrapper')).toContainText('合计')

    // Expand first row
    await page.locator('.el-table__expand-icon').first().click()
    await expect(page.locator('.el-table__expanded-cell').first()).toContainText('user1@vebk-enterprise.io')

    // Inline edit flow
    await page.getByRole('button', { name: '行内编辑', exact: true }).first().click()
    await expect(page.getByRole('button', { name: '保存', exact: true }).first()).toBeVisible()
    await page.getByRole('button', { name: '保存', exact: true }).first().click()
    await expect(page.getByText(/行内保存成功/)).toBeVisible()

    // Toggle dark mode
    const darkSwitch = page.locator('.pg-controls .el-switch').last()
    await darkSwitch.click()
    await expect(page.locator('html')).toHaveClass(/dark/)
  })

  test('ProFormList and field-level permission react to role switch', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')

    await page.getByRole('tab', { name: /动态表单与上传实验室/ }).click()
    await expect(page.getByText('内部审批预算')).toBeVisible()
    await expect(page.getByText('阶段 #1')).toBeVisible()

    // Regression guard: compact 2-line wrap keeps long label compact and never overlaps next group divider
    const budgetLabelText = page.locator('.vebk-pro-form__label-text').filter({ hasText: '内部审批预算' })
    await expect(budgetLabelText).toHaveClass(/is-wrap/)
    const wrapBox = await budgetLabelText.boundingBox()
    const nextGroupBox = await page.locator('.vebk-pro-form__group').filter({ hasText: '里程碑拆解' }).boundingBox()
    expect(wrapBox).not.toBeNull()
    expect(nextGroupBox).not.toBeNull()
    expect(wrapBox!.height).toBeLessThanOrEqual(46)
    expect(wrapBox!.y + wrapBox!.height).toBeLessThan(nextGroupBox!.y)

    // Switch label strategy to single-line ellipsis -> strictly single-line height & horizontal truncation
    await page.locator('.pg-card-head-ops').getByText('单行省略').click()
    await expect(budgetLabelText).toHaveClass(/is-ellipsis/)
    const ellipsisBox = await budgetLabelText.boundingBox()
    expect(ellipsisBox).not.toBeNull()
    expect(ellipsisBox!.height).toBeLessThanOrEqual(26)
    const isTruncated = await budgetLabelText.evaluate((el) => el.scrollWidth > el.clientWidth)
    expect(isTruncated).toBe(true)

    // Add milestone row in ProFormList
    await page.getByRole('button', { name: '新增里程碑阶段' }).click()
    await expect(page.getByText('阶段 #2')).toBeVisible()

    // Switch role to viewer -> admin-only field hides automatically
    await page.locator('.pg-controls').getByText('访客').click()
    await expect(page.getByText('内部审批预算')).toBeHidden()
  })

  test('v0.3 ProFilterViews, ProSplitLayout, ProStepForm, and ProTabForm work end-to-end', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')

    // Preset filter view switches table query cleanly
    await page.locator('.vebk-pro-filter-views__pill').filter({ hasText: '在职研发' }).click()
    await expect(page.locator('.vebk-pro-filter-views__pill.is-active')).toContainText('在职研发')

    // Switch to v0.3 showcase tab
    await page.getByRole('tab', { name: /页面框架与流程向导/ }).click()
    await expect(page.getByRole('heading', { name: '多业务线配置中心' })).toBeVisible()
    await expect(page.getByText('组织目录')).toBeVisible()

    // Collapse split layout left pane
    await page.locator('.vebk-pro-split-layout__toggle-btn').click()
    await expect(page.locator('.vebk-pro-split-layout__left')).toBeHidden()

    // ProTabForm cross-tab validation switches to invalid tab and shows error badge
    const tabFormSubmit = page.locator('.vebk-pro-tab-form').getByRole('button', { name: '提交' })
    await tabFormSubmit.click()
    await expect(page.locator('.vebk-pro-tab-form .el-badge__content')).toContainText('1')
  })

  test('v0.4 theme presets, @vebk/charts dashboard, and 10,000-row virtual ProTable work end-to-end', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')

    // Switch brand theme preset via header selector and verify CSS custom property updates
    await page.locator('.pg-controls .el-select').first().click()
    await page.locator('.el-select-dropdown__item').filter({ hasText: '金融翡翠绿' }).click()
    const primaryVar = await page.evaluate(() =>
      document.documentElement.style.getPropertyValue('--el-color-primary').trim(),
    )
    expect(primaryVar).toBe('#0f9d58')

    // Switch to v0.4 Dashboard & 10,000-row virtual ProTable tab
    await page.getByRole('tab', { name: /经营看板与万级虚拟表/ }).click()

    // Verify 4 ProStatCards with SVG sparklines render
    await expect(page.locator('.vebk-pro-stat-card')).toHaveCount(4)
    await expect(page.locator('.vebk-pro-stat-card__sparkline')).toHaveCount(4)

    // Verify 2 ProChart ECharts canvases render with non-zero dimensions
    const chartCanvases = page.locator('.vebk-pro-chart canvas')
    await expect(chartCanvases).toHaveCount(2)
    const firstCanvasBox = await chartCanvases.first().boundingBox()
    expect(firstCanvasBox).not.toBeNull()
    expect(firstCanvasBox!.width).toBeGreaterThan(200)
    expect(firstCanvasBox!.height).toBeGreaterThan(150)

    // Verify 10,000-row virtual ProTable mounts ElTableV2 and displays initial rows
    const virtualTable = page.locator('.vebk-pro-table__virtual-wrap .el-table-v2')
    await expect(virtualTable).toBeVisible()
    await expect(virtualTable).toContainText('TX-000001')
  })

  test('v1.0 GA A11y keyboard navigation and WAI-ARIA semantics work across components', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')

    // 1. ProFilterViews exposes role="group", aria-pressed, and Space keyboard selection
    const filterGroup = page.locator('.vebk-pro-filter-views__list[role="group"]')
    await expect(filterGroup).toBeVisible()
    const rdPill = page.locator('.vebk-pro-filter-views__pill').filter({ hasText: '在职研发' })
    await rdPill.focus()
    await page.keyboard.press('Space')
    await expect(rdPill).toHaveAttribute('aria-pressed', 'true')

    // 2. ProSplitLayout divider supports keyboard ArrowRight resizing & aria-expanded toggle
    await page.getByRole('tab', { name: /页面框架与流程向导/ }).click()
    const separator = page.locator('.vebk-pro-split-layout__divider[role="separator"]')
    await expect(separator).toHaveAttribute('aria-orientation', 'vertical')
    const initialVal = Number(await separator.getAttribute('aria-valuenow'))
    await separator.focus()
    await page.keyboard.press('ArrowRight')
    const nextVal = Number(await separator.getAttribute('aria-valuenow'))
    expect(nextVal).toBe(initialVal + 16)

    const toggleBtn = page.locator('.vebk-pro-split-layout__toggle-btn')
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'true')
    await toggleBtn.click()
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false')

    // 3. v0.4/v1.0 Dashboard ProStatCard keyboard activation + ProChart & Virtual Table ARIA roles
    await page.getByRole('tab', { name: /经营看板与万级虚拟表/ }).click()
    const clickableStat = page.locator('.vebk-pro-stat-card[role="button"]').first()
    await expect(clickableStat).toHaveAttribute('tabindex', '0')
    await clickableStat.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByText('点击了本月总营收指标卡')).toBeVisible()

    await expect(page.locator('.vebk-pro-chart__canvas[role="img"]').first()).toBeVisible()
    await expect(page.locator('.vebk-pro-table__virtual-wrap[role="region"]')).toBeVisible()
  })

  test('@vebk/screen big-screen dual-track renderer, linkage drill-down, stale fault-tolerance, and 3 themes work end-to-end', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')

    await page.getByRole('tab', { name: /企业大屏可视化/ }).click()

    // 1. BI Command Center (Schema JSON ScreenRenderer) renders KPI cards, 4 ECharts canvases, live deals & rank linkage
    await expect(page.getByRole('heading', { name: '集团经营决策指挥舱' })).toBeVisible()
    await expect(page.locator('.vebk-screen-container')).toHaveAttribute('data-screen-theme', 'cyber-dark')
    await expect(page.locator('.vebk-screen-metric-card')).toHaveCount(4)
    await expect(page.locator('.vebk-pro-chart canvas')).toHaveCount(4)

    // Click rank item -> drill linkage updates header filter tag
    await page.locator('.vebk-screen-rank-bar__item').filter({ hasText: '华东大区' }).click()
    await expect(page.getByText('筛选维度：华东大区')).toBeVisible()

    // Switch big-screen theme -> data-screen-theme updates to executive-light
    await page.locator('.pg-screen-bar').getByText('政企亮色').click()
    await expect(page.locator('.vebk-screen-container')).toHaveAttribute('data-screen-theme', 'executive-light')

    // 2. Switch to 7x24 Ops Monitoring -> verify stale-data preservation on simulated disconnect
    await page.locator('.pg-screen-bar').getByText(/7×24 运维监控/).click()
    await expect(page.getByRole('heading', { name: '生产集群 7×24 运行监控大屏' })).toBeVisible()
    await expect(page.locator('.vebk-screen-scroll-board__row').first()).toBeVisible()

    // Toggle simulated disconnect -> chart panels show `数据延迟` (stale) while all 3 canvases remain intact
    await page.locator('.pg-screen-bar-group', { hasText: '模拟断网保底' }).locator('.el-switch').click()
    await expect(page.locator('.vebk-screen-panel__status.is-stale').first()).toContainText('数据延迟')
    await expect(page.locator('.vebk-pro-chart canvas')).toHaveCount(3)

    // 3. Switch to IOC Smart Park -> verify interactive map stage + 9-ch video wall + 2 telemetry charts
    await page.locator('.pg-screen-bar').getByText(/IOC 智慧园区/).click()
    await expect(page.getByRole('heading', { name: 'IOC 智慧园区综合运营中心' })).toBeVisible()
    await expect(page.locator('.vebk-pro-chart canvas')).toHaveCount(2)
    await page.locator('.vebk-screen-map-stage__point').filter({ hasText: 'B 栋数据中心' }).click()
    await expect(page.getByText('当前聚焦：B 栋数据中心')).toBeVisible()

    // Toggle @vebk/screen-geo vector adapter and verify interactive SVG point picking
    await page.locator('.vebk-screen-panel', { hasText: '园区数字孪生与设备态势舞台' }).locator('.el-switch').click()
    await expect(page.locator('[data-vebk-geo-mode="offline-svg"]')).toBeVisible()
    await page.locator('[data-geo-point-id="sh"]').click()
    await expect(page.getByText('当前聚焦：华东数据枢纽')).toBeVisible()

    await page.locator('.vebk-screen-video-wall__layout-btn').filter({ hasText: '9 路' }).click()
    await expect(page.locator('.vebk-screen-video-wall__layout-btn.is-active')).toContainText('9 路')
    await expect(page.locator('.vebk-screen-video-wall__tile')).toHaveCount(9)

    // 4. Fullscreen height-fill guard: on 1920x1080 fullscreen viewport, 3-row grid fills >= 90% of screen height
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.locator('.pg-screen-bar').getByRole('button', { name: '全屏满屏放映' }).click()
    await page.waitForTimeout(180)
    const containerBox = await page.locator('.vebk-screen-container').boundingBox()
    const gridBox = await page.locator('.vebk-screen-grid').boundingBox()
    expect(containerBox).not.toBeNull()
    expect(gridBox).not.toBeNull()
    const bottomCoverage = (gridBox!.y + gridBox!.height - containerBox!.y) / containerBox!.height
    expect(bottomCoverage).toBeGreaterThanOrEqual(0.9)
  })

  test('v1.5 ProTimeline and ProDiff interactive workflows & keyboard A11y work end-to-end', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')

    await page.getByRole('tab', { name: /页面框架与流程向导/ }).click()

    // 1. ProTimeline: maxVisible=2 -> expand all -> detail toggle -> keyboard status filter
    const timeline = page.locator('.vebk-pro-timeline')
    await expect(timeline).toBeVisible()
    await expect(timeline.locator('.vebk-pro-timeline__item')).toHaveCount(2)
    await timeline.getByRole('button', { name: /展开其余 1 条记录/ }).click()
    await expect(timeline.locator('.vebk-pro-timeline__item')).toHaveCount(3)

    // Detail toggle expands JSON payload with aria-expanded
    const detailBtn = timeline.locator('.vebk-pro-timeline__detail-toggle button').first()
    await expect(detailBtn).toHaveAttribute('aria-expanded', 'false')
    await detailBtn.click()
    await expect(detailBtn).toHaveAttribute('aria-expanded', 'true')
    await expect(timeline.locator('.vebk-pro-timeline__detail-box')).toContainText('128000')

    // Keyboard Space activates rejected status filter pill
    const rejectedPill = timeline.locator('.vebk-pro-timeline__filter-pill').filter({ hasText: '已驳回' })
    await rejectedPill.focus()
    await page.keyboard.press('Space')
    await expect(rejectedPill).toHaveAttribute('aria-pressed', 'true')
    await expect(timeline.locator('.vebk-pro-timeline__item')).toHaveCount(1)

    // 2. ProDiff: renders formatted + desensitized fields, toggles onlyChanged & inline mode
    const diff = page.locator('.vebk-pro-diff')
    await expect(diff).toBeVisible()
    await expect(diff).toContainText('138****5678')
    await expect(diff).toContainText('¥128,000.00')
    await expect(diff.locator('.vebk-pro-diff__row')).toHaveCount(6)

    // Toggle onlyChanged switch -> hides unchanged customer row (6 -> 5)
    await diff.locator('.el-switch').click()
    await expect(diff.locator('.vebk-pro-diff__row')).toHaveCount(5)

    // Switch to inline comparison mode via keyboard Enter
    const inlineBtn = diff.getByRole('button', { name: '行内对比' })
    await inlineBtn.focus()
    await page.keyboard.press('Enter')
    await expect(inlineBtn).toHaveAttribute('aria-pressed', 'true')
    await expect(diff.locator('.vebk-pro-diff__inline-pair').first()).toBeVisible()
  })

  test('@vebk/screen-designer supports custom widget registration, schema editing, JSON export, and zero-edit ScreenRenderer preview', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')

    await page.getByRole('tab', { name: /企业大屏可视化/ }).click()
    await page.locator('.pg-screen-bar').getByText(/低代码编排器/).click()

    const designer = page.locator('.vebk-screen-designer')
    await expect(designer).toBeVisible()

    // 1. Dynamically register a host custom widget -> immediately appears in palette
    await page.locator('[data-pg-register-custom-widget]').click()
    const customPaletteBtn = designer.locator('[data-palette-widget="host-cluster-beacon"]')
    await expect(customPaletteBtn).toBeVisible()

    // 2. Click custom widget to add to canvas & switch theme live to executive-light
    await customPaletteBtn.click()
    await expect(designer.locator('[data-host-beacon="CN-EAST-01"]')).toBeVisible()
    await designer.locator('[data-designer-theme="executive-light"]').click()

    // 3. Switch to Free Canvas mode -> verify resize handle on selected node
    await designer.locator('[data-designer-action="mode-canvas"]').click()
    await expect(designer.locator('[data-resize-handle="se"]')).toBeVisible()

    // 4. Open Schema JSON dialog and verify exported protocol contains custom widget + canvas mode
    await designer.locator('[data-designer-action="open-json"]').click()
    const jsonValue = await designer.locator('[data-designer-json-textarea]').inputValue()
    expect(jsonValue).toContain('"host-cluster-beacon"')
    expect(jsonValue).toContain('"layoutMode": "canvas"')
    await designer.locator('button[aria-label="关闭弹窗"]').click()

    // 5. Toggle Live Preview -> verify ScreenRenderer renders exported schema zero-edit
    await designer.locator('[data-designer-action="toggle-preview"]').click()
    const previewStage = designer.locator('[data-designer-preview-stage]')
    await expect(previewStage).toBeVisible()
    await expect(previewStage.locator('.vebk-screen-container')).toHaveAttribute(
      'data-screen-theme',
      'executive-light',
    )
    await expect(previewStage.locator('[data-host-beacon="CN-EAST-01"]')).toBeVisible()
  })
})
