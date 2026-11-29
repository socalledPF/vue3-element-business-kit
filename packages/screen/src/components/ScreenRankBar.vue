<script setup lang="ts">
import { computed, ref } from 'vue'
import { useNamespace } from '@vebk/hooks'
import { useScreenLinkage } from '../runtime'
import type { ScreenRankBarProps, ScreenRankItem } from './types'

defineOptions({
  name: 'ScreenRankBar',
})

const props = withDefaults(defineProps<ScreenRankBarProps>(), {
  items: () => [],
  showRankBadge: true,
  clickable: true,
  sourceId: 'screen-rank-bar',
})

const emit = defineEmits<{
  (e: 'select', item: ScreenRankItem, index: number): void
}>()

const ns = useNamespace('screen-rank-bar')
const linkage = useScreenLinkage()
const internalActive = ref<string | number | null>(null)

function safeNumber(val: unknown): number {
  const num = Number(val)
  return Number.isFinite(num) ? num : 0
}

const resolvedMax = computed(() => {
  const propMax = Number(props.max)
  if (props.max !== undefined && Number.isFinite(propMax) && propMax > 0) return propMax
  const highest = props.items.reduce((m, it) => Math.max(m, safeNumber(it.value)), 0)
  return highest > 0 ? highest : 1
})

const currentActiveId = computed(() =>
  props.activeId !== undefined ? props.activeId : internalActive.value,
)

function getItemKey(item: ScreenRankItem, idx: number): string | number {
  return item.id ?? item.label ?? idx
}

function getPercent(val: unknown): string {
  const num = safeNumber(val)
  if (num <= 0) return '0%'
  const pct = Math.max(4, Math.min(100, (num / resolvedMax.value) * 100))
  return `${pct.toFixed(1)}%`
}

function formatItemValue(val: unknown): string {
  return safeNumber(val).toLocaleString('en-US')
}

function handleSelect(item: ScreenRankItem, idx: number) {
  if (!props.clickable) return
  const key = getItemKey(item, idx)
  const nextActive = currentActiveId.value === key ? null : key
  internalActive.value = nextActive
  emit('select', item, idx)

  if (props.linkageDimension) {
    linkage.emitDrill({
      sourceId: props.sourceId,
      dimension: props.linkageDimension,
      value: nextActive === null ? '' : key,
      label: nextActive === null ? undefined : item.label,
    })
  }
}

function handleKeySelect(event: KeyboardEvent, item: ScreenRankItem, idx: number) {
  if (!props.clickable) return
  event.preventDefault()
  handleSelect(item, idx)
}
</script>

<template>
  <div :class="ns.b()" role="list">
    <div
      v-for="(item, idx) in props.items"
      :key="`${getItemKey(item, idx)}-${idx}`"
      :class="[
        ns.e('item'),
        ns.is('clickable', props.clickable),
        ns.is('active', currentActiveId === getItemKey(item, idx)),
      ]"
      role="listitem"
      :tabindex="props.clickable ? 0 : undefined"
      :aria-pressed="props.clickable ? currentActiveId === getItemKey(item, idx) : undefined"
      @click="handleSelect(item, idx)"
      @keydown.enter="handleKeySelect($event, item, idx)"
      @keydown.space="handleKeySelect($event, item, idx)"
    >
      <div :class="ns.e('meta')">
        <span :class="ns.e('label-wrap')">
          <span
            v-if="props.showRankBadge"
            :class="[ns.e('rank'), idx < 3 ? `is-top-${idx + 1}` : '']"
          >
            {{ idx + 1 }}
          </span>
          <span :class="ns.e('label')">{{ item.label }}</span>
        </span>
        <span :class="ns.e('val')">
          <span>{{ formatItemValue(item.value) }}</span>
          <span v-if="props.unit" :class="ns.e('unit')">{{ props.unit }}</span>
          <span v-if="item.extra" :class="ns.e('extra')">{{ item.extra }}</span>
        </span>
      </div>

      <div :class="ns.e('track')">
        <div
          :class="ns.e('fill')"
          :style="{
            width: getPercent(item.value),
            background: item.color || undefined,
          }"
        />
      </div>
    </div>
  </div>
</template>
