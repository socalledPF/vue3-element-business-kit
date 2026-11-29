<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useNamespace } from '@vebk/hooks'
import type { ScreenVideoAdapter, ScreenVideoStream, ScreenVideoWallProps } from './types'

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

interface VideoBinding {
  el: HTMLVideoElement
  adapter: ScreenVideoAdapter
  url?: string
  cleanup?: () => void
}

const ns = useNamespace('screen-video-wall')
const currentLayout = ref<1 | 4 | 9>(props.layout)
const videoEls = new Map<string, HTMLVideoElement>()
const bindings = new Map<string, VideoBinding>()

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

function detachStream(streamId: string) {
  const entry = bindings.get(streamId)
  if (!entry) return
  bindings.delete(streamId)
  if (entry.cleanup) {
    try {
      entry.cleanup()
    } catch {
      // Isolate single-channel decoder cleanup errors
    }
  }
}

function syncStreamBinding(stream: ScreenVideoStream, el: HTMLVideoElement | undefined) {
  if (!el || !props.adapter || !stream.url || stream.status === 'offline') {
    detachStream(stream.id)
    return
  }

  const existing = bindings.get(stream.id)
  if (
    existing &&
    existing.el === el &&
    existing.adapter === props.adapter &&
    existing.url === stream.url
  ) {
    return
  }

  detachStream(stream.id)
  try {
    const teardown = props.adapter.attach(el, stream)
    bindings.set(stream.id, {
      el,
      adapter: props.adapter,
      url: stream.url,
      cleanup: typeof teardown === 'function' ? teardown : undefined,
    })
  } catch {
    // Isolate single-channel attach errors so remaining feeds keep playing
  }
}

function bindVideoEl(stream: ScreenVideoStream, el: unknown) {
  if (el instanceof HTMLVideoElement) {
    videoEls.set(stream.id, el)
    syncStreamBinding(stream, el)
  } else {
    videoEls.delete(stream.id)
    detachStream(stream.id)
  }
}

watch(
  [() => props.adapter, visibleStreams],
  () => {
    const activeIds = new Set(visibleStreams.value.map((s) => s.id))
    for (const id of Array.from(bindings.keys())) {
      if (!activeIds.has(id)) {
        detachStream(id)
      }
    }
    for (const stream of visibleStreams.value) {
      syncStreamBinding(stream, videoEls.get(stream.id))
    }
  },
  { deep: true },
)

onBeforeUnmount(() => {
  for (const id of Array.from(bindings.keys())) {
    detachStream(id)
  }
  videoEls.clear()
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
        @keydown.space.prevent="emit('stream-click', stream)"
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
