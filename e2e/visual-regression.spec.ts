import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test'

const SNAPSHOT_ENABLED = process.env.VISUAL_SNAPSHOT === '1'

/**
 * Freeze CSS transitions/animations & text carets so both geometric invariants
 * and optional pixel-diff snapshots (`VISUAL_SNAPSHOT=1`) are 100% deterministic.
 */
async function stabilizePage(page: Page) {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        transition-duration: 0s !important;
        transition-delay: 0s !important;
        animation-duration: 0s !important;
        animation-delay: 0s !important;
        caret-color: transparent !important;
      }
    `,
  })
}

async function assertNoHorizontalOverflow(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(scrollWidth, `Horizontal overflow detected (${scrollWidth} > ${innerWidth})`).toBeLessThanOrEqual(
    innerWidth + 2,
  )
}

async function getBackgroundLuminance(locator: Locator): Promise<number> {
  return locator.evaluate((el) => {
    const bg = window.getComputedStyle(el).backgroundColor
    const match = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
    if (!match) return -1
    const r = Number(match[1])
    const g = Number(match[2])
    const b = Number(match[3])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  })
}

/**
 * Capture and verify visual screenshot artifact.
 * - Always validates that the target renders a non-empty PNG (> 8 KB) and attaches it to Playwright report.
 * - When `VISUAL_SNAPSHOT=1` (e.g. `pnpm test:visual` / `pnpm test:visual:update`),
 *   enforces strict pixel-level baseline comparison via `toHaveScreenshot()`.
 */
async function verifyVisualSurface(
  target: Page | Locator,
  name: string,
  testInfo: TestInfo,
  options: { mask?: Locator[]; maxDiffPixelRatio?: number } = {},
) {
  const pngBuffer = await target.screenshot({
    animations: 'disabled',
    mask: options.mask,
  })
  expect(pngBuffer.byteLength, `Visual capture "${name}" unexpectedly tiny`).toBeGreaterThan(8_000)

  await testInfo.attach(`${name}.png`, {
    body: pngBuffer,
    contentType: 'image/png',
  })

  if (SNAPSHOT_ENABLED) {
    await expect(target).toHaveScreenshot(`${name}.png`, {
      animations: 'disabled',
      maxDiffPixelRatio: options.maxDiffPixelRatio ?? 0.025,
      mask: options.mask,
    })
  }
}

test.describe('v1.4 visual regression & design-token invariants', () => {
  test('CRUD workspace (ProSearch + ProFilterViews + ProTable) visual stability across light, dark & compact viewports', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await stabilizePage(page)

    await expect(page.getByRole('cell', { name: '林致远' })).toBeVisible()
    await page.waitForTimeout(200)
    await assertNoHorizontalOverflow(page)

    // 1. Light mode surface luminance & card alignment
    const tableCard = page.locator('.vebk-pro-table__card').first()
    const lightLum = await getBackgroundLuminance(tableCard)
    expect(lightLum).toBeGreaterThan(220)

    await verifyVisualSurface(page, 'crud-workspace-light-1440', testInfo)

    // 2. Switch brand preset -> primary button computed background reflects emerald token
    await page.locator('.pg-controls .el-select').first().click()
    await page.locator('.el-select-dropdown__item').filter({ hasText: '金融翡翠绿' }).click()
    await page.waitForTimeout(100)
    const primaryBg = await page
      .locator('.vebk-pro-search__actions .el-button--primary')
      .first()
      .evaluate((el) => window.getComputedStyle(el).backgroundColor)
    expect(primaryBg).toBe('rgb(15, 157, 88)')

    // 3. Toggle Dark Mode -> card background luminance switches cleanly to dark surface
    const darkSwitch = page.locator('.pg-controls .el-switch').last()
    await darkSwitch.click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.waitForTimeout(150)
    const darkLum = await getBackgroundLuminance(tableCard)
    expect(darkLum).toBeGreaterThanOrEqual(0)
    expect(darkLum).toBeLessThan(60)
    await assertNoHorizontalOverflow(page)

    await verifyVisualSurface(page, 'crud-workspace-dark-1440', testInfo)

    // 4. Compact split-pane width (640px) in light mode -> zero horizontal overflow
    await darkSwitch.click()
    await expect(page.locator('html')).not.toHaveClass(/dark/)
    await page.setViewportSize({ width: 640, height: 900 })
    await page.waitForTimeout(200)
    await assertNoHorizontalOverflow(page)

    await verifyVisualSurface(page, 'crud-workspace-compact-640', testInfo)
  })

  test('Dynamic Form Lab (ProForm + ProFormList + ProUpload) and Layout Wizard visual stability', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await stabilizePage(page)

    // Tab 2: Dynamic Form Lab
    await page.getByRole('tab', { name: /动态表单与上传实验室/ }).click()
    await expect(page.getByText('内部审批预算')).toBeVisible()
    await page.waitForTimeout(150)
    await assertNoHorizontalOverflow(page)

    await verifyVisualSurface(page, 'form-lab-light-1440', testInfo)

    // Tab 3: Page Layout, SplitLayout, StepForm & TabForm
    await page.getByRole('tab', { name: /页面框架与流程向导/ }).click()
    await expect(page.getByRole('heading', { name: '多业务线配置中心' })).toBeVisible()
    await page.waitForTimeout(150)
    await assertNoHorizontalOverflow(page)

    await verifyVisualSurface(page, 'layout-and-wizard-light-1440', testInfo)
  })

  test('Analytics Dashboard (@vebk/charts + 10k virtual ProTable) and BigScreen (@vebk/screen) visual stability', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await stabilizePage(page)

    // Tab 4: Dashboard & 10,000-row virtual ProTable
    await page.getByRole('tab', { name: /经营看板与万级虚拟表/ }).click()
    await expect(page.locator('.vebk-pro-stat-card')).toHaveCount(4)
    await expect(page.locator('.vebk-pro-chart canvas')).toHaveCount(2)
    await page.waitForTimeout(300)
    await assertNoHorizontalOverflow(page)

    // Verify all 4 KPI stat cards sit with balanced uniform height (<= 4px variance)
    const statHeights = await page.locator('.vebk-pro-stat-card').evaluateAll((els) =>
      els.map((el) => Math.round(el.getBoundingClientRect().height)),
    )
    expect(Math.max(...statHeights) - Math.min(...statHeights)).toBeLessThanOrEqual(4)

    await verifyVisualSurface(page, 'dashboard-charts-light-1440', testInfo)

    // Tab 5: BigScreen BI Command Center (cyber-dark & executive-light)
    await page.getByRole('tab', { name: /企业大屏可视化/ }).click()
    await expect(page.getByRole('heading', { name: '集团经营决策指挥舱' })).toBeVisible()
    const screenContainer = page.locator('.vebk-screen-container')
    await expect(screenContainer.locator('.vebk-pro-chart canvas')).toHaveCount(4)
    await page.waitForTimeout(350)
    const dynamicMasks = [
      page.locator('.vebk-screen-header__clock'),
      page.locator('.vebk-screen-panel__time'),
    ]

    await verifyVisualSurface(screenContainer, 'screen-bi-cyber-dark', testInfo, {
      mask: dynamicMasks,
      maxDiffPixelRatio: 0.04,
    })

    // Switch to executive-light theme and verify visual switch
    await page.locator('.pg-screen-bar').getByText('政企亮色').click()
    await expect(screenContainer).toHaveAttribute('data-screen-theme', 'executive-light')
    await page.waitForTimeout(300)

    await verifyVisualSurface(screenContainer, 'screen-bi-executive-light', testInfo, {
      mask: dynamicMasks,
      maxDiffPixelRatio: 0.04,
    })
  })
})
