<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useNamespace } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import type { ScreenScrollBoardProps } from './types'

defineOptions({
  name: 'ScreenScrollBoard',
})

const props = withDefaults(defineProps<ScreenScrollBoardProps>(), {
  data: () => [],
  rowHeight: 38,
  visibleRows: 6,
  autoScroll: true,
  scrollInterval: 2600,
  pauseOnHover: true,
  showIndex: true,
  emptyText: '暂无实时记录',
})

const emit = defineEmits<{
  (e: 'row-click', row: Recordable, index: number): void
}>()

const ns = useNamespace('screen-scroll-board')
const offsetIndex = ref(0)
const hovered = ref(false)
const focused = ref(false)
let timer: ReturnType<typeof setInterval> | null = null

const safeVisibleRows = computed(() => Math.max(1, Math.floor(Number(props.visibleRows) || 1)))
const safeRowHeight = computed(() => Math.max(20, Number(props.rowHeight) || 38))

const canScroll = computed(
  () => props.autoScroll && props.data.length > safeVisibleRows.value,
)

const displayRows = computed(() => {
  const list = props.data
  if (!list.length) return []
  const count = Math.min(safeVisibleRows.value, list.length)
  const out: Array<{ row: Recordable; originalIndex: number }> = []
  const baseOffset = list.length > 0 ? offsetIndex.value % list.length : 0
  for (let i = 0; i < count; i++) {
    const idx = (baseOffset + i) % list.length
    out.push({ row: list[idx], originalIndex: idx })
  }
  return out
})

function isPageHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden'
}

function stepNext() {
  if (
    !canScroll.value ||
    (props.pauseOnHover && (hovered.value || focused.value)) ||
    isPageHidden()
  ) {
    return
  }
  offsetIndex.value = (offsetIndex.value + 1) % props.data.length
}

function stopTimer() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

function restartTimer() {
  stopTimer()
  if (canScroll.value && props.scrollInterval > 0 && !isPageHidden()) {
    timer = setInterval(stepNext, props.scrollInterval)
  }
}

function handleVisibilityChange() {
  if (isPageHidden()) {
    stopTimer()
  } else {
    restartTimer()
  }
}

watch(
  () => props.data.length,
  (len) => {
    if (len <= 0 || len <= safeVisibleRows.value) {
      offsetIndex.value = 0
    } else {
      offsetIndex.value = offsetIndex.value % len
    }
    restartTimer()
  },
)

watch([() => props.autoScroll, () => props.scrollInterval, safeVisibleRows], () => {
  if (props.data.length <= safeVisibleRows.value) {
    offsetIndex.value = 0
  }
  restartTimer()
})

onMounted(() => {
  restartTimer()
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange)
  }
})

onBeforeUnmount(() => {
  stopTimer()
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
  }
})

function badgeClass(value: unknown): string {
  const s = String(value ?? '').toLowerCase()
  if (['p0', 'p1', 'critical', 'danger', 'error', '严重', '高危', '离线'].some((k) => s.includes(k))) {
    return 'is-danger'
  }
  if (['p2', 'warn', 'warning', '告警', '延迟'].some((k) => s.includes(k))) {
    return 'is-warning'
  }
  return 'is-success'
}

function getColumnStyle(col: { width?: string | number; align?: string }) {
  const style: Record<string, string> = {}
  if (col.width !== undefined) {
    const w = typeof col.width === 'number' ? `${col.width}px` : col.width
    style.width = w
    style.flex = `0 0 ${w}`
  }
  if (col.align) {
    style.textAlign = col.align
  }
  return style
}

defineExpose({
  offsetIndex,
  hovered,
  stepNext,
})
</script>

<template>
  <div
    :class="ns.b()"
    @mouseenter="hovered = true"
    @mouseleave="hovered = false"
    @focusin="focused = true"
    @focusout="focused = false"
  >
    <div :class="ns.e('head')">
      <span v-if="props.showIndex" :class="ns.e('index-col')">#</span>
      <span
        v-for="col in props.columns"
        :key="col.prop"
        :class="ns.e('cell')"
        :style="getColumnStyle(col)"
      >
        {{ col.label }}
      </span>
    </div>

    <div
      v-if="displayRows.length === 0"
      :class="ns.e('empty')"
      :style="{ height: `${safeRowHeight * Math.min(3, safeVisibleRows)}px` }"
    >
      {{ props.emptyText }}
    </div>

    <div
      v-else
      :class="ns.e('body')"
      :style="{ minHeight: `${safeRowHeight * Math.min(safeVisibleRows, props.data.length)}px` }"
    >
      <div
        v-for="item in displayRows"
        :key="item.originalIndex"
        :class="[ns.e('row'), item.originalIndex % 2 === 1 ? 'is-striped' : '']"
        :style="{ height: `${safeRowHeight}px` }"
        role="button"
        tabindex="0"
        @click="emit('row-click', item.row, item.originalIndex)"
        @keydown.enter.prevent="emit('row-click', item.row, item.originalIndex)"
        @keydown.space.prevent="emit('row-click', item.row, item.originalIndex)"
      >
        <span v-if="props.showIndex" :class="ns.e('index-col')">
          {{ String(item.originalIndex + 1).padStart(2, '0') }}
        </span>
        <span
          v-for="col in props.columns"
          :key="col.prop"
          :class="ns.e('cell')"
          :style="getColumnStyle(col)"
          :title="String(item.row[col.prop] ?? '')"
        >
          <span v-if="col.badge" :class="[ns.e('badge'), badgeClass(item.row[col.prop])]">
            {{ item.row[col.prop] }}
          </span>
          <template v-else>{{ item.row[col.prop] }}</template>
        </span>
      </div>
    </div>
  </div>
</template>
