import {
  computeGeoBounds,
  createAntiScaleCoordinatePicker,
  projectGeoToLocal,
  unprojectLocalToGeo,
} from './anti-scale'
import type {
  BaseGeoAdapterOptions,
  GeoCoordinate,
  GeoSeverity,
  GeoStageAdapter,
  GeoStageContext,
  GeoStageData,
} from './types'
import { emitGeoPointSelection, normalizeGeoStageData } from './types'

const SVG_NS = 'http://www.w3.org/2000/svg'
const VIEW_W = 640
const VIEW_H = 360

function severityColor(severity: GeoSeverity | undefined, accent: string): string {
  if (severity === 'critical') return '#ef4444'
  if (severity === 'warning') return '#f59e0b'
  return accent
}

function createSvgEl(tag: string, attrs: Record<string, string | number>): SVGElement {
  const el = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v))
  }
  return el
}

export interface OfflineGeoAdapterOptions extends BaseGeoAdapterOptions {
  /** Custom fallback banner badge label */
  badgeText?: string
}

/**
 * Zero-dependency interactive SVG vector stage with anti-scale picking,
 * flight lines, severity markers, and ScreenLinkage drill emission.
 */
export function createOfflineGeoAdapter(options: OfflineGeoAdapterOptions = {}): GeoStageAdapter {
  let hostEl: HTMLElement | null = null
  let rootEl: HTMLDivElement | null = null
  let currentCtx: GeoStageContext | null = null
  let currentData: GeoStageData = options.initialData ?? {}
  let activePointId: string | null = null
  let removeClickListener: (() => void) | null = null

  function render() {
    if (!hostEl || !currentCtx || typeof document === 'undefined') return
    if (removeClickListener) {
      removeClickListener()
      removeClickListener = null
    }
    hostEl.replaceChildren()

    const theme = currentCtx.theme ?? {}
    const accent = theme.accent || '#38bdf8'
    const border = theme.border || 'rgba(56, 189, 248, 0.25)'
    const textPrimary = theme.textPrimary || '#e2e8f0'
    const textSecondary = theme.textSecondary || '#94a3b8'
    const panelBg = theme.panelBg || 'rgba(15, 23, 42, 0.72)'

    const points = currentData.points ?? []
    const lines = currentData.lines ?? []
    const lineCoords: GeoCoordinate[] = []
    for (const ln of lines) {
      lineCoords.push(ln.from, ln.to)
    }
    const bounds = computeGeoBounds(points, lineCoords)

    const wrap = document.createElement('div')
    wrap.setAttribute('data-vebk-geo-mode', 'offline-svg')
    wrap.style.cssText =
      'position:relative;width:100%;height:100%;overflow:hidden;border-radius:6px;user-select:none;'
    wrap.style.background = panelBg

    const svg = createSvgEl('svg', {
      viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
      preserveAspectRatio: 'none',
      width: '100%',
      height: '100%',
      style: 'display:block;width:100%;height:100%;',
    })

    // Subtle lat/lng graticule grid
    for (let i = 1; i < 6; i++) {
      const x = (VIEW_W / 6) * i
      svg.appendChild(
        createSvgEl('line', {
          x1: x,
          y1: 0,
          x2: x,
          y2: VIEW_H,
          stroke: border,
          'stroke-width': 1,
          'stroke-dasharray': '3 4',
          'stroke-opacity': 0.45,
        }),
      )
    }
    for (let j = 1; j < 4; j++) {
      const y = (VIEW_H / 4) * j
      svg.appendChild(
        createSvgEl('line', {
          x1: 0,
          y1: y,
          x2: VIEW_W,
          y2: y,
          stroke: border,
          'stroke-width': 1,
          'stroke-dasharray': '3 4',
          'stroke-opacity': 0.45,
        }),
      )
    }

    // Curved flight lines
    for (const ln of lines) {
      const p1 = projectGeoToLocal(ln.from, bounds, VIEW_W, VIEW_H)
      const p2 = projectGeoToLocal(ln.to, bounds, VIEW_W, VIEW_H)
      const cx = (p1.x + p2.x) / 2
      const cy = Math.min(p1.y, p2.y) - Math.max(24, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.16)
      svg.appendChild(
        createSvgEl('path', {
          d: `M ${p1.x} ${p1.y} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${p2.x} ${p2.y}`,
          fill: 'none',
          stroke: accent,
          'stroke-width': 1.75,
          'stroke-opacity': 0.78,
          'stroke-dasharray': '5 4',
        }),
      )
    }

    const picker = createAntiScaleCoordinatePicker(wrap, currentCtx.scale)

    // Interactive geo points
    for (const pt of points) {
      const pos = projectGeoToLocal(pt.coord, bounds, VIEW_W, VIEW_H)
      const color = severityColor(pt.severity, accent)
      const isActive = activePointId === pt.id

      const group = createSvgEl('g', {
        'data-geo-point-id': pt.id,
        role: 'button',
        tabindex: '0',
        'aria-label': pt.label,
        style: 'cursor:pointer;',
      })

      group.appendChild(
        createSvgEl('circle', {
          cx: pos.x,
          cy: pos.y,
          r: isActive ? 13 : 9,
          fill: color,
          'fill-opacity': isActive ? 0.3 : 0.18,
        }),
      )
      group.appendChild(
        createSvgEl('circle', {
          cx: pos.x,
          cy: pos.y,
          r: isActive ? 5.5 : 4.2,
          fill: color,
          stroke: '#ffffff',
          'stroke-width': 1.4,
        }),
      )

      const labelEl = createSvgEl('text', {
        x: pos.x + 10,
        y: pos.y + 4,
        fill: textPrimary,
        'font-size': 12,
        'font-weight': isActive ? '600' : '500',
      })
      labelEl.textContent = pt.value !== undefined ? `${pt.label} (${pt.value})` : pt.label
      group.appendChild(labelEl)

      const activate = (ev: MouseEvent | KeyboardEvent) => {
        ev.stopPropagation()
        activePointId = activePointId === pt.id ? null : pt.id
        const pick =
          'clientX' in ev
            ? picker.pickFromEvent(ev, { coord: pt.coord, point: pt })
            : picker.pickFromClientPoint(0, 0, { coord: pt.coord, point: pt })
        if (currentCtx) {
          emitGeoPointSelection(pt, currentCtx, options, pick)
        }
        render()
      }

      group.addEventListener('click', activate)
      group.addEventListener('keydown', (ev: Event) => {
        const kev = ev as KeyboardEvent
        if (kev.key === 'Enter' || kev.key === ' ') {
          kev.preventDefault()
          activate(kev)
        }
      })

      svg.appendChild(group)
    }

    const onWrapClick = (ev: MouseEvent) => {
      if (!options.onMapPick) return
      const rect = wrap.getBoundingClientRect()
      const sx = currentCtx?.scale?.scaleX?.value || 1
      const sy = currentCtx?.scale?.scaleY?.value || 1
      const w = (rect.width || VIEW_W) / sx
      const h = (rect.height || VIEW_H) / sy
      const basePick = picker.pickFromEvent(ev)
      const coord = unprojectLocalToGeo(basePick.localX, basePick.localY, bounds, w, h)
      options.onMapPick({ ...basePick, coord })
    }
    wrap.addEventListener('click', onWrapClick)
    removeClickListener = () => wrap.removeEventListener('click', onWrapClick)

    wrap.appendChild(svg)

    const badgeText = options.badgeText ?? options.offlineLabel ?? 'OFFLINE GEO STAGE'
    const badge = document.createElement('span')
    badge.setAttribute('data-vebk-geo-badge', 'true')
    badge.style.cssText =
      'position:absolute;top:8px;left:10px;padding:2px 8px;border-radius:999px;font-size:11px;letter-spacing:0.04em;pointer-events:none;'
    badge.style.color = textSecondary
    badge.style.border = `1px solid ${border}`
    badge.style.background = panelBg
    badge.textContent = badgeText
    wrap.appendChild(badge)

    hostEl.appendChild(wrap)
    rootEl = wrap
  }

  return {
    mount(container, ctx) {
      hostEl = container
      currentCtx = ctx
      render()
    },
    update(data, ctx) {
      currentCtx = ctx
      currentData = normalizeGeoStageData(data)
      render()
    },
    resize() {
      // SVG viewBox scales responsively; no re-render needed
    },
    dispose() {
      if (removeClickListener) {
        removeClickListener()
        removeClickListener = null
      }
      if (hostEl && rootEl && rootEl.parentNode === hostEl) {
        hostEl.removeChild(rootEl)
      }
      hostEl = null
      rootEl = null
      currentCtx = null
    },
  }
}
