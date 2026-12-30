import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

export type AiCatalogPackageName =
  | '@vebk/ui'
  | '@vebk/charts'
  | '@vebk/screen'
  | '@vebk/screen-geo'
  | '@vebk/screen-video'
  | '@vebk/screen-3d'
  | '@vebk/screen-designer'

export interface ComponentSchemaCatalogEntry {
  name: string
  package: AiCatalogPackageName
  category: string
  summary: string
  keyProps: string[]
  keySlots?: string[]
  keyExpose?: string[]
}

export const COMPONENT_CATALOG: ComponentSchemaCatalogEntry[] = [
  {
    name: 'ProConfigProvider',
    package: '@vebk/ui',
    category: 'Foundation',
    summary: 'Global & nested config context for locale, table protocol, dict cache, permission, upload adapter, and micro-frontend overlay container.',
    keyProps: ['locale', 'elLocale', 'size', 'emptyText', 'table', 'dict', 'permission', 'upload', 'overlay'],
  },
  {
    name: 'ProTable',
    package: '@vebk/ui',
    category: 'CRUD Data',
    summary: 'All-in-one enterprise CRUD table combining ProSearch, ProFilterViews, toolbar (refresh/density/column settings/fullscreen/export), inline editing, expand/tree, summary row, nested children multi-level grouped headers, columnDraggable header drag-reorder, columnResizable width persistence, URL query sync (syncUrl), and ElTableV2 virtual scrolling.',
    keyProps: ['columns', 'request', 'data', 'rowKey', 'pagination', 'selection', 'reserveSelection', 'showExpand', 'editable', 'showSummary', 'exportable', 'exportConfig', 'filterViews', 'virtual', 'virtualHeight', 'persistenceKey', 'columnResizable', 'columnDraggable', 'syncUrl'],
    keySlots: ['toolbar-left', 'toolbar-right', 'selection-actions', 'expand', 'cell-<prop>', 'header-<prop>'],
    keyExpose: ['refresh', 'reload', 'reset', 'startEdit', 'saveEdit', 'cancelEdit', 'exportData', 'reorderColumns', 'resetColumnSettings', 'getSelectionRows', 'clearSelection'],
  },
  {
    name: 'ProSearch',
    package: '@vebk/ui',
    category: 'CRUD Data',
    summary: 'Container-width responsive (ResizeObserver + CSS Grid) query bar with auto-collapse rows and inline/new-line right-aligned action buttons.',
    keyProps: ['schemas', 'columns', 'responsive', 'minColumnWidth', 'collapsedRows', 'defaultVisibleCount', 'actionPosition', 'card'],
    keyExpose: ['search', 'reset', 'getValues', 'setValues', 'toggleCollapsed', 'activeColumns'],
  },
  {
    name: 'ProForm',
    package: '@vebk/ui',
    category: 'Data Entry',
    summary: 'Schema-driven enterprise form (also exported as SchemaForm) with 20+ field valueTypes, dynamic hidden/disabled/required, async dependencies, field-level permission, readonly desensitize, transform, ProFormList, and draftKey persistence.',
    keyProps: ['schemas', 'modelValue', 'initialValues', 'columns', 'labelWidth', 'labelPosition', 'labelOverflow', 'readonly', 'draftKey', 'draftStorage', 'showFooter'],
    keySlots: ['field-<prop>', 'footer'],
    keyExpose: ['validate', 'resetFields', 'getFieldsValue', 'setFieldsValue', 'saveDraft', 'restoreDraft', 'clearDraft'],
  },
  {
    name: 'ProFormList',
    package: '@vebk/ui',
    category: 'Data Entry',
    summary: 'Dynamic repeatable array sub-form supporting add, duplicate, reorder, remove, min/max bounds, and nested ElForm validation.',
    keyProps: ['modelValue', 'propPrefix', 'schemas', 'columns', 'min', 'max', 'copyable', 'sortable', 'creatorButtonText'],
    keyExpose: ['add', 'copy', 'remove', 'move'],
  },
  {
    name: 'ProSelect',
    package: '@vebk/ui',
    category: 'Data Entry',
    summary: 'Enhanced selector with debounced remote search, pagination load-more, cross-page label backfill (resolveSelected), fieldNames, dictType, and ElSelectV2 virtual mode.',
    keyProps: ['modelValue', 'request', 'resolveSelected', 'options', 'dictType', 'fieldNames', 'multiple', 'virtual', 'pageSize'],
    keyExpose: ['refresh', 'loadMore', 'options', 'hasMore'],
  },
  {
    name: 'ProStepForm',
    package: '@vebk/ui',
    category: 'Workflow',
    summary: 'Multi-step wizard form validating active step before advancing, preserving state across steps, and submitting merged values.',
    keyProps: ['steps', 'modelValue', 'initialValues', 'current', 'clickable', 'onStepChange', 'onFinish'],
    keyExpose: ['next', 'prev', 'goTo', 'submit', 'reset', 'getFieldsValue'],
  },
  {
    name: 'ProTabForm',
    package: '@vebk/ui',
    category: 'Workflow',
    summary: 'Multi-tab form with cross-tab validation, per-tab error count badges, and automatic navigation to the first invalid tab.',
    keyProps: ['tabs', 'modelValue', 'initialValues', 'activeTab', 'type', 'showFooter', 'onSubmit'],
    keyExpose: ['validate', 'resetFields', 'getFieldsValue', 'setFieldsValue', 'tabErrors'],
  },
  {
    name: 'ProImport',
    package: '@vebk/ui',
    category: 'Workflow',
    summary: '3-step batch import wizard (CSV template download & upload, row-level + async validation preview, batch confirm) in inline or dialog mode with pluggable Excel parseFile adapter.',
    keyProps: ['columns', 'mode', 'modelValue', 'allowPartialImport', 'parseFile', 'validateRows', 'onImport'],
    keyExpose: ['downloadTemplate', 'parseText', 'confirmImport', 'reset', 'parsedRows'],
  },
  {
    name: 'ProPageLayout',
    package: '@vebk/ui',
    category: 'Layout',
    summary: 'Standard enterprise page shell with breadcrumbs, back button, title/subtitle, header tabs with badges, extra actions, and sticky footer bar.',
    keyProps: ['title', 'subtitle', 'breadcrumbs', 'showBack', 'tabs', 'activeTab', 'stickyFooter', 'maxWidth'],
    keySlots: ['title', 'tags', 'extra', 'default', 'footer'],
  },
  {
    name: 'ProSplitLayout',
    package: '@vebk/ui',
    category: 'Layout',
    summary: 'Master-detail / left-tree right-table split container with drag resize, collapsible left pane, and mobile vertical stacking.',
    keyProps: ['leftTitle', 'leftWidth', 'minLeftWidth', 'maxLeftWidth', 'collapsible', 'resizable'],
    keySlots: ['left-header', 'left-extra', 'left', 'default'],
    keyExpose: ['collapsed', 'toggleCollapse', 'leftWidth'],
  },
  {
    name: 'ProFilterViews',
    package: '@vebk/ui',
    category: 'CRUD Data',
    summary: 'Preset and user-saved filter views with localStorage persistence or server callbacks.',
    keyProps: ['modelValue', 'presetViews', 'currentParams', 'persistenceKey', 'savable', 'onSaveView', 'onDeleteView'],
    keyExpose: ['views', 'selectView', 'saveCurrentView', 'deleteView'],
  },
  {
    name: 'ProDialog',
    package: '@vebk/ui',
    category: 'Overlay',
    summary: 'Business dialog with built-in ProForm validation, async onConfirm loading lock, fullscreen toggle, scoped appendTo mounting, plus imperative openProDialog / useProDialog.',
    keyProps: ['modelValue', 'title', 'subtitle', 'width', 'formSchemas', 'initialValues', 'onConfirm', 'showFullscreen', 'appendTo'],
  },
  {
    name: 'ProDrawer',
    package: '@vebk/ui',
    category: 'Overlay',
    summary: 'Business drawer with built-in ProForm validation, async onConfirm loading lock, scoped appendTo mounting, plus imperative openProDrawer / useProDrawer.',
    keyProps: ['modelValue', 'title', 'subtitle', 'size', 'direction', 'formSchemas', 'initialValues', 'onConfirm', 'appendTo'],
  },
  {
    name: 'ProDescriptions',
    package: '@vebk/ui',
    category: 'Data Display',
    summary: 'Schema-driven detail descriptions sharing money/date/dict formatting, desensitize reveal toggle, and one-click copy.',
    keyProps: ['data', 'items', 'title', 'column', 'border', 'card'],
  },
  {
    name: 'ProDictTag',
    package: '@vebk/ui',
    category: 'Data Display',
    summary: 'Dictionary status renderer backed by global useDict cache & request deduplication (tag / dot / text modes).',
    keyProps: ['value', 'dictType', 'options', 'mode', 'effect', 'separator'],
  },
  {
    name: 'ProActionBar',
    package: '@vebk/ui',
    category: 'Data Display',
    summary: 'Row/toolbar action bar with automatic permission filtering, maxVisible overflow dropdown, popconfirm/messagebox confirmation, and async click loading lock.',
    keyProps: ['actions', 'row', 'index', 'maxVisible', 'mode', 'divider'],
  },
  {
    name: 'ProUpload',
    package: '@vebk/ui',
    category: 'Data Entry',
    summary: 'Enhanced ElUpload supporting list/urls/string v-model formats, accept/maxSize/limit validation, drag/avatar/picture-card modes, ElImageViewer preview, standard chunked/resumable upload adapter protocol, and client-side image compression hook.',
    keyProps: ['modelValue', 'valueFormat', 'listType', 'accept', 'maxSize', 'limit', 'readonly', 'request', 'chunked', 'compressImage'],
  },
  {
    name: 'ProTimeline',
    package: '@vebk/ui',
    category: 'Workflow',
    summary: 'Enterprise approval flow and audit log timeline with status filters, actor metadata, safe attachment links, collapsible detail payload, and maxVisible expansion.',
    keyProps: ['items', 'reverse', 'maxVisible', 'showFilter', 'statusLabels', 'dateFormat', 'card', 'compact', 'clickable'],
    keySlots: ['dot', 'item', 'extra', 'detail', 'empty'],
    keyExpose: ['expanded', 'activeStatus', 'toggleExpand'],
  },
  {
    name: 'ProDiff',
    package: '@vebk/ui',
    category: 'Data Display',
    summary: 'Structured JSON and form-field diff viewer supporting schema-driven formatting/desensitization or recursive deep diff, split/inline view switching, onlyChanged filtering, and one-click JSON diff copy.',
    keyProps: ['before', 'after', 'fields', 'mode', 'onlyChanged', 'showToolbar', 'showCopy', 'title', 'beforeTitle', 'afterTitle', 'ignoreKeys', 'maxDepth'],
    keySlots: ['toolbar-extra', 'value'],
    keyExpose: ['entries', 'stats', 'copyDiffJson'],
  },
  {
    name: 'ProQueryBuilder',
    package: '@vebk/ui',
    category: 'CRUD Data',
    summary: 'Zero-heavy-dep visual AND/OR/NOT nested rule tree query builder with configurable maxDepth, adaptive field editors (text/number/select/dict/date/datetime/boolean), prototype-safe AST normalization, local evaluation, and direct ProTable / ProFilterViews param flattening.',
    keyProps: ['modelValue', 'fields', 'maxDepth', 'allowNot', 'size', 'card', 'readonly', 'disabled', 'showFooter', 'showApply', 'showReset'],
    keySlots: ['footer'],
    keyExpose: ['getQuery', 'setQuery', 'reset', 'toQueryParams', 'countRules'],
  },
  {
    name: 'ProStatCard',
    package: '@vebk/charts',
    category: 'Analytics',
    summary: 'Enterprise KPI stat card with currency/percent/number formatting, semantic trend arrows, skeleton loading, and zero-dependency SVG sparklines (line/area/bar).',
    keyProps: ['title', 'value', 'valueType', 'trend', 'trendLabel', 'reverseTrendColor', 'sparkline', 'sparklineType', 'loading'],
  },
  {
    name: 'ProChart',
    package: '@vebk/charts',
    category: 'Analytics',
    summary: 'Responsive ECharts container with ResizeObserver auto-resize, html.dark automatic theme sync, empty/loading states, and PNG export.',
    keyProps: ['option', 'echarts', 'height', 'autoDarkTheme', 'autoResize', 'renderer', 'loading', 'empty'],
    keyExpose: ['getInstance', 'resize', 'setOption', 'exportImage'],
  },
  {
    name: 'ScreenContainer',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'Dual-mode big-screen stage (fit/fill/scroll-y/responsive) providing scale, theme, custom themeTokens overrides, linkage context and unscaled #backdrop/#overlay layers for GIS/3D.',
    keyProps: ['designWidth', 'designHeight', 'mode', 'theme', 'themeTokens', 'initialFilters', 'demoMode', 'height'],
    keySlots: ['backdrop', 'default', 'overlay'],
    keyExpose: ['toggleFullscreen', 'isFullscreen', 'scale', 'theme', 'linkage'],
  },
  {
    name: 'ScreenHeader',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'Big-screen top bar with 9 pure-SVG/CSS border variants (tech, bordered, minimal, cyber-wing, arc-horizon, mecha-bracket, command-ribbon, pulse-wave, holo-crest), opt-in animated motion toggle (default false), live digital clock, demo badge, wing slots, and fullscreen button.',
    keyProps: ['title', 'subtitle', 'variant', 'animated', 'showClock', 'showFullscreen', 'showDemoBadge'],
    keySlots: ['left', 'right'],
  },
  {
    name: 'ScreenGrid',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'Responsive 24-column CSS Grid stage layout container with configurable gap, rowHeight, and rowTemplate.',
    keyProps: ['columns', 'gap', 'rowHeight', 'rowTemplate'],
    keySlots: ['default'],
  },
  {
    name: 'ScreenPanel',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'Standard big-screen card shell with 9 pure-SVG/CSS frame variants (tech, glass, clean, chamfer-hud, title-notch, scan-beam, cyber-corners, grid-blueprint, executive-ridge), opt-in animated switch (default false), live/stale/demo status dot, timestamp, and local fullscreen zoom.',
    keyProps: ['title', 'subtitle', 'variant', 'animated', 'status', 'updatedAt', 'expandable', 'loading'],
    keySlots: ['extra', 'default'],
  },
  {
    name: 'ScreenNumberFlip',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'Smooth rAF-animated numeric counter with optional segmented digital flip-tile mode, prefix/suffix affixes, and locale grouping.',
    keyProps: ['value', 'duration', 'decimals', 'separator', 'prefix', 'suffix', 'tileMode'],
  },
  {
    name: 'ScreenMetricCard',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'KPI stat card combining ScreenNumberFlip rolling digits, trend arrow, SVG sparkline, and severity accent border.',
    keyProps: ['title', 'value', 'decimals', 'unit', 'trend', 'sparkline', 'severity', 'tileMode', 'clickable'],
  },
  {
    name: 'ScreenScrollBoard',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: '7x24 auto-scrolling alert & ranking feed with hover-pause, severity badges, and row drill-down click.',
    keyProps: ['columns', 'data', 'rowHeight', 'visibleRows', 'autoScroll', 'scrollInterval', 'pauseOnHover'],
  },
  {
    name: 'ScreenRankBar',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'Capsule progress ranking bar with Top-3 medal badges and built-in useScreenLinkage drill-down emission.',
    keyProps: ['items', 'max', 'unit', 'showRankBadge', 'clickable', 'linkageDimension'],
  },
  {
    name: 'ScreenChartCard',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'All-in-one big-screen chart card combining ScreenPanel (all 9 variants + opt-in animated), ProChart, useScreenData polling/stale fallback, theme palette sync, and drill linkage.',
    keyProps: ['title', 'variant', 'animated', 'option', 'buildOption', 'dataSource', 'echarts', 'height', 'linkageDimension'],
  },
  {
    name: 'ScreenMapStage',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'Zero-heavy-dep IOC GIS/3D stage adapter container with anti-scale coordinate context and interactive SVG node fallback.',
    keyProps: ['title', 'adapter', 'data', 'points', 'height', 'linkageDimension'],
  },
  {
    name: 'ScreenVideoWall',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'IOC multi-grid CCTV/WebRTC/HLS monitor wall supporting 1/4/9 split switching and pluggable ScreenVideoAdapter.',
    keyProps: ['streams', 'layout', 'adapter', 'muted', 'showLayoutSwitch'],
  },
  {
    name: 'ScreenDecoration',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'Zero-image pure-SVG/CSS big-screen atomic decoration component covering 6 families (section-title, divider, hud-reticle, accent-strip, kpi-pedestal, status-badge) with theme token sync and opt-in animated switch (default false).',
    keyProps: ['type', 'variant', 'title', 'subtitle', 'value', 'unit', 'animated'],
    keySlots: ['default', 'extra'],
  },
  {
    name: 'ScreenRenderer',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'Schema JSON declarative big-screen rendering engine backed by registerScreenWidget() registry, screen/node panelVariant & opt-in animated propagation, and #widget-<id> Pro-Code slot overrides.',
    keyProps: ['schema', 'dataSources', 'echarts', 'height', 'demoMode', 'showHeader'],
  },
  {
    name: 'ScreenCarousel',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'Multi-screen timed rotation stage supporting autoplay, hover/visibility auto-pause, keyboard & remote navigation (arrows/Home/End/Space/1-9), keepAlive, and automatic ScreenRenderer schema slides.',
    keyProps: ['slides', 'modelValue', 'autoplay', 'interval', 'loop', 'pauseOnHover', 'pauseWhenHidden', 'keyboard', 'globalKeyboard', 'keepAlive', 'showControls', 'showIndicators', 'showProgress', 'height', 'dataSources', 'echarts', 'demoMode'],
    keySlots: ['default', 'slide-<id>', 'controls'],
    keyExpose: ['activeIndex', 'activeSlide', 'isPaused', 'isPlaying', 'next', 'prev', 'goTo', 'pause', 'resume', 'togglePlay'],
  },
  {
    name: 'ScreenTabStage',
    package: '@vebk/screen',
    category: 'BigScreen',
    summary: 'Accessible multi-screen tab switcher stage (tech/pills/underline variants, top/bottom tab bar) with optional timed cruise rotation, keyboard/remote shortcuts, #extra action slot, and ScreenRenderer schema slides.',
    keyProps: ['slides', 'modelValue', 'title', 'variant', 'tabPosition', 'autoplay', 'interval', 'loop', 'pauseOnHover', 'pauseWhenHidden', 'keyboard', 'globalKeyboard', 'keepAlive', 'showPlayToggle', 'height', 'dataSources', 'echarts', 'demoMode'],
    keySlots: ['prefix', 'extra', 'default', 'slide-<id>'],
    keyExpose: ['activeIndex', 'activeSlide', 'isPaused', 'isPlaying', 'next', 'prev', 'goTo', 'pause', 'resume', 'togglePlay'],
  },
  {
    name: 'ScreenDesigner',
    package: '@vebk/screen-designer',
    category: 'BigScreen Studio',
    summary: 'Zero-heavy-dep visual low-code big-screen studio supporting grid/free-canvas drag, marquee multi-select, grouping, locking, pixel rulers, shortcuts, visual linkage/dataSource config, Screen Theme Studio, draftKey recovery, Vue 3 SFC codegen, and zero-edit ScreenSchema JSON round-trip.',
    keyProps: ['modelValue', 'height', 'templates', 'echarts', 'gridSnap', 'maxHistory', 'draftKey', 'demoMode', 'readonly'],
    keyExpose: ['getSchema', 'exportJson', 'importJson', 'generateSfc', 'exportThemeCss', 'addWidget', 'removeNode', 'groupSelectedNodes', 'ungroupSelectedNodes', 'toggleNodeLock', 'copySelectedNodes', 'pasteNodes', 'restoreDraft', 'clearDraft', 'undo', 'redo', 'togglePreview'],
  },
]

export const HOOKS_CATALOG = [
  { package: '@vebk/ui' as const, name: 'useGlobalConfig', summary: 'Reactive accessor for current ProConfigProvider global/nested configuration.' },
  { package: '@vebk/ui' as const, name: 'useRequest', summary: 'Async request state with race-condition protection, debounce, retry, and scope disposal.' },
  { package: '@vebk/ui' as const, name: 'useTable', summary: 'Headless table engine for pagination, sorting, search, custom field mapping, and static slicing.' },
  { package: '@vebk/ui' as const, name: 'useDict', summary: 'Cached dictionary loader with in-flight concurrent request deduplication.' },
  { package: '@vebk/ui' as const, name: 'usePermission', summary: 'Global permission checks (some/every) synced with ProConfigProvider and v-permission.' },
  { package: '@vebk/ui' as const, name: 'useModal', summary: 'Declarative modal visibility, payload, and confirm loading lock state.' },
  { package: '@vebk/ui' as const, name: 'useFormDraft', summary: 'Debounced localStorage/sessionStorage form draft persistence with TTL & restore.' },
  { package: '@vebk/ui' as const, name: 'useTheme', summary: 'Multi-brand Design Token theme preset, primary color ramp generator, density, dark mode, micro-frontend target scoping, and ssrSafe hydration hook.' },
  { package: '@vebk/ui' as const, name: 'useProDialog / useProDrawer', summary: 'Imperative modal/drawer launchers inheriting current Vue component provides & ProConfigProvider.' },
  { package: '@vebk/ui' as const, name: 'useLocale / useNamespace', summary: 'Reactive i18n translator (zhCn/en) and BEM class helper.' },
  { package: '@vebk/screen' as const, name: 'useScreenScale / useScreenTheme', summary: 'Big-screen dual-mode scaling (with anti-scale toCanvasPoint) and 3-preset enterprise screen theme tokens.' },
  { package: '@vebk/screen' as const, name: 'useScreenData / useScreenLinkage', summary: '7x24 big-screen realtime polling/WS/SSE runtime with stale-data preservation, demo fallback, and cross-widget drill linkage.' },
  { package: '@vebk/screen' as const, name: 'useScreenAlert', summary: 'Priority-aware 7x24 alert queue with deduplication window, optional auto-dismiss, sticky critical retention, and default-muted opt-in Web Speech broadcast.' },
  { package: '@vebk/screen' as const, name: 'useScreenExport / exportScreenReport', summary: 'Zero-heavy-dep HD screenshot & PDF report export adapter protocol (createDomCanvasExportAdapter / createPdfExportAdapter / createNativeSvgExportAdapter).' },
  { package: '@vebk/screen-designer' as const, name: 'useScreenDesigner', summary: 'Headless state engine for visual big-screen orchestration: undo/redo history, widget CRUD, magnetic alignment, layer ordering, grid/canvas conversion, and validated JSON import/export.' },
]

export const UTILS_CATALOG = [
  {
    package: '@vebk/ui/utils' as const,
    name: 'tree (listToTree / treeToList / filterTree / findTreePath / mapTree)',
    summary: 'Zero-dep O(n) tree construction, preorder/BFS flattening, ancestor-retaining search filter, path lookup, and immutable recursive mapping with cycle protection.',
  },
  {
    package: '@vebk/ui/utils' as const,
    name: 'validators (isChinesePhone / isChineseIdCard / isUnifiedSocialCreditCode / isBankCardLuhn / createBusinessValidators)',
    summary: 'Strict Chinese enterprise validators (GB 11643-1999 ID checksum, GB 32100-2015 credit code, Luhn bank card, ReDoS-safe email, password strength) and Element Plus FormItemRule factories.',
  },
  {
    package: '@vebk/ui/utils' as const,
    name: 'file (formatFileSize / parseContentDisposition / downloadBlob / downloadByUrl)',
    summary: 'Human-readable byte formatting, RFC 5987 Content-Disposition filename parsing with traversal sanitization, Blob downloads, and XSS-safe URL downloads.',
  },
  {
    package: '@vebk/ui/utils' as const,
    name: 'finance (safeAdd / safeSub / safeMul / safeDiv / safeSum / moneyToChinese / formatDuration / formatRelativeTime)',
    summary: 'Exact BigInt-scaled decimal arithmetic eliminating IEEE-754 float drift with bounded scientific exponent protection, standard Chinese financial uppercase currency, duration, and zh-cn/en relative time formatting.',
  },
  {
    package: '@vebk/ui/utils' as const,
    name: 'storage & query (createStorage / parseQuery / stringifyQuery)',
    summary: 'Namespaced WebStorage wrapper with TTL expiration & private-mode memory fallback, plus prototype-safe URL query parsing/serialization.',
  },
  {
    package: '@vebk/ui' as const,
    name: 'diff & query AST (computeStructuredDiff / createQueryGroup / evaluateQueryGroup / flattenQueryGroupToParams)',
    summary: 'Structured schema-driven & recursive object diff engine (DAG/cycle safe, PII desensitization) and prototype-safe nested AND/OR/NOT query AST evaluator & ProTable param flattener.',
  },
  {
    package: '@vebk/screen' as const,
    name: 'industry templates & export adapters (SCREEN_INDUSTRY_TEMPLATES / createIndustryScreenSchema / createDomCanvasExportAdapter / createPdfExportAdapter)',
    summary: '3 production full-screen templates (smart-energy, smart-manufacturing, financial-risk) with dual grid/canvas coordinates and zero-heavy-dep screenshot/PDF export adapters.',
  },
  {
    package: '@vebk/screen-geo' as const,
    name: 'geo adapters (createEChartsGeoAdapter / createMapLibreAdapter / createAMapAdapter / createOfflineGeoAdapter / createAntiScaleCoordinatePicker / resolveGeoThemeTokens)',
    summary: 'Pluggable IOC GIS & map stage adapters for ScreenMapStage with optional peerDependencies, anti-scale coordinate picking, unified ScreenThemeConfig token resolution, and offline SVG fallback.',
  },
  {
    package: '@vebk/screen-video' as const,
    name: 'video adapters (createAutoVideoAdapter / createHlsVideoAdapter / createFlvVideoAdapter / createWebRtcVideoAdapter / detectVideoProtocol / createReconnectScheduler)',
    summary: 'Pluggable IOC multi-protocol live stream adapters (HLS.js, flv.js, zero-dep WebRTC/WHEP, native HTML5) for ScreenVideoWall with exponential backoff reconnect and 7x24 track/decoder release.',
  },
  {
    package: '@vebk/screen-3d' as const,
    name: '3D stage adapters & stream debugger (createThreeStageAdapter / createOffline3dStageAdapter / project3dHotspots / disposeThreeResources / detectWebGLSupport / createStreamDebugger / mountStreamDebuggerOverlay)',
    summary: 'Zero-heavy-dep IOC Three.js/TresJS 3D digital-twin ScreenStageAdapter with anti-scale 3D-to-2D hotspot projection, camera presets, deep WebGL resource disposal, offline wireframe fallback, and dev-mode WS/SSE gap-backfill/replay stream debugger.',
  },
  {
    package: '@vebk/screen-designer' as const,
    name: 'schema protocol, SFC codegen & Theme Studio (validateScreenSchema / parseScreenSchema / serializeScreenSchema / generateScreenSfc / exportScreenThemeCss / computeContrastRatio / computeBatchAlignedRects)',
    summary: 'Prototype-safe ScreenSchema JSON validation/serialization, compilable Vue 3 SFC code generator (renderer & Pro-Code modes), WCAG Screen Theme Studio token utilities, and magnetic grid/canvas geometry helpers.',
  },
]

export const ANTI_PATTERNS = [
  'Do NOT manually assemble ElForm + ElTable + ElPagination for standard CRUD pages — use ProTable with unified columns (search + valueType + actions).',
  'Do NOT manually call openProDialog outside setup when relying on a nested ProConfigProvider — prefer useProDialog() / useProDrawer() to inherit ancestor provides.',
  'Do NOT import echarts inside @vebk/ui core — use @vebk/charts (ProStatCard for KPI sparklines without echarts; ProChart with echarts peerDependency).',
  'Do NOT import GIS/video adapters or ScreenDesigner from @vebk/ui or @vebk/screen — install @vebk/screen-geo, @vebk/screen-video, and @vebk/screen-designer independently.',
  'Do NOT pass untrusted external JSON directly into ScreenRenderer without validating via parseScreenSchema() / validateScreenSchema() from @vebk/screen-designer.',
  'Do NOT use viewport-only media queries for embedded search/filter bars — ProSearch already handles container-width responsiveness via ResizeObserver.',
  'Do NOT manually write CSV escaping or form draft localStorage glue — use ProTable exportable, ProImport, and ProForm draftKey / useFormDraft.',
  'In Nuxt 3 / SSR apps, provide Element Plus ID_INJECTION_KEY & ZINDEX_INJECTION_KEY and pass useTheme({ ssrSafe: true }) to avoid hydration mismatches.',
  'In qiankun / Wujie / Shadow DOM micro-frontends, isolate theme tokens with useTheme({ target }) and mount overlays inside the sub-app via ProConfigProvider :overlay="{ appendTo }".',
]

function buildLlmsTxt(): string {
  const uiHooks = HOOKS_CATALOG.filter((h) => h.package === '@vebk/ui')
  const screenHooks = HOOKS_CATALOG.filter(
    (h) => h.package === '@vebk/screen' || h.package === '@vebk/screen-designer',
  )

  const lines: string[] = [
    '# @vebk/* Enterprise Vue 3 Suite — LLM Component & Adapter Reference',
    '',
    '> Enterprise Vue 3 + TypeScript + Element Plus mid-office & 7x24 big-screen visualization ecosystem (8 published npm packages).',
    '> Core package: `@vebk/ui` (21 Pro* components including ProQueryBuilder, 10 headless hook families, computeStructuredDiff, v-permission directive, VebkResolver, @vebk/ui/utils).',
    '> Optional analytics package: `@vebk/charts` (ProStatCard + ProChart with optional `echarts` peerDependency).',
    '> Optional big-screen package: `@vebk/screen` (15 Screen* components including 9-variant ScreenHeader/ScreenPanel, ScreenDecoration, ScreenCarousel, ScreenTabStage, ScreenRenderer JSON engine, 3 industry templates + 6 realtime/scale/linkage/theme/alert/export hooks).',
    '> Optional IOC adapters & low-code studio: `@vebk/screen-geo` (ECharts Geo / MapLibre / AMap / Offline SVG), `@vebk/screen-video` (HLS / FLV / WebRTC / Auto router), `@vebk/screen-3d` (Three.js/TresJS 3D digital-twin stage + anti-scale hotspots + stream replay debugger), `@vebk/screen-designer` (ScreenDesigner + useScreenDesigner + ScreenSchema protocol).',
    '> Engineering tooling: `@vebk/create` (`pnpm create @vebk`) & `@vebk/mcp` (`npx -y @vebk/mcp`).',
    '',
    '## Quick Install & Global Setup',
    '',
    '```ts',
    "import ElementPlus from 'element-plus'",
    "import VebkUI from '@vebk/ui'",
    "import '@vebk/ui/dist/index.css'",
    "app.use(ElementPlus).use(VebkUI)",
    '```',
    '',
    'Wrap root layout with `<ProConfigProvider :dict="{ request }" :permission="{ hasPermission }" :table="{ ... }" :upload="{ request }" />`.',
    '',
    '## Components Catalog',
    '',
  ]

  for (const comp of COMPONENT_CATALOG) {
    lines.push(`### ${comp.name} (\`${comp.package}\` | ${comp.category})`)
    lines.push(comp.summary)
    lines.push(`- Props: \`${comp.keyProps.join('`, `')}\``)
    if (comp.keySlots?.length) lines.push(`- Slots: \`${comp.keySlots.join('`, `')}\``)
    if (comp.keyExpose?.length) lines.push(`- Expose: \`${comp.keyExpose.join('`, `')}\``)
    lines.push('')
  }

  lines.push('## Headless Business Hooks (`@vebk/ui`)')
  lines.push('')
  for (const hook of uiHooks) {
    lines.push(`- \`${hook.name}\`: ${hook.summary}`)
  }

  lines.push('')
  lines.push('## Big-Screen Runtime & Designer Hooks (`@vebk/screen` / `@vebk/screen-designer`)')
  lines.push('')
  for (const hook of screenHooks) {
    lines.push(`- \`${hook.name}\` (\`${hook.package}\`): ${hook.summary}`)
  }

  lines.push('')
  lines.push('## Enterprise Business Utilities & Screen Adapters')
  lines.push('')
  for (const util of UTILS_CATALOG) {
    lines.push(`- \`${util.name}\` (\`${util.package}\`): ${util.summary}`)
  }

  lines.push('')
  lines.push('## Anti-Patterns & Guardrails')
  lines.push('')
  for (const rule of ANTI_PATTERNS) {
    lines.push(`- ${rule}`)
  }

  lines.push('')
  lines.push('## Golden Recipe: Standard Enterprise CRUD Page')
  lines.push('')
  lines.push('```vue')
  lines.push('<script setup lang="ts">')
  lines.push("import { ref } from 'vue'")
  lines.push("import { ProTable, ProDrawer, ProDescriptions, useProDialog } from '@vebk/ui'")
  lines.push("import type { ProTableColumn, ProFormSchema } from '@vebk/ui'")
  lines.push('')
  lines.push('const tableRef = ref<InstanceType<typeof ProTable>>()')
  lines.push('const { open } = useProDialog()')
  lines.push('const columns: ProTableColumn[] = [')
  lines.push("  { prop: 'name', label: 'Name', search: true, editable: { required: true } },")
  lines.push("  { prop: 'status', label: 'Status', valueType: 'dict', dictType: 'user_status', dictMode: 'dot', search: true },")
  lines.push("  { prop: 'amount', label: 'Amount', valueType: 'money', summary: 'sum' },")
  lines.push("  { prop: 'actions', label: 'Actions', valueType: 'action', actions: (row, idx) => [")
  lines.push("    { key: 'edit', label: 'Edit', onClick: () => tableRef.value?.startEdit(row, idx) },")
  lines.push('  ] },')
  lines.push(']')
  lines.push('</script>')
  lines.push('```')
  lines.push('')

  return lines.join('\n')
}

export async function generateAiArtifacts(rootDir: string): Promise<void> {
  const uiDir = resolve(rootDir, 'packages/ui')
  const mcpDataDir = resolve(rootDir, 'packages/mcp/data')
  const docsPublicDir = resolve(rootDir, 'docs/public')
  await Promise.all([
    mkdir(docsPublicDir, { recursive: true }),
    mkdir(mcpDataDir, { recursive: true }),
  ])

  const uiPkg = JSON.parse(await readFile(resolve(uiDir, 'package.json'), 'utf8')) as {
    version?: string
  }
  const version = uiPkg.version ?? '1.0.0'

  const llmsTxt = buildLlmsTxt()
  const schemaJson = JSON.stringify(
    {
      name: '@vebk/ui',
      version,
      generatedAt: new Date().toISOString().slice(0, 10),
      packages: [
        '@vebk/ui',
        '@vebk/charts',
        '@vebk/screen',
        '@vebk/screen-geo',
        '@vebk/screen-video',
        '@vebk/screen-3d',
        '@vebk/screen-designer',
      ],
      components: COMPONENT_CATALOG,
      hooks: HOOKS_CATALOG,
      utils: UTILS_CATALOG,
      antiPatterns: ANTI_PATTERNS,
    },
    null,
    2,
  )

  await Promise.all([
    writeFile(resolve(uiDir, 'llms.txt'), llmsTxt, 'utf8'),
    writeFile(resolve(docsPublicDir, 'llms.txt'), llmsTxt, 'utf8'),
    writeFile(resolve(mcpDataDir, 'llms.txt'), llmsTxt, 'utf8'),
    writeFile(resolve(uiDir, 'component-schema.json'), `${schemaJson}\n`, 'utf8'),
    writeFile(resolve(mcpDataDir, 'component-schema.json'), `${schemaJson}\n`, 'utf8'),
  ])
}
