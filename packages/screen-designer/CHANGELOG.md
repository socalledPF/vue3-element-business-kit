# @vebk/screen-designer

## 1.0.1

### Patch Changes

- Full-repository code review security, SSR, cross-package contract, and tooling hardening:

  - `@vebk/ui`: Bound scientific-notation exponents and digit length in `@vebk/ui/utils` BigInt financial helpers; preserve PII desensitization in `ProDiff` clipboard JSON export; track active ancestor chains in `computeStructuredDiff` / `deepEqual` so DAG shared references are never dropped; re-slice static `:data` tables on initial `ProTable` `syncUrl` mount with aligned `defaultPageSize=20`; preserve schema defaults on partial external `ProForm` `v-model` mutations; expand `llms.txt` and `component-schema.json` with Phase 2/3 screen packages and `computeStructuredDiff`.
  - `@vebk/screen`: Replace module-level counter in `ScreenMapStage` with SSR-safe Vue 3.5 `useId()` and trigger mounted adapter updates on theme changes even when `:data` is omitted.
  - `@vebk/screen-geo`: Add unified `resolveGeoThemeTokens()` resolving `@vebk/screen` `ScreenThemeConfig.tokens` across all 4 geo adapters (`offline`, `echarts`, `amap`, `maplibre`), preserve `initialData` on theme-only updates, and replace raw `cssText` color interpolation in MapLibre markers with direct style property assignments.
  - `@vebk/screen-video`: Stop active `MediaStreamTrack` instances on WebRTC reconnect/teardown and flush hardware video decoder buffers via `releaseVideoElement()` across HLS, FLV, WebRTC, and native video adapters.
  - `@vebk/screen-designer`: Strip prototype-polluting keys (`__proto__`, `constructor`, `prototype`) in `clonePlainValue()` with validation warnings in `validateScreenSchema()`, skip redundant self-echo `v-model` JSON serialization, and prevent narrow node action buttons from wrapping.
  - `@vebk/create`: Escape HTML, Vue mustache syntax, and `<script>` breakouts for `projectName` interpolations and sync generated `@vebk/*` dependency versions.
  - `@vebk/mcp`: Safely JSON-escape generated scaffold field literals (including `<` for Vue `<script setup>`), expand tools/catalog/auditor to cover `@vebk/screen-geo`, `@vebk/screen-video`, `@vebk/screen-designer`, and `computeStructuredDiff`, and align `create_big_screen` theme presets.

- Updated dependencies
  - @vebk/screen@1.0.3
