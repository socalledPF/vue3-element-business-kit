# @vebk/ui

## 1.4.1

### Patch Changes

- Propagate host SFC `scopeId` to custom `render()` / imperative `content` VNodes across `ProFormField`, `ProTable`, `ProDescriptions`, `useProDialog`, and `useProDrawer`, and scope form control `width: 100%` rules in `ProSearch`/`ProForm` to direct children of `.el-form-item__content` with higher Element Plus date-editor specificity.

## 1.4.0

### Minor Changes

- Complete Next-Horizon Roadmap milestones (Phase 4A, Phase 4B, v1.6.0, AI-Native 3.0, and Phase 5 companion release):

  - `@vebk/ui@1.4.0`: Added `ProTable` multi-level grouped `children` headers, `columnDraggable` header and column-setting drag-reorder with unified `persistenceKey` persistence (order, fixed, widths, nested leaf widths, reset), and new zero-heavy-dep `ProQueryBuilder` nested AND/OR/NOT rule tree builder with prototype-safe AST helpers; updated `VebkScreenResolver` for `ScreenCarousel` and `ScreenTabStage`.
  - `@vebk/screen@1.2.0`: Added `ScreenCarousel` and `ScreenTabStage` multi-screen rotation/tab stages, `useScreenAlert` priority alert queue with default-muted opt-in voice broadcast, zero-heavy-dep HD screenshot/PDF export protocol (`exportScreenReport` / `useScreenExport`), 3 industry full-screen templates (`smart-energy`, `smart-manufacturing`, `financial-risk`), and `ScreenContainer`/`ScreenRenderer` `themeTokens` override support.
  - `@vebk/screen-designer@1.2.0`: Added canvas marquee multi-selection, grouping (`groupId`), locking (`locked`), copy/paste, batch alignment, X/Y pixel rulers, shortcuts overlay, dual-mode compilable Vue 3 SFC codegen (`generateScreenSfc`), visual `linkageDimension`/`dataSourceKey` controls, built-in Screen Theme Studio with WCAG contrast checks, `draftKey` local draft persistence, and 3 industry template presets.
  - `@vebk/mcp@1.1.0`: Added read-only `vebk_generate_screen_schema` and `vebk_validate_screen_schema` MCP tools (8 tools total), `@vebk/screen-3d` catalog support, Skills sync, real stdio CLI verification, and a 15-task evaluation suite.
  - `@vebk/create@1.0.3`: Synced scaffold dependency versions to `@vebk/ui@^1.4.0` and `@vebk/screen@^1.2.0`.
  - Companion initial package release: `@vebk/screen-3d@1.0.0` (Three.js / `@tresjs/core` optional `peerDependencies`, `ScreenStageAdapter` 3D digital-twin stage, anti-scale 3D-to-2D hotspot projection, deep WebGL resource disposal, offline wireframe fallback, and dev-mode WS/SSE gap-backfill/replay debugger).

## 1.3.2

### Patch Changes

- Add pure-SVG vector header/panel borders, ScreenDecoration component, opt-in animated switch, and ScreenDesigner sync:

  - `@vebk/screen`: Add 6 new `ScreenHeader` vector borders (`cyber-wing`, `arc-horizon`, `mecha-bracket`, `command-ribbon`, `pulse-wave`, `holo-crest`), 6 new `ScreenPanel` vector borders (`chamfer-hud`, `title-notch`, `scan-beam`, `cyber-corners`, `grid-blueprint`, `executive-ridge`), new `ScreenDecoration` component (6 atomic families: `section-title`, `divider`, `hud-reticle`, `accent-strip`, `kpi-pedestal`, `status-badge`), opt-in `animated` switch (default `false`, respects `prefers-reduced-motion`), `--vebk-screen-border-strong` / `--vebk-screen-accent-2` theme tokens, and `ScreenRenderer` schema-level `panelVariant` / `animated` propagation.
  - `@vebk/screen-designer`: Sync all 9 header & 9 panel border selectors (screen default + node override), opt-in `animated` toggle, `decoration` palette category & quick inspector, schema validation/serialization, and new `hud-command` preset template.
  - `@vebk/ui`: Register `ScreenDecoration` in `VebkScreenResolver` and refresh AI-Native `llms.txt` / `component-schema.json`.
  - `@vebk/mcp`: Refresh bundled component catalog metadata (`llms.txt` & `component-schema.json`).
  - `@vebk/create`: Align scaffolded template dependencies to `@vebk/ui@^1.3.2` and `@vebk/screen@^1.1.0`.

## 1.3.1

### Patch Changes

- Full-repository code review security, SSR, cross-package contract, and tooling hardening:

  - `@vebk/ui`: Bound scientific-notation exponents and digit length in `@vebk/ui/utils` BigInt financial helpers; preserve PII desensitization in `ProDiff` clipboard JSON export; track active ancestor chains in `computeStructuredDiff` / `deepEqual` so DAG shared references are never dropped; re-slice static `:data` tables on initial `ProTable` `syncUrl` mount with aligned `defaultPageSize=20`; preserve schema defaults on partial external `ProForm` `v-model` mutations; expand `llms.txt` and `component-schema.json` with Phase 2/3 screen packages and `computeStructuredDiff`.
  - `@vebk/screen`: Replace module-level counter in `ScreenMapStage` with SSR-safe Vue 3.5 `useId()` and trigger mounted adapter updates on theme changes even when `:data` is omitted.
  - `@vebk/screen-geo`: Add unified `resolveGeoThemeTokens()` resolving `@vebk/screen` `ScreenThemeConfig.tokens` across all 4 geo adapters (`offline`, `echarts`, `amap`, `maplibre`), preserve `initialData` on theme-only updates, and replace raw `cssText` color interpolation in MapLibre markers with direct style property assignments.
  - `@vebk/screen-video`: Stop active `MediaStreamTrack` instances on WebRTC reconnect/teardown and flush hardware video decoder buffers via `releaseVideoElement()` across HLS, FLV, WebRTC, and native video adapters.
  - `@vebk/screen-designer`: Strip prototype-polluting keys (`__proto__`, `constructor`, `prototype`) in `clonePlainValue()` with validation warnings in `validateScreenSchema()`, skip redundant self-echo `v-model` JSON serialization, and prevent narrow node action buttons from wrapping.
  - `@vebk/create`: Escape HTML, Vue mustache syntax, and `<script>` breakouts for `projectName` interpolations and sync generated `@vebk/*` dependency versions.
  - `@vebk/mcp`: Safely JSON-escape generated scaffold field literals (including `<` for Vue `<script setup>`), expand tools/catalog/auditor to cover `@vebk/screen-geo`, `@vebk/screen-video`, `@vebk/screen-designer`, and `computeStructuredDiff`, and align `create_big_screen` theme presets.

## 1.3.0

### Minor Changes

- 08241d2: feat(components): deliver v1.5.0 ProTimeline, ProDiff, ProTable resize persistence & syncUrl, and ProUpload chunked/compress pipeline

  - **New enterprise workflow & data components**:
    - Add `ProTimeline` (approval flow & audit log timeline with status filters, actor metadata, safe attachment links, collapsible detail payload, reverse ordering, and `maxVisible` expansion).
    - Add `ProDiff` & `computeStructuredDiff` (schema-formatted or recursive deep JSON diff viewer with split/inline toggle, `onlyChanged` filter, summary stats, desensitization, and one-click JSON diff copy).
    - Register `ProTimeline` and `ProDiff` in `VebkResolver`, Volar `global.d.ts`, `llms.txt`, `component-schema.json`, and `@vebk/mcp`.
  - **`ProTable` enhancements**:
    - Add `columnResizable` + `@header-dragend` width persistence into `persistenceKey` `localStorage` (reset cleanly by column reset) and `@column-resize` event.
    - Add SSR-safe `syncUrl` (`boolean | ProTableSyncUrlConfig`) powered by `parseQuery` / `stringifyQuery` to restore and sync search params, pagination, and sort state while preserving unrelated URL params and hash.
  - **`ProUpload` big-file & media pipeline**:
    - Add standard zero-dep `chunked` upload protocol (`chunkSize`, `threshold`, `concurrency`, `retries`, `getFileId`, `checkUploaded` for instant/resumable upload, `uploadChunk`, `mergeChunks`, and `AbortController` cleanup).
    - Add `compressImage` client-side image compression hook & zero-dep Canvas 2D compressor running before `maxSize` validation.
  - **Build optimization**:
    - Properly minify `@vebk/ui/dist/index.full.mjs` via `esbuild` (`transformWithEsbuild`) so CDN/full ESM bundle drops to ~53.4 kB gzip while preserving all exports and all 9 gzip budgets.

## 1.2.0

### Minor Changes

- b6ead89: feat(runtime): Nuxt 3 SSR zero-hydration hardening and qiankun/Wujie/Shadow DOM micro-frontend compatibility

  - **Nuxt 3 / SSR zero-hydration hardening**:
    - Defer `localStorage` state hydration in `ProTable` (`persistenceKey`), `ProFilterViews`, and `useTheme({ ssrSafe: true })` to `onMounted`.
    - Defer component `useTable` initial `immediate` fetch to `onMounted` and skip unawaited SSR requests; guard `useScreenData` polling/WebSocket/SSE runtime on Node servers.
    - Set `:persistent="false"` on `ProTable` toolbar poppers/tooltips and `ProFilterViews` popover to avoid hidden SSR popper bloat.
  - **Micro-frontend (`qiankun` / `Wujie` / Shadow DOM) isolation**:
    - Add scoped `target` option to `useTheme()` and `applyTheme()` (supporting selectors, `HTMLElement`, and `ShadowRoot`) plus `:host` / `[data-vebk-scope]` CSS variables in `@vebk/theme`.
    - Add `ProConfigProvider.overlay` (`appendTo` / `appendToBody`), `ProDialog` / `ProDrawer` `appendTo`, `resolveMountTarget()`, and automatic `ShadowRoot` detection in `useProDialog()` / `useProDrawer()`.
    - Upgrade `ProChart` to initialize deterministically on SSR and observe scoped `[data-vebk-scope]` / `[data-qiankun]` / `ShadowRoot.host` dark mode mutations.
  - **Visual regression & AI schema sync**:
    - Add `e2e/visual-regression.spec.ts` (`pnpm test:visual` / `pnpm test:visual:update`) and sync `@vebk/mcp` bundled catalog with the new v1.4 APIs.

## 1.1.1

### Patch Changes

- Widen `BusinessFormRule.validator` parameter types in `@vebk/ui/utils` so rules returned by `createBusinessValidators()` and `create*Rule()` assign directly to Element Plus `FormItemRule` under `strictFunctionTypes`.

## 1.1.0

### Minor Changes

- Add the tree-shakeable `@vebk/ui/utils` enterprise business utility subpath (`tree`, `validators`, `file`, `finance`, `storage` / `query`) and upgrade `ProTable` summary calculations to exact `BigInt`-scaled `safeSum` arithmetic to prevent floating-point drift.
