# @vebk/ui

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
