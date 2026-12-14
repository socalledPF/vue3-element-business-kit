import type { AuditFinding, CodeAuditReport } from './types'

export function auditVebkCode(code: string): CodeAuditReport {
  const findings: AuditFinding[] = []

  // 1. Manual CRUD assembly instead of ProTable
  if (
    /\bElTable\b|<el-table\b/i.test(code) &&
    /\bElPagination\b|<el-pagination\b/i.test(code) &&
    /\bElForm\b|<el-form\b/i.test(code) &&
    !/\bProTable\b|<pro-table\b/i.test(code)
  ) {
    findings.push({
      ruleId: 'vebk/prefer-pro-table',
      severity: 'warning',
      message: 'Detected manual assembly of ElForm + ElTable + ElPagination.',
      recommendation:
        'Replace with <ProTable :columns="..." :request="..." /> to gain responsive ProSearch, dict tags, inline editing, summary row, and CSV export automatically.',
    })
  }

  // 2. openProDialog / openProDrawer inside <script setup> instead of useProDialog / useProDrawer
  if (/<script\s+setup/i.test(code) && /\bopenPro(Dialog|Drawer)\s*\(/.test(code)) {
    findings.push({
      ruleId: 'vebk/prefer-use-pro-overlay',
      severity: 'error',
      message: 'Calling openProDialog() or openProDrawer() directly inside <script setup> loses ancestor ProConfigProvider context.',
      recommendation:
        'Use const { open } = useProDialog() or useProDrawer() inside setup so imperative overlays inherit nested locale, dict, permission, and upload providers.',
    })
  }

  // 3. Importing ProChart / ProStatCard from @vebk/ui instead of @vebk/charts
  if (/from\s+['"]@vebk\/ui['"]/.test(code) && /\b(ProChart|ProStatCard|setEChartsProvider)\b/.test(code)) {
    findings.push({
      ruleId: 'vebk/charts-package-boundary',
      severity: 'error',
      message: 'ProChart / ProStatCard / setEChartsProvider belong to @vebk/charts, not @vebk/ui.',
      recommendation:
        "Import chart components from '@vebk/charts' to keep @vebk/ui free of heavy ECharts dependencies.",
    })
  }

  // 4. Importing Screen* components from @vebk/ui instead of @vebk/screen
  if (/from\s+['"]@vebk\/ui['"]/.test(code) && /\bScreen(Container|Header|Grid|Panel|Renderer|MetricCard|RankBar|ScrollBoard|ChartCard|MapStage|VideoWall)\b/.test(code)) {
    findings.push({
      ruleId: 'vebk/screen-package-boundary',
      severity: 'error',
      message: 'Big-screen components belong to @vebk/screen, not @vebk/ui.',
      recommendation: "Import Screen* components and hooks from '@vebk/screen'.",
    })
  }

  // 5. Importing utils from private @vebk/utils instead of public @vebk/ui/utils
  if (/from\s+['"]@vebk\/(utils|components|hooks|locale|theme|resolver)['"]/.test(code)) {
    findings.push({
      ruleId: 'vebk/no-private-workspace-import',
      severity: 'error',
      message: 'Importing internal workspace packages (@vebk/utils, @vebk/components, @vebk/hooks, etc.) fails for external consumers.',
      recommendation:
        "Import public APIs from '@vebk/ui', '@vebk/ui/utils', '@vebk/ui/resolver', '@vebk/charts', '@vebk/screen', '@vebk/screen-geo', '@vebk/screen-video', or '@vebk/screen-designer'.",
    })
  }

  // 5b. Importing ScreenDesigner / geo / video adapters from @vebk/ui or @vebk/screen instead of their dedicated packages
  if (
    /from\s+['"]@vebk\/(ui|screen)['"]/.test(code) &&
    /\b(ScreenDesigner|useScreenDesigner|validateScreenSchema|parseScreenSchema)\b/.test(code)
  ) {
    findings.push({
      ruleId: 'vebk/screen-designer-package-boundary',
      severity: 'error',
      message: 'ScreenDesigner and schema protocol helpers belong to @vebk/screen-designer, not @vebk/ui or @vebk/screen.',
      recommendation: "Import visual editor APIs from '@vebk/screen-designer'.",
    })
  }

  if (
    /from\s+['"]@vebk\/(ui|screen)['"]/.test(code) &&
    /\b(createEChartsGeoAdapter|createMapLibreAdapter|createAMapAdapter|createOfflineGeoAdapter)\b/.test(code)
  ) {
    findings.push({
      ruleId: 'vebk/screen-geo-package-boundary',
      severity: 'error',
      message: 'IOC map adapters belong to @vebk/screen-geo, not @vebk/ui or @vebk/screen.',
      recommendation: "Import GIS/map adapters from '@vebk/screen-geo'.",
    })
  }

  if (
    /from\s+['"]@vebk\/(ui|screen)['"]/.test(code) &&
    /\b(createAutoVideoAdapter|createHlsVideoAdapter|createFlvVideoAdapter|createWebRtcVideoAdapter)\b/.test(code)
  ) {
    findings.push({
      ruleId: 'vebk/screen-video-package-boundary',
      severity: 'error',
      message: 'IOC video stream adapters belong to @vebk/screen-video, not @vebk/ui or @vebk/screen.',
      recommendation: "Import HLS/FLV/WebRTC video adapters from '@vebk/screen-video'.",
    })
  }

  // 6. Floating point reduce sum on monetary fields instead of safeSum
  if (
    /\.reduce\s*\([^)]*\b(amount|price|salary|total|money|fee)\b/i.test(code) &&
    !/\bsafeSum\b|\bsafeAdd\b/.test(code)
  ) {
    findings.push({
      ruleId: 'vebk/use-bigint-finance',
      severity: 'warning',
      message: 'Native floating-point .reduce() on monetary fields is susceptible to IEEE-754 drift (e.g. 0.1 + 0.2 !== 0.3).',
      recommendation:
        "Import { safeSum, safeAdd, moneyToChinese } from '@vebk/ui/utils' for exact BigInt-scaled financial precision.",
    })
  }

  // 7. Using process.env inside frontend vite.config.ts without @types/node
  if (/defineConfig\s*\(/.test(code) && /\bprocess\.env\b/.test(code)) {
    findings.push({
      ruleId: 'vebk/vite-load-env',
      severity: 'info',
      message: 'Using process.env directly in vite.config.ts fails vue-tsc when @types/node is not installed.',
      recommendation:
        "Use Vite's built-in loadEnv(mode, '.', 'APP_') inside defineConfig(({ mode }) => ...) for zero-Node-types portability.",
    })
  }

  // 8. Manual window.matchMedia / @media for ProSearch instead of container ResizeObserver
  if (/\bProSearch\b|<pro-search\b/i.test(code) && /@media\s*\(\s*max-width/i.test(code)) {
    findings.push({
      ruleId: 'vebk/container-responsive-search',
      severity: 'info',
      message: 'Custom viewport @media queries around ProSearch are usually unnecessary.',
      recommendation:
        'ProSearch automatically adapts columns to its actual container width via ResizeObserver + CSS Grid (configure :min-column-width instead).',
    })
  }

  // 9. Unnecessary as FormItemRule workaround now fixed in @vebk/ui >= 1.1.1
  if (/createBusinessValidators/.test(code) && /\bas\s+FormItemRule\b/.test(code)) {
    findings.push({
      ruleId: 'vebk/no-redundant-validator-cast',
      severity: 'info',
      message: 'The "as FormItemRule" assertion on createBusinessValidators() rules is redundant in @vebk/ui >= 1.1.1.',
      recommendation:
        'Upgrade to @vebk/ui@^1.1.1 and pass validator rules directly into ProFormSchema.rules without type assertions.',
    })
  }

  const penalty = findings.reduce(
    (acc, item) => acc + (item.severity === 'error' ? 25 : item.severity === 'warning' ? 12 : 5),
    0,
  )
  const score = Math.max(0, 100 - penalty)
  const hasErrors = findings.some((f) => f.severity === 'error')

  return {
    score,
    passed: !hasErrors,
    summary:
      findings.length === 0
        ? 'No @vebk/* anti-patterns detected. Code follows enterprise guardrails.'
        : `Found ${findings.length} item(s): ${findings.filter((f) => f.severity === 'error').length} error(s), ${findings.filter((f) => f.severity === 'warning').length} warning(s), ${findings.filter((f) => f.severity === 'info').length} info.`,
    findings,
  }
}
