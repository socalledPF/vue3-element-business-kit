# @vebk/ui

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
