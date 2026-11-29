<script setup lang="ts">
import { computed } from 'vue'
import { useNamespace } from '@vebk/hooks'
import type { ScreenGridProps } from './types'

defineOptions({
  name: 'ScreenGrid',
})

const props = withDefaults(defineProps<ScreenGridProps>(), {
  columns: 24,
  gap: 16,
})

const ns = useNamespace('screen-grid')

const gridStyle = computed(() => {
  const safeCols = Math.max(1, Math.floor(Number(props.columns) || 12))
  const safeGap = Math.max(0, Number(props.gap) || 0)
  const style: Record<string, string> = {
    gridTemplateColumns: `repeat(${safeCols}, minmax(0, 1fr))`,
    gap: `${safeGap}px`,
  }
  if (props.rowTemplate) {
    style.gridTemplateRows = props.rowTemplate
  } else if (props.rowHeight !== undefined) {
    style.gridAutoRows =
      typeof props.rowHeight === 'number' ? `${props.rowHeight}px` : props.rowHeight
  }
  return style
})
</script>

<template>
  <div :class="ns.b()" :style="gridStyle">
    <slot />
  </div>
</template>
