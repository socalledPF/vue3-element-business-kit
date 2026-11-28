<script setup lang="ts">
import { computed } from 'vue'
import { ElTag } from 'element-plus'
import type { DictTagType } from '@vebk/hooks'
import { useDict, useGlobalConfig, useNamespace } from '@vebk/hooks'
import type { ProDictTagProps } from './types'

defineOptions({
  name: 'ProDictTag',
})

const props = withDefaults(defineProps<ProDictTagProps>(), {
  mode: 'tag',
  effect: 'light',
  round: false,
  separator: ',',
  defaultTagType: 'info',
})

const ns = useNamespace('pro-dict-tag')
const globalConfig = useGlobalConfig()

const { getItem } = useDict(() => props.dictType, {
  staticOptions: () => props.options,
})

const normalizedValues = computed<Array<string | number | boolean>>(() => {
  const val = props.value
  if (val === null || val === undefined || val === '') return []
  if (Array.isArray(val)) {
    return val.filter((v) => v !== null && v !== undefined && v !== '')
  }
  if (typeof val === 'string' && props.separator && val.includes(props.separator)) {
    return val
      .split(props.separator)
      .map((s) => s.trim())
      .filter(Boolean)
  }
  return [val]
})

interface ResolvedTagItem {
  key: string
  label: string
  tagType: DictTagType
  color?: string
}

const resolvedItems = computed<ResolvedTagItem[]>(() =>
  normalizedValues.value.map((val, idx) => {
    const matched = getItem(val)
    return {
      key: `${String(val)}-${idx}`,
      label: matched?.label ?? String(val),
      tagType: matched?.tagType ?? props.defaultTagType,
      color: matched?.color,
    }
  }),
)

const resolvedEmptyText = computed(() => props.emptyText ?? globalConfig.value.emptyText ?? '-')
</script>

<template>
  <span :class="ns.b()">
    <template v-if="resolvedItems.length">
      <template v-for="item in resolvedItems" :key="item.key">
        <ElTag
          v-if="props.mode === 'tag'"
          :type="item.tagType"
          :effect="props.effect"
          :size="props.size"
          :round="props.round"
          :color="item.color"
          disable-transitions
        >
          {{ item.label }}
        </ElTag>

        <span v-else-if="props.mode === 'dot'" :class="ns.e('dot-wrap')">
          <span
            :class="[ns.e('dot'), ns.is(item.tagType)]"
            :style="item.color ? { backgroundColor: item.color } : undefined"
          />
          <span>{{ item.label }}</span>
        </span>

        <span
          v-else
          :class="ns.e('text')"
          :style="item.color ? { color: item.color } : undefined"
        >
          {{ item.label }}
        </span>
      </template>
    </template>
    <span v-else class="vebk-empty-text">{{ resolvedEmptyText }}</span>
  </span>
</template>
