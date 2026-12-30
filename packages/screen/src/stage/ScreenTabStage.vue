<script setup lang="ts">
import { computed, useId, useSlots } from 'vue'
import { useNamespace } from '@vebk/hooks'
import ScreenRenderer from '../schema/ScreenRenderer.vue'
import type { ScreenStageSlide, ScreenTabStageProps } from './types'
import { useStageRotation } from './use-stage-rotation'

defineOptions({
  name: 'ScreenTabStage',
})

const props = withDefaults(defineProps<ScreenTabStageProps>(), {
  slides: () => [],
  variant: 'tech',
  tabPosition: 'top',
  autoplay: false,
  interval: 15000,
  loop: true,
  pauseOnHover: true,
  pauseWhenHidden: true,
  keyboard: true,
  globalKeyboard: false,
  keepAlive: false,
  showPlayToggle: true,
  demoMode: false,
  showHeader: true,
})

const emit = defineEmits<{
  (e: 'update:modelValue', id: string): void
  (e: 'change', slide: ScreenStageSlide, index: number): void
  (e: 'pause-change', paused: boolean): void
}>()

const ns = useNamespace('screen-tab-stage')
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
    :class="[
      ns.b(),
      ns.m(props.variant),
      ns.m(props.tabPosition),
      ns.is('playing', rotation.isPlaying.value),
    ]"
    :style="rootStyle"
    tabindex="0"
    @mouseenter="rotation.hovered.value = true"
    @mouseleave="rotation.hovered.value = false"
    @focusin="rotation.focused.value = true"
    @focusout="rotation.focused.value = false"
    @keydown="rotation.handleKeydown"
  >
    <header :class="ns.e('bar')">
      <div v-if="props.title || $slots.prefix" :class="ns.e('brand')">
        <slot name="prefix">
          <span :class="ns.e('title')">{{ props.title }}</span>
        </slot>
      </div>

      <div :class="ns.e('tabs')" role="tablist" :aria-label="props.title || '大屏多视图切换'">
        <button
          v-for="(slide, idx) in props.slides"
          :id="`${stageUid}-tab-${slide.id}`"
          :key="slide.id"
          type="button"
          role="tab"
          :aria-selected="idx === rotation.activeIndex.value"
          :aria-controls="`${stageUid}-panel-${slide.id}`"
          :disabled="slide.disabled"
          :class="[
            ns.e('tab'),
            ns.is('active', idx === rotation.activeIndex.value),
            ns.is('disabled', Boolean(slide.disabled)),
          ]"
          :data-tab-slide="slide.id"
          @click="rotation.goTo(idx)"
        >
          <span v-if="slide.code" :class="ns.e('tab-code')">{{ slide.code }}</span>
          <span :class="ns.e('tab-label')">{{ slide.label }}</span>
          <span v-if="slide.badge !== undefined && slide.badge !== ''" :class="ns.e('tab-badge')">
            {{ slide.badge }}
          </span>
        </button>
      </div>

      <div :class="ns.e('actions')">
        <slot
          name="extra"
          :active-slide="rotation.activeSlide.value"
          :active-index="rotation.activeIndex.value"
          :paused="rotation.isPaused.value"
          :toggle-play="rotation.togglePlay"
        />
        <button
          v-if="props.showPlayToggle && props.slides.length > 1"
          type="button"
          :class="[ns.e('play-btn'), ns.is('active', !rotation.manualPaused.value)]"
          :aria-label="rotation.manualPaused.value ? '开启自动巡航' : '暂停自动巡航'"
          :aria-pressed="!rotation.manualPaused.value"
          @click="rotation.togglePlay()"
        >
          {{ rotation.manualPaused.value ? '巡航' : '暂停' }}
        </button>
      </div>
    </header>

    <div :class="ns.e('body')">
      <div
        v-for="entry in renderedSlides"
        v-show="entry.index === rotation.activeIndex.value"
        :id="`${stageUid}-panel-${entry.slide.id}`"
        :key="entry.slide.id"
        :class="ns.e('panel')"
        role="tabpanel"
        :aria-labelledby="`${stageUid}-tab-${entry.slide.id}`"
        :data-tab-panel="entry.slide.id"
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
        暂无可切换的大屏视图
      </div>
    </div>
  </section>
</template>
