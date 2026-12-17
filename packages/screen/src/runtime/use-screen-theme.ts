import type { ComputedRef, InjectionKey, Ref } from 'vue'
import { computed, getCurrentInstance, inject, provide, ref } from 'vue'

export type ScreenThemeKey = 'cyber-dark' | 'ops-graphite' | 'executive-light'

export interface ScreenThemeConfig {
  key: ScreenThemeKey
  name: string
  isDark: boolean
  chartColors: string[]
  tokens: Record<string, string>
}

export const VEBK_SCREEN_THEMES: Record<ScreenThemeKey, ScreenThemeConfig> = {
  'cyber-dark': {
    key: 'cyber-dark',
    name: '科技深海暗夜',
    isDark: true,
    chartColors: ['#00e5ff', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ec4899'],
    tokens: {
      '--vebk-screen-bg': '#050b18',
      '--vebk-screen-bg-radial': 'radial-gradient(circle at 50% 0%, #10254a 0%, #050b18 68%)',
      '--vebk-screen-surface': 'rgb(11 24 49 / 82%)',
      '--vebk-screen-surface-elevated': 'rgb(15 34 68 / 92%)',
      '--vebk-screen-border': 'rgb(56 189 248 / 28%)',
      '--vebk-screen-border-strong': 'rgb(0 229 255 / 66%)',
      '--vebk-screen-accent': '#00e5ff',
      '--vebk-screen-accent-2': '#3b82f6',
      '--vebk-screen-accent-soft': 'rgb(0 229 255 / 14%)',
      '--vebk-screen-text': '#e6f1ff',
      '--vebk-screen-text-muted': '#8ba3c7',
      '--vebk-screen-grid-line': 'rgb(56 189 248 / 7%)',
      '--vebk-screen-success': '#22c55e',
      '--vebk-screen-warning': '#f59e0b',
      '--vebk-screen-danger': '#ef4444',
    },
  },
  'ops-graphite': {
    key: 'ops-graphite',
    name: '运维石墨高对比',
    isDark: true,
    chartColors: ['#10b981', '#38bdf8', '#f59e0b', '#f43f5e', '#818cf8', '#2dd4bf'],
    tokens: {
      '--vebk-screen-bg': '#0d1117',
      '--vebk-screen-bg-radial': 'radial-gradient(circle at 50% 0%, #161b22 0%, #0d1117 70%)',
      '--vebk-screen-surface': 'rgb(22 27 34 / 92%)',
      '--vebk-screen-surface-elevated': 'rgb(30 37 46 / 96%)',
      '--vebk-screen-border': 'rgb(139 148 158 / 26%)',
      '--vebk-screen-border-strong': 'rgb(16 185 129 / 68%)',
      '--vebk-screen-accent': '#10b981',
      '--vebk-screen-accent-2': '#38bdf8',
      '--vebk-screen-accent-soft': 'rgb(16 185 129 / 15%)',
      '--vebk-screen-text': '#f0f6fc',
      '--vebk-screen-text-muted': '#8b949e',
      '--vebk-screen-grid-line': 'rgb(139 148 158 / 6%)',
      '--vebk-screen-success': '#2ea043',
      '--vebk-screen-warning': '#d29922',
      '--vebk-screen-danger': '#f85149',
    },
  },
  'executive-light': {
    key: 'executive-light',
    name: '政企极简亮色',
    isDark: false,
    chartColors: ['#2563eb', '#0f9d58', '#d97706', '#dc2626', '#7c3aed', '#0891b2'],
    tokens: {
      '--vebk-screen-bg': '#f1f5f9',
      '--vebk-screen-bg-radial': 'radial-gradient(circle at 50% 0%, #ffffff 0%, #e2e8f0 90%)',
      '--vebk-screen-surface': 'rgb(255 255 255 / 92%)',
      '--vebk-screen-surface-elevated': '#ffffff',
      '--vebk-screen-border': 'rgb(148 163 184 / 36%)',
      '--vebk-screen-border-strong': 'rgb(37 99 235 / 58%)',
      '--vebk-screen-accent': '#2563eb',
      '--vebk-screen-accent-2': '#0891b2',
      '--vebk-screen-accent-soft': 'rgb(37 99 235 / 10%)',
      '--vebk-screen-text': '#0f172a',
      '--vebk-screen-text-muted': '#64748b',
      '--vebk-screen-grid-line': 'rgb(37 99 235 / 5%)',
      '--vebk-screen-success': '#0f9d58',
      '--vebk-screen-warning': '#d97706',
      '--vebk-screen-danger': '#dc2626',
    },
  },
}

export interface ScreenThemeContext {
  themeKey: Ref<ScreenThemeKey>
  theme: ComputedRef<ScreenThemeConfig>
  cssVars: ComputedRef<Record<string, string>>
  themes: ScreenThemeConfig[]
  setTheme: (next: ScreenThemeKey) => void
}

export const SCREEN_THEME_KEY: InjectionKey<ScreenThemeContext> = Symbol.for(
  'vebk.screen.theme',
) as InjectionKey<ScreenThemeContext>

export function createScreenThemeContext(initial: ScreenThemeKey = 'cyber-dark'): ScreenThemeContext {
  const themeKey = ref<ScreenThemeKey>(initial)
  const theme = computed(() => VEBK_SCREEN_THEMES[themeKey.value] ?? VEBK_SCREEN_THEMES['cyber-dark'])
  const cssVars = computed(() => theme.value.tokens)

  function setTheme(next: ScreenThemeKey) {
    if (VEBK_SCREEN_THEMES[next]) {
      themeKey.value = next
    }
  }

  return {
    themeKey,
    theme,
    cssVars,
    themes: Object.values(VEBK_SCREEN_THEMES),
    setTheme,
  }
}

export function provideScreenTheme(initial: ScreenThemeKey = 'cyber-dark'): ScreenThemeContext {
  const ctx = createScreenThemeContext(initial)
  provide(SCREEN_THEME_KEY, ctx)
  return ctx
}

export function useScreenTheme(): ScreenThemeContext {
  if (getCurrentInstance()) {
    return inject(SCREEN_THEME_KEY, () => createScreenThemeContext('cyber-dark'), true)
  }
  return createScreenThemeContext('cyber-dark')
}
