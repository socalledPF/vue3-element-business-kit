import { VEBK_SCREEN_THEMES } from '@vebk/screen'
import type { DesignerThemeTokenField, ScreenThemeKey } from './types'

export const SCREEN_THEME_TOKEN_FIELDS: readonly DesignerThemeTokenField[] = [
  { key: '--vebk-screen-bg', label: '画布背景' },
  { key: '--vebk-screen-surface', label: '面板表面' },
  { key: '--vebk-screen-surface-elevated', label: '浮起冠顶面' },
  { key: '--vebk-screen-accent', label: '主高亮色' },
  { key: '--vebk-screen-accent-2', label: '次高亮色' },
  { key: '--vebk-screen-border', label: '细边框线' },
  { key: '--vebk-screen-border-strong', label: '强化矢量描边' },
  { key: '--vebk-screen-text', label: '主文本色' },
  { key: '--vebk-screen-text-muted', label: '次文本色' },
  { key: '--vebk-screen-success', label: '正常状态色' },
  { key: '--vebk-screen-warning', label: '告警状态色' },
  { key: '--vebk-screen-danger', label: '异常状态色' },
]

export function resolveEffectiveScreenTokens(
  themeKey: ScreenThemeKey = 'cyber-dark',
  overrides?: Record<string, string>,
): Record<string, string> {
  const base = VEBK_SCREEN_THEMES[themeKey]?.tokens ?? VEBK_SCREEN_THEMES['cyber-dark'].tokens
  const merged: Record<string, string> = { ...base }
  if (overrides) {
    for (const [k, v] of Object.entries(overrides)) {
      if (k.startsWith('--vebk-screen-') && typeof v === 'string' && v.trim()) {
        merged[k] = v.trim()
      }
    }
  }
  return merged
}

export function parseCssColorToRgb(color: string): [number, number, number] | null {
  const trimmed = color.trim()
  const hexMatch = trimmed.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hexMatch) {
    const raw = hexMatch[1]
    if (raw.length === 3) {
      return [
        parseInt(raw[0] + raw[0], 16),
        parseInt(raw[1] + raw[1], 16),
        parseInt(raw[2] + raw[2], 16),
      ]
    }
    return [
      parseInt(raw.slice(0, 2), 16),
      parseInt(raw.slice(2, 4), 16),
      parseInt(raw.slice(4, 6), 16),
    ]
  }
  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/i)
  if (rgbMatch) {
    return [
      Math.min(255, Number(rgbMatch[1])),
      Math.min(255, Number(rgbMatch[2])),
      Math.min(255, Number(rgbMatch[3])),
    ]
  }
  return null
}

export function toHexColorInput(color: string, fallback = '#00e5ff'): string {
  const rgb = parseCssColorToRgb(color)
  if (!rgb) return fallback
  return `#${rgb.map((n) => n.toString(16).padStart(2, '0')).join('')}`
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs
}

export function computeContrastRatio(fg: string, bg: string): number | null {
  const c1 = parseCssColorToRgb(fg)
  const c2 = parseCssColorToRgb(bg)
  if (!c1 || !c2) return null
  const l1 = relativeLuminance(c1)
  const l2 = relativeLuminance(c2)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2))
}

export function exportScreenThemeCss(
  themeKey: ScreenThemeKey = 'cyber-dark',
  overrides?: Record<string, string>,
  selector = '.vebk-custom-screen-theme',
): string {
  const tokens = resolveEffectiveScreenTokens(themeKey, overrides)
  const decls = Object.entries(tokens)
    .map(([k, v]) => `  ${k}: ${v};`)
    .join('\n')
  return `${selector} {\n${decls}\n}\n`
}

export function exportScreenThemeJson(
  themeKey: ScreenThemeKey = 'cyber-dark',
  overrides?: Record<string, string>,
): string {
  return JSON.stringify(
    {
      baseTheme: themeKey,
      themeTokens: resolveEffectiveScreenTokens(themeKey, overrides),
    },
    null,
    2,
  )
}
