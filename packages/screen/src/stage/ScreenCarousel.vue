<script setup lang="ts">
import { computed, useId, useSlots } from 'vue'
import { useNamespace } from '@vebk/hooks'
import ScreenRenderer from '../schema/ScreenRenderer.vue'
import type { ScreenCarouselProps, ScreenStageSlide } from './types'
import { useStageRotation } from './use-stage-rotation'

defineOptions({
  name: 'ScreenCarousel',
})

const props = withDefaults(defineProps<ScreenCarouselProps>(), {
  slides: () => [],
  autoplay: true,
  interval: 12000,
  loop: true,
  pauseOnHover: true,
  pauseWhenHidden: true,
  keyboard: true,
  globalKeyboard: false,
  keepAlive: false,
  showControls: true,
  showIndicators: true,
  showProgress: true,
  demoMode: false,
  showHeader: true,
})

const emit = defineEmits<{
  (e: 'update:modelValue', id: string): void
  (e: 'change', slide: ScreenStageSlide, index: number): void
  (e: 'pause-change', paused: boolean): void
}>()

const ns = useNamespace('screen-carousel')
const slots = useSlots()
const stageUid = useId()

const rotation = useStageRotation({
  slides: computed(() => props.slides),
  modelValue: computed(() => props.modelValue),
  autoplay: computed(() => props.autoplay),
  interval: computed(() => props.interval),
  loop: computed(() => props.loop),
  pauseOnHover: computed(() => props.pauseOnHover),
  pauseWhenHidden: computed(() => props.pauseWhenHidden),
  keyboard: computed(() => props.keyboard),
  globalKeyboard: computed(() => props.globalKeyboard),
  onSelect(slide, index) {
    emit('update:modelValue', slide.id)
    emit('change', slide, index)
  },
  onPauseChange(paused) {
    emit('pause-change', paused)
  },
})

const rootStyle = computed(() => {
  if (props.height === undefined) return undefined
  return {
    height: typeof props.height === 'number' ? `${props.height}px` : props.height,
  }
})

const renderedSlides = computed(() => {
  if (props.keepAlive) {
    return props.slides.map((slide, index) => ({ slide, index }))
  }
  const active = rotation.activeSlide.value
  if (!active) return []
  return [{ slide: active, index: rotation.activeIndex.value }]
})

function hasSlideSlot(id: string): boolean {
  return Boolean(slots[`slide-${id}`])
}

defineExpose({
  activeIndex: rotation.activeIndex,
  activeSlide: rotation.activeSlide,
  isPaused: rotation.isPaused,
  isPlaying: rotation.isPlaying,
  next: rotation.next,
  prev: rotation.prev,
  goTo: rotation.goTo,
  pause: rotation.pause,
  resume: rotation.resume,
  togglePlay: rotation.togglePlay,
})
</script>

<template>
  <section
    :class="[ns.b(), ns.is('playing', rotation.isPlaying.value), ns.is('paused', rotation.isPaused.value)]"
    :style="rootStyle"
    role="region"
    aria-roledescription="carousel"
    :aria-label="rotation.activeSlide.value?.label || '多屏轮播舞台'"
    tabindex="0"
    @mouseenter="rotation.hovered.value = true"
    @mouseleave="rotation.hovered.value = false"
    @focusin="rotation.focused.value = true"
    @focusout="rotation.focused.value = false"
    @keydown="rotation.handleKeydown"
  >
    <div :class="ns.e('viewport')">
      <div
        v-for="entry in renderedSlides"
        v-show="entry.index === rotation.activeIndex.value"
        :id="`${stageUid}-slide-${entry.slide.id}`"
        :key="entry.slide.id"
        :class="ns.e('slide')"
        role="group"
        aria-roledescription="slide"
        :aria-label="`${entry.index + 1} / ${props.slides.length}: ${entry.slide.label}`"
        :data-slide-id="entry.slide.id"
      >
        <slot
          v-if="hasSlideSlot(entry.slide.id)"
          :name="`slide-${entry.slide.id}`"
          :slide="entry.slide"
          :index="entry.index"
          :active="entry.index === rotation.activeIndex.value"
        />
        <slot
          v-else-if="$slots.default"
          :slide="entry.slide"
          :index="entry.index"
          :active="entry.index === rotation.activeIndex.value"
          :next="rotation.next"
          :prev="rotation.prev"
          :go-to="rotation.goTo"
          :paused="rotation.isPaused.value"
        />
        <ScreenRenderer
          v-else-if="entry.slide.schema"
          :schema="entry.slide.schema"
          :data-sources="props.dataSources"
          :echarts="props.echarts"
          :demo-mode="props.demoMode"
          :show-header="props.showHeader"
          height="100%"
        />
        <div v-else :class="ns.e('empty')">
          {{ entry.slide.label }}
        </div>
      </div>

      <div v-if="!props.slides.length" :class="ns.e('empty')">
        暂无可轮播的大屏视图
      </div>
    </div>

    <div
      v-if="props.showProgress && props.slides.length > 1"
      :class="[ns.e('progress'), ns.is('active', rotation.isPlaying.value)]"
      aria-hidden="true"
    >
      <span
        :key="`${rotation.activeIndex.value}-${rotation.isPlaying.value}`"
        :class="ns.e('progress-bar')"
        :style="{ animationDuration: `${Math.max(500, props.interval)}ms` }"
      />
    </div>

    <div
      v-if="(props.showControls || props.showIndicators) && props.slides.length > 1"
      :class="ns.e('dock')"
    >
      <slot
        name="controls"
        :active-index="rotation.activeIndex.value"
        :active-slide="rotation.activeSlide.value"
        :slides="props.slides"
        :paused="rotation.isPaused.value"
        :next="rotation.next"
        :prev="rotation.prev"
        :go-to="rotation.goTo"
        :toggle-play="rotation.togglePlay"
      >
        <div v-if="props.showControls" :class="ns.e('controls')">
          <button
            type="button"
            :class="ns.e('ctrl-btn')"
            aria-label="上一屏"
            @click="rotation.prev()"
          >
            ‹
          </button>
          <button
            type="button"
            :class="[ns.e('ctrl-btn'), ns.is('active', !rotation.manualPaused.value)]"
            :aria-label="rotation.manualPaused.value ? '继续轮播' : '暂停轮播'"
            :aria-pressed="!rotation.manualPaused.value"
            @click="rotation.togglePlay()"
          >
            {{ rotation.manualPaused.value ? '▶' : '⏸' }}
          </button>
          <button
            type="button"
            :class="ns.e('ctrl-btn')"
            aria-label="下一屏"
            @click="rotation.next()"
          >
            ›
          </button>
        </div>

        <div v-if="props.showIndicators" :class="ns.e('indicators')" role="tablist" aria-label="轮播视图列表">
          <button
            v-for="(slide, idx) in props.slides"
            :key="slide.id"
            type="button"
            role="tab"
            :aria-selected="idx === rotation.activeIndex.value"
            :aria-controls="`${stageUid}-slide-${slide.id}`"
            :disabled="slide.disabled"
            :class="[ns.e('indicator'), ns.is('active', idx === rotation.activeIndex.value)]"
            :data-carousel-indicator="slide.id"
            @click="rotation.goTo(idx)"
          >
            <span v-if="slide.code" :class="ns.e('indicator-code')">{{ slide.code }}</span>
            <span :class="ns.e('indicator-label')">{{ slide.label }}</span>
            <span v-if="slide.badge !== undefined && slide.badge !== ''" :class="ns.e('indicator-badge')">
              {{ slide.badge }}
            </span>
          </button>
        </div>
      </slot>
    </div>
  </section>
</template>
