import type { ComputedRef, InjectionKey, Ref } from 'vue'
import { computed, getCurrentInstance, inject, provide, ref } from 'vue'

export type ScreenScaleMode = 'fit' | 'fill' | 'scroll-y' | 'responsive'

export interface ScreenScaleContext {
  mode: ComputedRef<ScreenScaleMode>
  designWidth: ComputedRef<number>
  designHeight: ComputedRef<number>
  scaleX: ComputedRef<number>
  scaleY: ComputedRef<number>
  viewportWidth: Ref<number>
  viewportHeight: Ref<number>
  toCanvasPoint: (clientX: number, clientY: number) => { x: number; y: number }
}

export const SCREEN_SCALE_KEY: InjectionKey<ScreenScaleContext> = Symbol.for(
  'vebk.screen.scale',
) as InjectionKey<ScreenScaleContext>

export function computeScaleFactors(
  mode: ScreenScaleMode,
  viewportWidth: number,
  viewportHeight: number,
  designWidth: number,
  designHeight: number,
): { scaleX: number; scaleY: number } {
  if (
    mode === 'responsive' ||
    !Number.isFinite(viewportWidth) ||
    !Number.isFinite(designWidth) ||
    !Number.isFinite(designHeight) ||
    viewportWidth <= 0 ||
    designWidth <= 0 ||
    designHeight <= 0
  ) {
    return { scaleX: 1, scaleY: 1 }
  }
  const rx = viewportWidth / designWidth
  const ry = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight / designHeight : rx

  if (mode === 'fill') {
    return { scaleX: rx, scaleY: ry }
  }
  if (mode === 'scroll-y') {
    return { scaleX: rx, scaleY: rx }
  }
  const uniform = Math.min(rx, ry)
  return { scaleX: uniform, scaleY: uniform }
}

export function provideScreenScale(options: {
  mode: ComputedRef<ScreenScaleMode>
  designWidth: ComputedRef<number>
  designHeight: ComputedRef<number>
  viewportWidth: Ref<number>
  viewportHeight: Ref<number>
  stageEl: Ref<HTMLElement | undefined>
}): ScreenScaleContext {
  const factors = computed(() =>
    computeScaleFactors(
      options.mode.value,
      options.viewportWidth.value,
      options.viewportHeight.value,
      options.designWidth.value,
      options.designHeight.value,
    ),
  )

  const scaleX = computed(() => factors.value.scaleX)
  const scaleY = computed(() => factors.value.scaleY)

  function toCanvasPoint(clientX: number, clientY: number) {
    const rect = options.stageEl.value?.getBoundingClientRect()
    const ox = rect ? rect.left : 0
    const oy = rect ? rect.top : 0
    const sx = scaleX.value || 1
    const sy = scaleY.value || 1
    return {
      x: Number(((clientX - ox) / sx).toFixed(2)),
      y: Number(((clientY - oy) / sy).toFixed(2)),
    }
  }

  const ctx: ScreenScaleContext = {
    mode: options.mode,
    designWidth: options.designWidth,
    designHeight: options.designHeight,
    scaleX,
    scaleY,
    viewportWidth: options.viewportWidth,
    viewportHeight: options.viewportHeight,
    toCanvasPoint,
  }

  provide(SCREEN_SCALE_KEY, ctx)
  return ctx
}

function createFallbackScaleContext(): ScreenScaleContext {
  return {
    mode: computed(() => 'responsive'),
    designWidth: computed(() => 1920),
    designHeight: computed(() => 1080),
    scaleX: computed(() => 1),
    scaleY: computed(() => 1),
    viewportWidth: ref(1920),
    viewportHeight: ref(1080),
    toCanvasPoint: (clientX, clientY) => ({ x: clientX, y: clientY }),
  }
}

export function useScreenScale(): ScreenScaleContext {
  if (getCurrentInstance()) {
    return inject(SCREEN_SCALE_KEY, () => createFallbackScaleContext(), true)
  }
  return createFallbackScaleContext()
}
