import { computed, getCurrentInstance, onMounted, ref, watch } from 'vue'
import type { ComponentSize } from '@vebk/utils'
import { resolveMountTarget } from './context'
import type { VebkMountTarget } from './context'

export type VebkThemePresetKey =
  | 'default'
  | 'enterprise-indigo'
  | 'emerald'
  | 'amber'
  | 'crimson'

export type VebkThemeDensity = 'comfortable' | 'default' | 'compact'

export interface VebkThemePreset {
  key: VebkThemePresetKey
  name: string
  primaryColor: string
  radius: number
}

export const VEBK_THEME_PRESETS: Record<VebkThemePresetKey, VebkThemePreset> = {
  default: {
    key: 'default',
    name: 'Element 经典蓝',
    primaryColor: '#409eff',
    radius: 6,
  },
  'enterprise-indigo': {
    key: 'enterprise-indigo',
    name: '企服靛蓝',
    primaryColor: '#3b5bdb',
    radius: 6,
  },
  emerald: {
    key: 'emerald',
    name: '金融翡翠绿',
    primaryColor: '#0f9d58',
    radius: 6,
  },
  amber: {
    key: 'amber',
    name: '运营琥珀橙',
    primaryColor: '#d97706',
    radius: 6,
  },
  crimson: {
    key: 'crimson',
    name: '风控绯红',
    primaryColor: '#dc2626',
    radius: 4,
  },
}

const DENSITY_TOKENS: Record<VebkThemeDensity, Record<string, string>> = {
  compact: {
    '--vebk-spacing-xs': '2px',
    '--vebk-spacing-sm': '6px',
    '--vebk-spacing-md': '8px',
    '--vebk-spacing-lg': '12px',
    '--vebk-spacing-xl': '14px',
  },
  default: {
    '--vebk-spacing-xs': '4px',
    '--vebk-spacing-sm': '8px',
    '--vebk-spacing-md': '12px',
    '--vebk-spacing-lg': '16px',
    '--vebk-spacing-xl': '20px',
  },
  comfortable: {
    '--vebk-spacing-xs': '6px',
    '--vebk-spacing-sm': '10px',
    '--vebk-spacing-md': '16px',
    '--vebk-spacing-lg': '20px',
    '--vebk-spacing-xl': '24px',
  },
}

export interface VebkThemeState {
  preset: VebkThemePresetKey
  primaryColor: string
  density: VebkThemeDensity
  dark: boolean
  radius: number
}

export type VebkThemeTarget = VebkMountTarget

export interface ApplyThemeOptions {
  /**
   * Target element or ShadowRoot host to scope CSS variables and .dark class.
   * Defaults to document.documentElement; pass a sub-app root in qiankun/Wujie to prevent host pollution.
   */
  target?: VebkThemeTarget
}

export interface UseThemeOptions {
  initialPreset?: VebkThemePresetKey
  initialPrimaryColor?: string
  initialDensity?: VebkThemeDensity
  initialDark?: boolean
  initialRadius?: number
  persistenceKey?: string
  /**
   * Custom root element / selector / ShadowRoot for micro-frontend style isolation.
   */
  target?: VebkThemeTarget
  /**
   * When true, defers reading persisted theme from localStorage until onMounted() to avoid SSR hydration mismatches.
   */
  ssrSafe?: boolean
}

const HEX_COLOR_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

function parseHex(hex: string): [number, number, number] {
  const trimmed = hex.trim()
  const match = trimmed.match(HEX_COLOR_RE)
  const raw = match ? match[1] : '409eff'
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw
  const num = parseInt(full, 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  )
}

export function mixHexColor(baseHex: string, mixHex: string, ratio: number): string {
  const [r1, g1, b1] = parseHex(baseHex)
  const [r2, g2, b2] = parseHex(mixHex)
  const w = Math.max(0, Math.min(1, ratio))
  return toHex(r1 * (1 - w) + r2 * w, g1 * (1 - w) + g2 * w, b1 * (1 - w) + b2 * w)
}

function resolveThemeRootElement(target?: VebkThemeTarget): HTMLElement | null {
  if (typeof document === 'undefined') return null
  if (!target) return document.documentElement
  const resolved = resolveMountTarget(target)
  if (!resolved) return null
  if (typeof ShadowRoot !== 'undefined' && resolved instanceof ShadowRoot) {
    return resolved.host as HTMLElement
  }
  return resolved as HTMLElement
}

export function applyTheme(state: Partial<VebkThemeState>, options?: ApplyThemeOptions): void {
  const root = resolveThemeRootElement(options?.target)
  if (!root) return

  const dark =
    state.dark !== undefined ? Boolean(state.dark) : root.classList.contains('dark')
  if (state.dark !== undefined) {
    root.classList.toggle('dark', dark)
  }

  const primary =
    state.primaryColor ??
    (state.preset ? VEBK_THEME_PRESETS[state.preset]?.primaryColor : undefined) ??
    VEBK_THEME_PRESETS.default.primaryColor

  const lightBase = dark ? '#141414' : '#ffffff'
  const darkBase = dark ? '#ffffff' : '#000000'

  root.style.setProperty('--el-color-primary', primary)
  root.style.setProperty('--vebk-color-primary', primary)
  root.style.setProperty('--el-color-primary-light-3', mixHexColor(primary, lightBase, 0.3))
  root.style.setProperty('--el-color-primary-light-5', mixHexColor(primary, lightBase, 0.5))
  root.style.setProperty('--el-color-primary-light-7', mixHexColor(primary, lightBase, 0.7))
  root.style.setProperty('--el-color-primary-light-8', mixHexColor(primary, lightBase, 0.8))
  const light9 = mixHexColor(primary, lightBase, 0.9)
  root.style.setProperty('--el-color-primary-light-9', light9)
  root.style.setProperty('--vebk-color-primary-light-9', light9)
  root.style.setProperty('--el-color-primary-dark-2', mixHexColor(primary, darkBase, 0.2))

  if (state.density && DENSITY_TOKENS[state.density]) {
    Object.entries(DENSITY_TOKENS[state.density]).forEach(([token, val]) => {
      root.style.setProperty(token, val)
    })
  }

  if (typeof state.radius === 'number' && Number.isFinite(state.radius)) {
    const px = `${Math.max(0, state.radius)}px`
    root.style.setProperty('--vebk-radius-base', px)
    root.style.setProperty('--el-border-radius-base', px)
  }
}

export function useTheme(options: UseThemeOptions = {}) {
  const defaultPreset = VEBK_THEME_PRESETS[options.initialPreset ?? 'default']
  const storageKey = options.persistenceKey ? `vebk:theme:${options.persistenceKey}` : ''
  const hasComponentInstance = Boolean(getCurrentInstance())

  const readSavedTheme = (): Partial<VebkThemeState> => {
    if (!storageKey || typeof window === 'undefined') return {}
    try {
      const raw = window.localStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Partial<VebkThemeState>
        }
      }
    } catch {
      // Ignore storage error
    }
    return {}
  }

  const saved: Partial<VebkThemeState> = options.ssrSafe ? {} : readSavedTheme()

  const preset = ref<VebkThemePresetKey>(saved.preset ?? defaultPreset.key)
  const primaryColor = ref<string>(
    saved.primaryColor ?? options.initialPrimaryColor ?? defaultPreset.primaryColor,
  )
  const density = ref<VebkThemeDensity>(saved.density ?? options.initialDensity ?? 'default')
  const dark = ref<boolean>(saved.dark ?? options.initialDark ?? false)
  const radius = ref<number>(saved.radius ?? options.initialRadius ?? defaultPreset.radius)

  const componentSize = computed<ComponentSize>(() => {
    if (density.value === 'compact') return 'small'
    if (density.value === 'comfortable') return 'large'
    return 'default'
  })

  function syncTheme() {
    const state: VebkThemeState = {
      preset: preset.value,
      primaryColor: primaryColor.value,
      density: density.value,
      dark: dark.value,
      radius: radius.value,
    }
    applyTheme(state, options.target ? { target: options.target } : undefined)
    if (storageKey && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(state))
      } catch {
        // Ignore storage error
      }
    }
  }

  function setPreset(nextPreset: VebkThemePresetKey) {
    const def = VEBK_THEME_PRESETS[nextPreset]
    if (!def) return
    preset.value = nextPreset
    primaryColor.value = def.primaryColor
    radius.value = def.radius
  }

  function setPrimaryColor(hex: string) {
    primaryColor.value = hex
  }

  function setDensity(next: VebkThemeDensity) {
    density.value = next
  }

  function setDark(next: boolean) {
    dark.value = next
  }

  function resetTheme() {
    preset.value = defaultPreset.key
    primaryColor.value = options.initialPrimaryColor ?? defaultPreset.primaryColor
    density.value = options.initialDensity ?? 'default'
    dark.value = options.initialDark ?? false
    radius.value = options.initialRadius ?? defaultPreset.radius
  }

  watch([preset, primaryColor, density, dark, radius], syncTheme, {
    immediate: !options.ssrSafe,
  })

  if (hasComponentInstance) {
    onMounted(() => {
      if (options.ssrSafe) {
        const hydrated = readSavedTheme()
        if (hydrated.preset) preset.value = hydrated.preset
        if (hydrated.primaryColor) primaryColor.value = hydrated.primaryColor
        if (hydrated.density) density.value = hydrated.density
        if (typeof hydrated.dark === 'boolean') dark.value = hydrated.dark
        if (typeof hydrated.radius === 'number') radius.value = hydrated.radius
      }
      syncTheme()
    })
  }

  return {
    preset,
    primaryColor,
    density,
    dark,
    radius,
    componentSize,
    presets: Object.values(VEBK_THEME_PRESETS),
    setPreset,
    setPrimaryColor,
    setDensity,
    setDark,
    resetTheme,
  }
}
