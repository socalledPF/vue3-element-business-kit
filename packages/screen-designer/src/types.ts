import type {
  ScreenDecorationProps,
  ScreenDecorationType,
  ScreenDecorationVariant,
  ScreenHeaderVariant,
  ScreenNodeSchema,
  ScreenPanelVariant,
  ScreenRendererProps,
  ScreenScaleMode,
  ScreenSchema,
  ScreenThemeKey,
  ScreenWidgetCategory,
  ScreenWidgetMeta,
  UseScreenDataOptions,
} from '@vebk/screen'

export type {
  ScreenDecorationProps,
  ScreenDecorationType,
  ScreenDecorationVariant,
  ScreenHeaderVariant,
  ScreenNodeSchema,
  ScreenPanelVariant,
  ScreenScaleMode,
  ScreenSchema,
  ScreenThemeKey,
  ScreenWidgetCategory,
  ScreenWidgetMeta,
  UseScreenDataOptions,
}

export type DesignerEChartsModule = ScreenRendererProps['echarts']

export type DesignerLayoutMode = 'grid' | 'canvas'

export type DesignerResizeHandle = 'se' | 'e' | 's' | 'w' | 'n' | 'nw' | 'ne' | 'sw'

export type DesignerAlignAction = 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom'

export type DesignerLayerAction = 'up' | 'down' | 'top' | 'bottom'

export interface DesignerRect {
  x: number
  y: number
  w: number
  h: number
  zIndex?: number
}

export interface DesignerSnapGuide {
  axis: 'x' | 'y'
  position: number
}

export interface DesignerPresetTemplate {
  id: string
  name: string
  description: string
  schema: ScreenSchema
}

export interface SchemaValidationResult {
  valid: boolean
  errors: string[]
  warnings: string[]
  schema?: ScreenSchema
}

export interface AddWidgetOptions {
  title?: string
  x?: number
  y?: number
  w?: number
  h?: number
  colSpan?: number
  rowSpan?: number
  props?: Record<string, any>
  panel?: boolean
  panelVariant?: ScreenPanelVariant
}

export interface UseScreenDesignerOptions {
  initialSchema?: ScreenSchema
  gridSnap?: number
  maxHistory?: number
  templates?: DesignerPresetTemplate[]
  /** Optional localStorage key enabling debounced local draft autosave & recovery */
  draftKey?: string
  onChange?: (schema: ScreenSchema) => void
}

export interface ScreenDesignerProps {
  modelValue?: ScreenSchema
  dataSources?: Record<string, UseScreenDataOptions<any>>
  echarts?: DesignerEChartsModule
  height?: string | number
  gridSnap?: number
  maxHistory?: number
  templates?: DesignerPresetTemplate[]
  /** Optional localStorage key enabling debounced local draft autosave & recovery */
  draftKey?: string
  demoMode?: boolean
  readonly?: boolean
}

export type SfcCodegenMode = 'renderer' | 'components'

export interface GenerateScreenSfcOptions {
  /** 'renderer' wraps <ScreenRenderer>; 'components' emits explicit <ScreenContainer>/<Screen*> Pro-Code tree */
  mode?: SfcCodegenMode
  /** Include '@vebk/screen/dist/index.css' (and '@vebk/charts/dist/index.css' when charts exist) imports */
  includeCssImports?: boolean
  /** Emit typed mock dataSource stubs for referenced node.dataSourceKey entries */
  includeMockDataSources?: boolean
}

export interface DesignerThemeTokenField {
  key: string
  label: string
}

export interface ScreenDesignerExpose {
  getSchema: () => ScreenSchema
  exportJson: (pretty?: boolean) => string
  importJson: (jsonText: string) => SchemaValidationResult
  generateSfc: (options?: GenerateScreenSfcOptions) => string
  exportThemeCss: (selector?: string) => string
  addWidget: (type: string, options?: AddWidgetOptions) => ScreenNodeSchema | null
  removeNode: (id: string) => boolean
  duplicateNode: (id: string) => ScreenNodeSchema | null
  selectNode: (id: string | null) => void
  selectNodes: (ids: string[]) => void
  groupSelectedNodes: () => string | null
  ungroupSelectedNodes: () => boolean
  toggleNodeLock: (id: string, nextLocked?: boolean) => boolean
  copySelectedNodes: () => number
  pasteNodes: () => ScreenNodeSchema[]
  restoreDraft: () => boolean
  clearDraft: () => void
  undo: () => boolean
  redo: () => boolean
  togglePreview: (next?: boolean) => void
}
