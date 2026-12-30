import type {
  DesignerAlignAction,
  DesignerRect,
  DesignerResizeHandle,
  DesignerSnapGuide,
  ScreenNodeSchema,
} from './types'

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  if (max < min) return min
  return Math.min(max, Math.max(min, value))
}

export function snapToGrid(value: number, step: number): number {
  if (!Number.isFinite(value)) return 0
  if (!Number.isFinite(step) || step <= 1) return Math.round(value)
  return Math.round(value / step) * step
}

export interface SnapAlignmentOptions {
  canvasWidth: number
  canvasHeight: number
  snapStep?: number
  snapEnabled?: boolean
  threshold?: number
}

export interface SnapAlignmentResult {
  x: number
  y: number
  guides: DesignerSnapGuide[]
}

export function computeSnapAlignment(
  moving: DesignerRect,
  others: DesignerRect[],
  options: SnapAlignmentOptions,
): SnapAlignmentResult {
  const canvasWidth = Math.max(320, options.canvasWidth)
  const canvasHeight = Math.max(240, options.canvasHeight)
  const snapStep = options.snapStep ?? 16
  const snapEnabled = options.snapEnabled ?? true
  const threshold = options.threshold ?? 8

  let nextX = clampNumber(moving.x, 0, Math.max(0, canvasWidth - moving.w))
  let nextY = clampNumber(moving.y, 0, Math.max(0, canvasHeight - moving.h))
  const guides: DesignerSnapGuide[] = []

  if (!snapEnabled) {
    return { x: Math.round(nextX), y: Math.round(nextY), guides }
  }

  const xTargets: number[] = [0, canvasWidth / 2, canvasWidth]
  const yTargets: number[] = [0, canvasHeight / 2, canvasHeight]

  for (const rect of others) {
    xTargets.push(rect.x, rect.x + rect.w / 2, rect.x + rect.w)
    yTargets.push(rect.y, rect.y + rect.h / 2, rect.y + rect.h)
  }

  let bestDx = threshold + 1
  let snappedXGuide: number | null = null
  let snappedX = nextX
  const movingXEdges: Array<{ pos: number; apply: (target: number) => number }> = [
    { pos: nextX, apply: (t) => t },
    { pos: nextX + moving.w / 2, apply: (t) => t - moving.w / 2 },
    { pos: nextX + moving.w, apply: (t) => t - moving.w },
  ]

  for (const target of xTargets) {
    for (const edge of movingXEdges) {
      const diff = Math.abs(edge.pos - target)
      if (diff <= threshold && diff < bestDx) {
        bestDx = diff
        snappedX = edge.apply(target)
        snappedXGuide = target
      }
    }
  }

  if (snappedXGuide !== null) {
    nextX = clampNumber(Math.round(snappedX), 0, Math.max(0, canvasWidth - moving.w))
    guides.push({ axis: 'x', position: Math.round(snappedXGuide) })
  } else {
    nextX = clampNumber(snapToGrid(nextX, snapStep), 0, Math.max(0, canvasWidth - moving.w))
  }

  let bestDy = threshold + 1
  let snappedYGuide: number | null = null
  let snappedY = nextY
  const movingYEdges: Array<{ pos: number; apply: (target: number) => number }> = [
    { pos: nextY, apply: (t) => t },
    { pos: nextY + moving.h / 2, apply: (t) => t - moving.h / 2 },
    { pos: nextY + moving.h, apply: (t) => t - moving.h },
  ]

  for (const target of yTargets) {
    for (const edge of movingYEdges) {
      const diff = Math.abs(edge.pos - target)
      if (diff <= threshold && diff < bestDy) {
        bestDy = diff
        snappedY = edge.apply(target)
        snappedYGuide = target
      }
    }
  }

  if (snappedYGuide !== null) {
    nextY = clampNumber(Math.round(snappedY), 0, Math.max(0, canvasHeight - moving.h))
    guides.push({ axis: 'y', position: Math.round(snappedYGuide) })
  } else {
    nextY = clampNumber(snapToGrid(nextY, snapStep), 0, Math.max(0, canvasHeight - moving.h))
  }

  return { x: nextX, y: nextY, guides }
}

export interface ResizeRectOptions {
  canvasWidth: number
  canvasHeight: number
  snapStep?: number
  snapEnabled?: boolean
  minWidth?: number
  minHeight?: number
}

export function computeResizedRect(
  start: DesignerRect,
  handle: DesignerResizeHandle,
  deltaX: number,
  deltaY: number,
  options: ResizeRectOptions,
): DesignerRect {
  const minW = options.minWidth ?? 180
  const minH = options.minHeight ?? 110
  const maxCanvasW = Math.max(minW, options.canvasWidth)
  const maxCanvasH = Math.max(minH, options.canvasHeight)
  const step = options.snapEnabled === false ? 1 : (options.snapStep ?? 16)

  let { x, y, w, h } = start

  if (handle.includes('e')) {
    const rawW = snapToGrid(start.w + deltaX, step)
    w = clampNumber(rawW, minW, Math.max(minW, maxCanvasW - start.x))
  }
  if (handle.includes('s')) {
    const rawH = snapToGrid(start.h + deltaY, step)
    h = clampNumber(rawH, minH, Math.max(minH, maxCanvasH - start.y))
  }
  if (handle.includes('w')) {
    const right = start.x + start.w
    const nextX = clampNumber(snapToGrid(start.x + deltaX, step), 0, Math.max(0, right - minW))
    x = nextX
    w = right - nextX
  }
  if (handle.includes('n')) {
    const bottom = start.y + start.h
    const nextY = clampNumber(snapToGrid(start.y + deltaY, step), 0, Math.max(0, bottom - minH))
    y = nextY
    h = bottom - nextY
  }

  return {
    x: Math.round(x),
    y: Math.round(y),
    w: Math.round(w),
    h: Math.round(h),
    zIndex: start.zIndex,
  }
}

export function computeAlignedRect(
  rect: DesignerRect,
  action: DesignerAlignAction,
  canvasWidth: number,
  canvasHeight: number,
): DesignerRect {
  const next: DesignerRect = { ...rect }
  const maxX = Math.max(0, canvasWidth - rect.w)
  const maxY = Math.max(0, canvasHeight - rect.h)

  switch (action) {
    case 'left':
      next.x = 0
      break
    case 'center-x':
      next.x = Math.round(maxX / 2)
      break
    case 'right':
      next.x = Math.round(maxX)
      break
    case 'top':
      next.y = 0
      break
    case 'center-y':
      next.y = Math.round(maxY / 2)
      break
    case 'bottom':
      next.y = Math.round(maxY)
      break
  }

  return next
}

export function rectsIntersect(a: DesignerRect, b: DesignerRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

export function computeBatchAlignedRects(
  entries: Array<{ id: string; rect: DesignerRect }>,
  action: DesignerAlignAction,
  canvasWidth: number,
  canvasHeight: number,
): Record<string, DesignerRect> {
  const out: Record<string, DesignerRect> = {}
  if (entries.length === 0) return out
  if (entries.length === 1) {
    out[entries[0].id] = computeAlignedRect(entries[0].rect, action, canvasWidth, canvasHeight)
    return out
  }

  let minX = Infinity
  let minY = Infinity
  let maxRight = -Infinity
  let maxBottom = -Infinity
  for (const { rect } of entries) {
    minX = Math.min(minX, rect.x)
    minY = Math.min(minY, rect.y)
    maxRight = Math.max(maxRight, rect.x + rect.w)
    maxBottom = Math.max(maxBottom, rect.y + rect.h)
  }
  const centerX = (minX + maxRight) / 2
  const centerY = (minY + maxBottom) / 2

  for (const { id, rect } of entries) {
    const next: DesignerRect = { ...rect }
    const maxX = Math.max(0, canvasWidth - rect.w)
    const maxY = Math.max(0, canvasHeight - rect.h)
    switch (action) {
      case 'left':
        next.x = clampNumber(Math.round(minX), 0, maxX)
        break
      case 'center-x':
        next.x = clampNumber(Math.round(centerX - rect.w / 2), 0, maxX)
        break
      case 'right':
        next.x = clampNumber(Math.round(maxRight - rect.w), 0, maxX)
        break
      case 'top':
        next.y = clampNumber(Math.round(minY), 0, maxY)
        break
      case 'center-y':
        next.y = clampNumber(Math.round(centerY - rect.h / 2), 0, maxY)
        break
      case 'bottom':
        next.y = clampNumber(Math.round(maxBottom - rect.h), 0, maxY)
        break
    }
    out[id] = next
  }
  return out
}

export function convertGridToCanvasRects(
  nodes: ScreenNodeSchema[],
  designWidth = 1920,
  designHeight = 1080,
  gridColumns = 24,
  gridGap = 16,
): ScreenNodeSchema[] {
  const cols = Math.max(1, gridColumns)
  const padding = 20
  const usableWidth = Math.max(320, designWidth - padding * 2)
  const colWidth = (usableWidth - gridGap * (cols - 1)) / cols
  const baseRowHeight = 160
  const headerOffset = 20

  let cursorCol = 0
  let cursorY = headerOffset
  let currentRowMaxHeight = 0

  return nodes.map((node, index) => {
    if (node.rect && Number.isFinite(node.rect.w) && Number.isFinite(node.rect.h)) {
      return {
        ...node,
        rect: {
          ...node.rect,
          zIndex: node.rect.zIndex ?? index + 1,
        },
      }
    }

    const colSpan = clampNumber(node.grid?.colSpan ?? 8, 1, cols)
    const rowSpan = clampNumber(node.grid?.rowSpan ?? 1, 1, 6)

    if (cursorCol + colSpan > cols) {
      cursorCol = 0
      cursorY += currentRowMaxHeight + gridGap
      currentRowMaxHeight = 0
    }

    const w = Math.round(colSpan * colWidth + Math.max(0, colSpan - 1) * gridGap)
    const h = Math.round(rowSpan * baseRowHeight + Math.max(0, rowSpan - 1) * gridGap)
    const x = Math.round(padding + cursorCol * (colWidth + gridGap))
    const y = Math.round(clampNumber(cursorY, headerOffset, Math.max(headerOffset, designHeight - h)))

    cursorCol += colSpan
    currentRowMaxHeight = Math.max(currentRowMaxHeight, h)

    return {
      ...node,
      rect: {
        x,
        y,
        w,
        h,
        zIndex: index + 1,
      },
    }
  })
}

export function convertCanvasToGridSpans(
  nodes: ScreenNodeSchema[],
  designWidth = 1920,
  gridColumns = 24,
): ScreenNodeSchema[] {
  const cols = Math.max(1, gridColumns)
  return nodes.map((node) => {
    if (node.grid && Number.isFinite(node.grid.colSpan)) {
      return node
    }
    const w = node.rect?.w ?? designWidth / 3
    const h = node.rect?.h ?? 220
    const colSpan = clampNumber(Math.round((w / Math.max(320, designWidth)) * cols), 2, cols)
    const rowSpan = clampNumber(Math.round(h / 170), 1, 4)
    return {
      ...node,
      grid: { colSpan, rowSpan },
    }
  })
}
