<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ElIcon, ElTooltip } from 'element-plus'
import { ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
import { useLocale, useNamespace } from '@vebk/hooks'
import type { ProSplitLayoutProps } from './types'

defineOptions({
  name: 'ProSplitLayout',
})

const props = withDefaults(defineProps<ProSplitLayoutProps>(), {
  leftWidth: 260,
  minLeftWidth: 180,
  maxLeftWidth: 480,
  collapsible: true,
  defaultCollapsed: false,
  resizable: true,
  card: true,
})

const emit = defineEmits<{
  (e: 'collapse-change', collapsed: boolean): void
  (e: 'resize', width: number): void
}>()

const ns = useNamespace('pro-split-layout')
const { t } = useLocale()

const clampWidth = (w: number) => Math.max(props.minLeftWidth, Math.min(props.maxLeftWidth, w))

const collapsed = ref(props.defaultCollapsed)
const currentLeftWidth = ref(clampWidth(props.leftWidth))
const dragging = ref(false)

watch(
  () => [props.leftWidth, props.minLeftWidth, props.maxLeftWidth],
  ([w]) => {
    if (!dragging.value) {
      currentLeftWidth.value = clampWidth(w)
    }
  },
)

let dragStartX = 0
let dragStartWidth = 0

function toggleCollapse() {
  collapsed.value = !collapsed.value
  emit('collapse-change', collapsed.value)
}

function handleMouseMove(event: MouseEvent) {
  if (!dragging.value) return
  const delta = event.clientX - dragStartX
  const next = clampWidth(dragStartWidth + delta)
  currentLeftWidth.value = next
  emit('resize', next)
}

function stopDrag() {
  if (!dragging.value) return
  dragging.value = false
  if (typeof window !== 'undefined') {
    window.removeEventListener('mousemove', handleMouseMove)
    window.removeEventListener('mouseup', stopDrag)
    window.removeEventListener('blur', stopDrag)
  }
}

function startDrag(event: MouseEvent) {
  if (!props.resizable || collapsed.value || typeof window === 'undefined') return
  event.preventDefault()
  dragging.value = true
  dragStartX = event.clientX
  dragStartWidth = currentLeftWidth.value
  window.addEventListener('mousemove', handleMouseMove)
  window.addEventListener('mouseup', stopDrag)
  window.addEventListener('blur', stopDrag)
}

function handleDividerKeydown(event: KeyboardEvent) {
  if (event.target !== event.currentTarget || !props.resizable || collapsed.value) return
  let next: number | null = null
  if (event.key === 'ArrowLeft') {
    next = Math.max(props.minLeftWidth, currentLeftWidth.value - 16)
  } else if (event.key === 'ArrowRight') {
    next = Math.min(props.maxLeftWidth, currentLeftWidth.value + 16)
  } else if (event.key === 'Home') {
    next = props.minLeftWidth
  } else if (event.key === 'End') {
    next = props.maxLeftWidth
  }
  if (next !== null) {
    event.preventDefault()
    currentLeftWidth.value = next
    emit('resize', next)
  }
}

onBeforeUnmount(() => {
  stopDrag()
})

const leftStyle = computed(() =>
  collapsed.value ? { width: '0px' } : { width: `${currentLeftWidth.value}px` },
)

defineExpose({
  collapsed,
  toggleCollapse,
  leftWidth: currentLeftWidth,
})
</script>

<template>
  <div :class="[ns.b(), ns.is('collapsed', collapsed), ns.is('dragging', dragging)]">
    <aside
      v-show="!collapsed"
      :class="[ns.e('left'), props.card ? ns.is('card') : '']"
      :style="leftStyle"
    >
      <div v-if="props.leftTitle || $slots['left-header'] || $slots['left-extra']" :class="ns.e('left-header')">
        <div :class="ns.e('left-title')">
          <slot name="left-header">{{ props.leftTitle }}</slot>
        </div>
        <div v-if="$slots['left-extra']">
          <slot name="left-extra" />
        </div>
      </div>

      <div :class="ns.e('left-body')">
        <slot name="left" />
      </div>
    </aside>

    <div
      :class="[ns.e('divider'), props.resizable && !collapsed ? ns.is('resizable') : '']"
      role="separator"
      aria-orientation="vertical"
      :aria-valuenow="props.resizable ? (collapsed ? 0 : currentLeftWidth) : undefined"
      :aria-valuemin="props.resizable ? props.minLeftWidth : undefined"
      :aria-valuemax="props.resizable ? props.maxLeftWidth : undefined"
      :tabindex="props.resizable && !collapsed ? 0 : undefined"
      @mousedown="startDrag"
      @keydown="handleDividerKeydown"
    >
      <ElTooltip
        v-if="props.collapsible"
        :content="collapsed ? t('proSplitLayout.expand') : t('proSplitLayout.collapse')"
        placement="right"
      >
        <span style="display: inline-flex">
          <button
            type="button"
            :class="ns.e('toggle-btn')"
            :aria-expanded="!collapsed"
            :aria-label="collapsed ? t('proSplitLayout.expand') : t('proSplitLayout.collapse')"
            @mousedown.stop
            @click="toggleCollapse"
          >
            <ElIcon :size="12">
              <ArrowRight v-if="collapsed" />
              <ArrowLeft v-else />
            </ElIcon>
          </button>
        </span>
      </ElTooltip>
    </div>

    <section :class="ns.e('right')">
      <slot />
    </section>
  </div>
</template>
