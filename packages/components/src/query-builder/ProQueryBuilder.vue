<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { ElButton } from 'element-plus'
import { useGlobalConfig, useLocale, useNamespace } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import {
  countQueryRules,
  createQueryGroup,
  flattenQueryGroupToParams,
  normalizeQueryGroup,
  serializeQueryGroup,
} from './engine'
import ProQueryBuilderGroup from './ProQueryBuilderGroup.vue'
import type { FlattenQueryOptions, ProQueryBuilderProps, ProQueryGroup } from './types'

defineOptions({
  name: 'ProQueryBuilder',
})

const props = withDefaults(defineProps<ProQueryBuilderProps>(), {
  fields: () => [],
  maxDepth: 3,
  allowNot: true,
  card: true,
  readonly: false,
  disabled: false,
  showFooter: false,
  showApply: true,
  showReset: true,
})

const emit = defineEmits<{
  (e: 'update:modelValue', group: ProQueryGroup): void
  (e: 'change', group: ProQueryGroup, params: Recordable): void
  (e: 'apply', group: ProQueryGroup, params: Recordable): void
  (e: 'reset', group: ProQueryGroup): void
}>()

const ns = useNamespace('pro-query-builder')
const { t } = useLocale()
const globalConfig = useGlobalConfig()
const uid = useId()
let idCounter = 0

function nextId(kind: 'g' | 'r'): string {
  idCounter += 1
  return `${uid}-${kind}-${idCounter}`
}

const resolvedSize = computed(() => props.size ?? globalConfig.value.size ?? 'default')

const innerGroup = ref<ProQueryGroup>(
  props.modelValue
    ? normalizeQueryGroup(props.modelValue, props.maxDepth, 1, uid)
    : createQueryGroup('and', [], `${uid}-root`),
)

watch(
  () => props.modelValue,
  (next) => {
    if (!next) return
    const normalized = normalizeQueryGroup(next, props.maxDepth, 1, uid)
    if (JSON.stringify(normalized) !== JSON.stringify(innerGroup.value)) {
      innerGroup.value = normalized
    }
  },
  { deep: true },
)

function commitGroup(next: ProQueryGroup) {
  const clean = serializeQueryGroup(next, props.maxDepth)
  innerGroup.value = clean
  emit('update:modelValue', clean)
  emit('change', clean, flattenQueryGroupToParams(clean))
}

function getQuery(): ProQueryGroup {
  return serializeQueryGroup(innerGroup.value, props.maxDepth)
}

function setQuery(group: ProQueryGroup): void {
  commitGroup(normalizeQueryGroup(group, props.maxDepth, 1, uid))
}

function reset(): void {
  const empty = createQueryGroup('and', [], `${uid}-root`)
  innerGroup.value = empty
  emit('update:modelValue', empty)
  emit('change', empty, {})
  emit('reset', empty)
}

function toQueryParams(options?: FlattenQueryOptions): Recordable {
  return flattenQueryGroupToParams(innerGroup.value, options)
}

function countRules(): number {
  return countQueryRules(innerGroup.value)
}

function handleApply() {
  const clean = getQuery()
  emit('apply', clean, flattenQueryGroupToParams(clean))
}

defineExpose({
  getQuery,
  setQuery,
  reset,
  toQueryParams,
  countRules,
})
</script>

<template>
  <div :class="[ns.b(), ns.is('card', props.card), ns.is('readonly', props.readonly)]">
    <ProQueryBuilderGroup
      :group="innerGroup"
      :fields="props.fields"
      :depth="1"
      :max-depth="props.maxDepth"
      :allow-not="props.allowNot"
      :size="resolvedSize"
      :readonly="props.readonly"
      :disabled="props.disabled"
      :next-id="nextId"
      @update:group="commitGroup"
    />

    <div v-if="props.showFooter && !props.readonly" :class="ns.e('footer')">
      <slot
        name="footer"
        :query="innerGroup"
        :params="toQueryParams()"
        :apply="handleApply"
        :reset="reset"
      >
        <ElButton
          v-if="props.showReset"
          :size="resolvedSize"
          :disabled="props.disabled"
          data-qb-action="reset"
          @click="reset"
        >
          {{ props.resetText ?? t('proQueryBuilder.reset') }}
        </ElButton>
        <ElButton
          v-if="props.showApply"
          type="primary"
          :size="resolvedSize"
          :disabled="props.disabled"
          data-qb-action="apply"
          @click="handleApply"
        >
          {{ props.applyText ?? t('proQueryBuilder.apply') }}
        </ElButton>
      </slot>
    </div>
  </div>
</template>
