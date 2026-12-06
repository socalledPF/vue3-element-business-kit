# Changelog

All notable changes to `@vebk/ui`, `@vebk/charts`, and `@vebk/screen` are documented in this file.
This project adheres to [Semantic Versioning](https://semver.org/).

## [@vebk/ui 1.1.1] - 2026-12-06

### Fixed
- **`@vebk/ui/utils`**: Widened `BusinessFormRule.validator` parameter types (`rule: any, value: any`) so rules produced by `createBusinessValidators()` and `create*Rule()` are directly assignable to Element Plus `FormItemRule` under strict TypeScript (`strictFunctionTypes`), guarded by compile-time assertions in `tests/api-contract.spec.ts`.

## [@vebk/ui 1.1.0] - 2026-11-29

### Added
- **Business Utility Kit (`@vebk/ui/utils`)**: Added a zero-dependency, tree-shakeable ESM/CJS/DTS subpath (`6.92 kB` gzip) covering 5 enterprise admin modules:
  - **Tree (`tree`)**: `listToTree`, `treeToList`, `filterTree`, `findTreePath`, and `mapTree` with cycle protection and `MappedTreeNode` custom children typing.
  - **Validators (`validators`)**: `isChinesePhone`, `isChineseIdCard` (leap year & ISO 7064 MOD 11-2), `isUnifiedSocialCreditCode` (GB 32100 MOD 31), `isBankCardLuhn`, `isEmail`, `checkPasswordStrength`, Element Plus `FormItemRule` factories, and `createBusinessValidators`.
  - **File & Download (`file`)**: `formatFileSize`, `parseContentDisposition` (RFC 5987 + basename path-traversal sanitization), `downloadBlob`, and XSS-sanitized `downloadByUrl`.
  - **Finance & Formatting (`finance`)**: Exact `BigInt`-scaled `safeAdd` / `safeSub` / `safeMul` / `safeDiv` / `safeSum`, `moneyToChinese` (Chinese financial uppercase), `formatDuration`, and `formatRelativeTime`.
  - **Storage & Query (`storage` / `query`)**: Namespaced TTL `createStorage` with private-mode memory fallback, plus prototype-safe `parseQuery` and `stringifyQuery`.
- **Docs & AI Artifacts**: Added VitePress guide (`docs/guide/utils.md`), API contract assertions (`tests/api-contract.spec.ts`), and `@vebk/ui/utils` metadata in `llms.txt` & `component-schema.json`.

### Improved
- **`ProTable`**: Upgraded numeric summary aggregation (`sum` / `avg`) to use exact `safeSum` arithmetic, eliminating IEEE-754 floating-point drift on monetary columns.

## [@vebk/screen 1.0.1] - 2026-11-29

### Fixed
- **`@vebk/screen`**: Fixed `.vebk-screen-container__stage` using `flex: 1`, which overrode the inline `designHeight` prior to `transform: scale()` in `fit`, `stretch`, and `scroll-y` scale modes and left bottom whitespace; restricted `flex: 1` to `responsive` mode only.

## [1.0.0] - 2026-11-28 (GA)

### Big-Screen Visualization Suite (`@vebk/screen` Phase 1 MVP)
- Added independent optional package **`@vebk/screen`** (`v1.0.0`) with zero GIS/3D/Video core dependency bloat (ESM gzip `19.71 kB`, CSS `2.84 kB`):
  - **Runtime & Theme**: `useScreenScale` (4 scale modes + `toCanvasPoint` coordinate anti-scaling), `useScreenData` (HTTP polling + WS/SSE + visibility auto-pause + stale-data preservation on network failure + demo fallback), `useScreenLinkage` (global filters + drill-down bus), and `useScreenTheme` (`cyber-dark`, `ops-graphite`, `executive-light`).
  - **Components & IOC Adapters**: `ScreenContainer` (with unscaled `#backdrop` & `#overlay` layers), `ScreenHeader`, `ScreenGrid`, `ScreenPanel`, `ScreenNumberFlip`, `ScreenMetricCard`, `ScreenScrollBoard`, `ScreenRankBar`, `ScreenChartCard`, `ScreenMapStage` (`ScreenStageAdapter`), and `ScreenVideoWall` (`ScreenVideoAdapter`).
  - **Dual-Track Schema Engine**: `ScreenRenderer` + `registerScreenWidget()` registry (`grid` / `canvas` layout modes + `#widget-<id>` Pro-Code slot overrides), `VebkScreenResolver`, `skills/vebk-screen/SKILL.md`, and 3-scenario Playground showcase (BI Command Center, 7x24 Ops Monitoring, IOC Smart Park).
- Enhanced `ProForm` with configurable `labelOverflow` (`'wrap' | 'ellipsis'`) compact balanced 2-line fallback and auto overflow tooltip.
- Fixed `ProChart` async concurrent initialization race condition and `ScreenVideoWall` layout-switch stream re-attach prevention.

### Highlights & Production Stability Contract
- **Frozen Public API Contract**: Locked all 18 `@vebk/ui` components, 9 headless hooks, `v-permission`, `VebkResolver`, and `@vebk/charts` (`ProStatCard`, `ProChart`, `VebkChartsResolver`, unified `{ version, install }` plugin signature) under automated contract test `tests/api-contract.spec.ts`.
- **A11y Keyboard & WAI-ARIA Audit**:
  - `ProSplitLayout`: keyboard divider resizing (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `role="separator"`, `aria-valuenow/min/max`, and `aria-expanded` on collapse toggle.
  - `ProFilterViews`: `role="group"`, `aria-pressed`, and `Space`/`Enter` keyboard selection.
  - `ProStatCard`: `role="button"`, `tabindex="0"`, and `Enter`/`Space` activation when `clickable`.
  - `ProImport`, `ProTable`, `ProValueDisplay`, and `ProChart`: complete keyboard focus triggers and semantic ARIA attributes.
- **Quality & Performance Hardening**:
  - Raised Vitest core coverage gate from `80%` to **`85%`** (`statements` & `lines`).
  - Added reproducible performance benchmark suite (`pnpm bench` / `scripts/benchmark.mjs`).
  - Added Element Plus compatibility matrix job (`2.8.8` / `2.9.5` / `latest`) in `.github/workflows/ci.yml`.
- **Migration Tooling**:
  - Added zero-dependency `v0.x -> v1.0` Codemod CLI (`pnpm codemod:v1` / `scripts/codemod-v1.mjs`) with dry-run & `--write` modes.
  - Marked legacy `SchemaForm` alias `@deprecated` (kept compatible throughout `v1.x`).
  - Published [v0.x → v1.0 Migration Guide](docs/guide/migration-v1.md).

## [0.4.0] - 2026-11-28

- Added independent optional package **`@vebk/charts`** (`ProStatCard` with zero-dep SVG sparklines, `ProChart` with `ResizeObserver` + `html.dark` auto-sync, optional `echarts` peerDependency) and `VebkChartsResolver`.
- Added `ProTable` 10,000+ row virtual scrolling mode (`virtual`, `virtualHeight`, `rowHeight` via `ElTableV2`).
- Added multi-brand Design Token theme preset system (`useTheme`, `applyTheme`, `VEBK_THEME_PRESETS`, `mixHexColor`).
- Added AI-Native build artifacts (`packages/ui/llms.txt`, `docs/public/llms.txt`, `packages/ui/component-schema.json`) and Coding Agent Skill (`skills/vebk-ui/SKILL.md`).

## [0.3.0] - 2026-11-28

- Added `ProSelect`, `ProPageLayout`, `ProSplitLayout`, `ProFilterViews` (integrated into `ProTable`), `ProStepForm`, `ProTabForm`, and `ProImport` (with RFC-4180 CSV parser).
- Added private registry publishing guide (`docs/guide/private-registry.md`).

## [0.2.0] - 2026-11-28

- Added Playwright 5-viewport E2E regression suite, 80% coverage threshold, and gzip bundle size budgets.
- Enhanced `ProTable` with inline editing, expand/tree sub-rows, cross-page `reserveSelection`, column summary rows, and pluggable UTF-8 BOM CSV export.
- Enhanced `ProForm` with `ProFormList`, field-level `permission`, readonly `desensitize`, and `useFormDraft`.

## [0.1.0] - 2026-11-28

- Initial pnpm Monorepo foundation with 10 core `Pro*` components, 8 headless hooks, `v-permission`, container-responsive `ProSearch`, dual ESM/CJS/UMD/CSS/`.d.ts`/Volar build, `VebkResolver`, VitePress interactive docs, and Playground.
