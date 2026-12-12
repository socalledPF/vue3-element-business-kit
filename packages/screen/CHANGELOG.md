# @vebk/screen

## 1.0.2

### Patch Changes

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

- Updated dependencies [b6ead89]
  - @vebk/charts@1.1.0

## 1.0.1

### Patch Changes

- Fix `.vebk-screen-container__stage` `flex: 1` overriding the inline `designHeight` before `transform: scale()` in `fit`, `stretch`, and `scroll-y` scale modes (keep `flex: 1` strictly scoped to `responsive` mode).
