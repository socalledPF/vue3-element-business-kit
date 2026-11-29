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
  const style: Record<string, string> = {
    gridTemplateColumns: `repeat(${Math.max(1, props.columns)}, minmax(0, 1fr))`,
    gap: `${props.gap}px`,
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
