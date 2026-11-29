<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useNamespace } from '@vebk/hooks'
import type { ScreenVideoStream, ScreenVideoWallProps } from './types'

defineOptions({
  name: 'ScreenVideoWall',
})

const props = withDefaults(defineProps<ScreenVideoWallProps>(), {
  streams: () => [],
  layout: 4,
  muted: true,
  showLayoutSwitch: true,
})

const emit = defineEmits<{
  (e: 'update:layout', layout: 1 | 4 | 9): void
  (e: 'stream-click', stream: ScreenVideoStream): void
}>()

const ns = useNamespace('screen-video-wall')
const currentLayout = ref<1 | 4 | 9>(props.layout)
const boundEls = new Map<string, HTMLVideoElement>()
const cleanups = new Map<string, () => void>()

watch(
  () => props.layout,
  (val) => {
    currentLayout.value = val
  },
)

const visibleStreams = computed(() => props.streams.slice(0, currentLayout.value))
const gridCols = computed(() => (currentLayout.value === 1 ? 1 : currentLayout.value === 4 ? 2 : 3))

function setLayout(next: 1 | 4 | 9) {
  currentLayout.value = next
  emit('update:layout', next)
}

function bindVideoEl(stream: ScreenVideoStream, el: unknown) {
  if (el instanceof HTMLVideoElement && boundEls.get(stream.id) === el) {
    return
  }
  const prev = cleanups.get(stream.id)
  if (prev) {
    prev()
    cleanups.delete(stream.id)
  }
  boundEls.delete(stream.id)
  if (!el || !(el instanceof HTMLVideoElement) || !props.adapter) return
  boundEls.set(stream.id, el)
  const teardown = props.adapter.attach(el, stream)
  if (typeof teardown === 'function') {
    cleanups.set(stream.id, teardown)
  }
}

onBeforeUnmount(() => {
  cleanups.forEach((fn) => fn())
  cleanups.clear()
  boundEls.clear()
})

defineExpose({
  currentLayout,
  setLayout,
})
</script>

<template>
  <div :class="ns.b()">
    <div v-if="props.showLayoutSwitch" :class="ns.e('toolbar')">
      <span :class="ns.e('count')">在线通道 {{ props.streams.filter((s) => s.status !== 'offline').length }} / {{ props.streams.length }}</span>
      <div :class="ns.e('layouts')" role="group" aria-label="视频分屏模式">
        <button
          v-for="mode in ([1, 4, 9] as const)"
          :key="mode"
          type="button"
          :class="[ns.e('layout-btn'), ns.is('active', currentLayout === mode)]"
          :aria-pressed="currentLayout === mode"
          @click="setLayout(mode)"
        >
          {{ mode }} 路
        </button>
      </div>
    </div>

    <div
      :class="ns.e('grid')"
      :style="{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }"
    >
      <div
        v-for="stream in visibleStreams"
        :key="stream.id"
        :class="[ns.e('tile'), `is-${stream.status ?? 'online'}`]"
        role="button"
        tabindex="0"
        @click="emit('stream-click', stream)"
        @keydown.enter.prevent="emit('stream-click', stream)"
      >
        <video
          v-if="stream.url && stream.status !== 'offline'"
          :ref="(el) => bindVideoEl(stream, el)"
          :src="props.adapter ? undefined : stream.url"
          :poster="stream.poster"
          :muted="props.muted"
          autoplay
          playsinline
          :class="ns.e('video')"
        />
        <div v-else :class="ns.e('placeholder')">
          <span :class="ns.e('signal-dot')" />
          <span>{{ stream.status === 'offline' ? '信号离线 / 等待重连' : '模拟监控画幅就绪' }}</span>
          <span v-if="stream.location" :class="ns.e('location')">{{ stream.location }}</span>
        </div>

        <div :class="ns.e('caption')">
          <span>{{ stream.title }}</span>
          <span :class="[ns.e('state'), `is-${stream.status ?? 'online'}`]">
            {{ stream.status === 'offline' ? '离线' : stream.status === 'reconnecting' ? '重连中' : 'LIVE' }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
