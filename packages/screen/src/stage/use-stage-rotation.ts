import type { ComputedRef, Ref } from 'vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { ScreenStageSlide } from './types'

export interface UseStageRotationOptions {
  slides: ComputedRef<ScreenStageSlide[]>
  modelValue: ComputedRef<string | number | undefined>
  autoplay: ComputedRef<boolean>
  interval: ComputedRef<number>
  loop: ComputedRef<boolean>
  pauseOnHover: ComputedRef<boolean>
  pauseWhenHidden: ComputedRef<boolean>
  keyboard: ComputedRef<boolean>
  globalKeyboard: ComputedRef<boolean>
  onSelect: (slide: ScreenStageSlide, index: number) => void
  onPauseChange: (paused: boolean) => void
}

export interface UseStageRotationReturn {
  activeIndex: Ref<number>
  activeSlide: ComputedRef<ScreenStageSlide | undefined>
  hovered: Ref<boolean>
  focused: Ref<boolean>
  manualPaused: Ref<boolean>
  hiddenPaused: Ref<boolean>
  isPaused: ComputedRef<boolean>
  isPlaying: ComputedRef<boolean>
  goTo: (target: string | number) => boolean
  next: () => boolean
  prev: () => boolean
  pause: () => void
  resume: () => void
  togglePlay: () => boolean
  handleKeydown: (event: KeyboardEvent) => void
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) {
    return false
  }
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return target.isContentEditable
}

function findFirstEnabledIndex(slides: ScreenStageSlide[]): number {
  const idx = slides.findIndex((slide) => !slide.disabled)
  return idx >= 0 ? idx : 0
}

function resolveSlideIndex(
  slides: ScreenStageSlide[],
  value: string | number | undefined,
): number {
  if (!slides.length) return -1
  if (typeof value === 'string') {
    const idx = slides.findIndex((slide) => slide.id === value && !slide.disabled)
    if (idx >= 0) return idx
  } else if (typeof value === 'number' && Number.isFinite(value)) {
    const idx = Math.floor(value)
    if (idx >= 0 && idx < slides.length && !slides[idx]?.disabled) {
      return idx
    }
  }
  return findFirstEnabledIndex(slides)
}

export function useStageRotation(options: UseStageRotationOptions): UseStageRotationReturn {
  const activeIndex = ref<number>(resolveSlideIndex(options.slides.value, options.modelValue.value))
  const hovered = ref(false)
  const focused = ref(false)
  const manualPaused = ref(!options.autoplay.value)
  const hiddenPaused = ref(false)

  let timer: ReturnType<typeof setInterval> | null = null
  let mounted = false

  const enabledCount = computed(
    () => options.slides.value.filter((slide) => !slide.disabled).length,
  )

  const activeSlide = computed<ScreenStageSlide | undefined>(
    () => options.slides.value[activeIndex.value],
  )

  const isPaused = computed(
    () =>
      manualPaused.value ||
      hiddenPaused.value ||
      (options.pauseOnHover.value && (hovered.value || focused.value)),
  )

  const isPlaying = computed(
    () =>
      enabledCount.value > 1 &&
      !isPaused.value &&
      options.interval.value > 0,
  )

  function stopTimer() {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  function startTimer() {
    stopTimer()
    if (!mounted) return
    if (enabledCount.value <= 1 || manualPaused.value || hiddenPaused.value) return
    const ms = Math.max(500, Math.floor(Number(options.interval.value) || 12000))
    timer = setInterval(() => {
      if (isPaused.value) return
      step(1, true)
    }, ms)
  }

  function selectIndex(nextIndex: number, emitChange = true): boolean {
    const list = options.slides.value
    if (!list.length || nextIndex < 0 || nextIndex >= list.length) return false
    const target = list[nextIndex]
    if (!target || target.disabled) return false
    if (nextIndex === activeIndex.value) return false
    activeIndex.value = nextIndex
    if (emitChange) {
      options.onSelect(target, nextIndex)
    }
    return true
  }

  function step(delta: 1 | -1, fromTimer = false): boolean {
    const list = options.slides.value
    const len = list.length
    if (len <= 1) return false

    let cursor = activeIndex.value
    for (let i = 0; i < len; i++) {
      cursor += delta
      if (cursor >= len) {
        if (!options.loop.value) {
          if (fromTimer) pause()
          return false
        }
        cursor = 0
      } else if (cursor < 0) {
        if (!options.loop.value) return false
        cursor = len - 1
      }
      if (!list[cursor]?.disabled) {
        return selectIndex(cursor, true)
      }
    }
    return false
  }

  function goTo(target: string | number): boolean {
    const list = options.slides.value
    if (!list.length) return false
    const idx =
      typeof target === 'string'
        ? list.findIndex((slide) => slide.id === target)
        : Math.floor(target)
    const changed = selectIndex(idx, true)
    if (changed) {
      startTimer()
    }
    return changed
  }

  function next(): boolean {
    const changed = step(1, false)
    if (changed) startTimer()
    return changed
  }

  function prev(): boolean {
    const changed = step(-1, false)
    if (changed) startTimer()
    return changed
  }

  function pause() {
    if (manualPaused.value) return
    manualPaused.value = true
    stopTimer()
    options.onPauseChange(true)
  }

  function resume() {
    if (!manualPaused.value) return
    manualPaused.value = false
    startTimer()
    options.onPauseChange(false)
  }

  function togglePlay(): boolean {
    if (manualPaused.value) {
      resume()
      return true
    }
    pause()
    return false
  }

  function handleKeydown(event: KeyboardEvent) {
    if (!options.keyboard.value) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (isEditableTarget(event.target)) return

    const key = event.key
    if (key === 'ArrowRight' || key === 'PageDown') {
      event.preventDefault()
      next()
      return
    }
    if (key === 'ArrowLeft' || key === 'PageUp') {
      event.preventDefault()
      prev()
      return
    }
    if (key === 'Home') {
      const first = findFirstEnabledIndex(options.slides.value)
      event.preventDefault()
      goTo(first)
      return
    }
    if (key === 'End') {
      const list = options.slides.value
      for (let i = list.length - 1; i >= 0; i--) {
        if (!list[i]?.disabled) {
          event.preventDefault()
          goTo(i)
          break
        }
      }
      return
    }
    if (key === ' ') {
      const targetTag =
        typeof HTMLElement !== 'undefined' && event.target instanceof HTMLElement
          ? event.target.tagName
          : ''
      if (targetTag !== 'BUTTON' && targetTag !== 'A') {
        event.preventDefault()
        togglePlay()
      }
      return
    }
    if (/^[1-9]$/.test(key)) {
      const idx = Number(key) - 1
      if (idx < options.slides.value.length && !options.slides.value[idx]?.disabled) {
        event.preventDefault()
        goTo(idx)
      }
    }
  }

  function handleVisibilityChange() {
    if (!options.pauseWhenHidden.value || typeof document === 'undefined') return
    const hidden = document.visibilityState === 'hidden'
    hiddenPaused.value = hidden
    if (hidden) {
      stopTimer()
    } else {
      startTimer()
    }
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (!options.globalKeyboard.value) return
    handleKeydown(event)
  }

  watch(
    () => options.modelValue.value,
    (nextVal) => {
      if (nextVal === undefined) return
      const resolved = resolveSlideIndex(options.slides.value, nextVal)
      if (resolved >= 0 && resolved !== activeIndex.value) {
        activeIndex.value = resolved
        startTimer()
      }
    },
  )

  watch(
    () => options.slides.value,
    (list) => {
      if (!list.length) {
        activeIndex.value = -1
        stopTimer()
        return
      }
      const current = list[activeIndex.value]
      if (!current || current.disabled) {
        activeIndex.value = resolveSlideIndex(list, options.modelValue.value)
      }
      startTimer()
    },
    { deep: false },
  )

  watch(
    () => options.autoplay.value,
    (nextAuto) => {
      manualPaused.value = !nextAuto
      if (nextAuto) {
        startTimer()
      } else {
        stopTimer()
      }
    },
  )

  watch(
    () => options.interval.value,
    () => {
      startTimer()
    },
  )

  onMounted(() => {
    mounted = true
    if (typeof document !== 'undefined') {
      hiddenPaused.value = options.pauseWhenHidden.value && document.visibilityState === 'hidden'
      document.addEventListener('visibilitychange', handleVisibilityChange)
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', handleWindowKeydown)
    }
    startTimer()
  })

  onBeforeUnmount(() => {
    mounted = false
    stopTimer()
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleWindowKeydown)
    }
  })

  return {
    activeIndex,
    activeSlide,
    hovered,
    focused,
    manualPaused,
    hiddenPaused,
    isPaused,
    isPlaying,
    goTo,
    next,
    prev,
    pause,
    resume,
    togglePlay,
    handleKeydown,
  }
}
