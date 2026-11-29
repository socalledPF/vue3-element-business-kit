<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElButton, ElOption, ElSelect, ElSelectV2 } from 'element-plus'
import { useDict, useLocale, useNamespace } from '@vebk/hooks'
import type { ProSelectOption, ProSelectProps } from './types'

defineOptions({
  name: 'ProSelect',
})

const props = withDefaults(defineProps<ProSelectProps>(), {
  multiple: false,
  collapseTags: true,
  collapseTagsTooltip: true,
  maxCollapseTags: 2,
  filterable: true,
  clearable: true,
  disabled: false,
  pageSize: 20,
  debounceMs: 250,
  immediate: true,
  virtual: false,
  height: 240,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: any): void
  (e: 'change', value: any, selectedOptions: ProSelectOption | ProSelectOption[] | undefined): void
  (e: 'error', error: Error): void
}>()

const ns = useNamespace('pro-select')
const { t } = useLocale()
const { options: dictOptions, loading: dictLoading } = useDict(() => props.dictType)

const remoteOptions = ref<ProSelectOption[]>([])
const backfillOptions = ref<ProSelectOption[]>([])
const remoteLoading = ref(false)
const loadingMore = ref(false)
const keyword = ref('')
const currentPage = ref(1)
const hasMore = ref(false)

let latestReqId = 0
let debounceTimer: ReturnType<typeof setTimeout> | null = null

function normalizeOption(raw: any): ProSelectOption {
  if (raw === null || raw === undefined || typeof raw !== 'object') {
    return { label: String(raw ?? ''), value: raw }
  }
  const labelKey = props.fieldNames?.label ?? 'label'
  const valueKey = props.fieldNames?.value ?? 'value'
  const disabledKey = props.fieldNames?.disabled ?? 'disabled'
  return {
    label: String(raw[labelKey] ?? raw[valueKey] ?? ''),
    value: raw[valueKey],
    disabled: Boolean(raw[disabledKey]),
    raw,
  }
}

async function fetchRemote(page = 1, append = false, query = keyword.value) {
  if (!props.request) return
  const reqId = ++latestReqId
  if (append) {
    loadingMore.value = true
  } else {
    remoteLoading.value = true
  }

  try {
    const res = await props.request({
      keyword: query,
      page,
      pageSize: props.pageSize,
    })
    if (reqId !== latestReqId) return

    const rawList = Array.isArray(res) ? res : (res?.list ?? [])
    const normalized = rawList.map(normalizeOption)
    currentPage.value = page

    if (append) {
      const seen = new Set(remoteOptions.value.map((o) => String(o.value)))
      remoteOptions.value = [
        ...remoteOptions.value,
        ...normalized.filter((item) => !seen.has(String(item.value))),
      ]
    } else {
      remoteOptions.value = normalized
    }

    if (Array.isArray(res)) {
      hasMore.value = false
    } else if (typeof res?.hasMore === 'boolean') {
      hasMore.value = res.hasMore
    } else if (typeof res?.total === 'number') {
      hasMore.value = normalized.length > 0 && remoteOptions.value.length < res.total
    } else {
      hasMore.value = normalized.length >= props.pageSize
    }
  } catch (err) {
    if (reqId === latestReqId) {
      emit('error', err instanceof Error ? err : new Error(String(err)))
    }
  } finally {
    if (reqId === latestReqId) {
      remoteLoading.value = false
      loadingMore.value = false
    }
  }
}

function handleRemoteSearch(query: string) {
  if (!props.request) return
  keyword.value = query
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
  if (props.debounceMs <= 0) {
    void fetchRemote(1, false, query)
    return
  }
  debounceTimer = setTimeout(() => {
    debounceTimer = null
    void fetchRemote(1, false, query)
  }, props.debounceMs)
}

async function loadMore() {
  if (!props.request || !hasMore.value || loadingMore.value || remoteLoading.value || debounceTimer) {
    return
  }
  await fetchRemote(currentPage.value + 1, true, keyword.value)
}

async function refresh() {
  await fetchRemote(1, false, keyword.value)
}

const baseOptions = computed<ProSelectOption[]>(() => {
  if (props.request) return remoteOptions.value
  if (Array.isArray(props.options)) return props.options.map(normalizeOption)
  if (props.dictType) {
    return dictOptions.value.map((d) => ({
      label: d.label,
      value: d.value,
      disabled: d.disabled,
    }))
  }
  return []
})

const mergedOptions = computed<ProSelectOption[]>(() => {
  const result: ProSelectOption[] = []
  const seen = new Set<string>()
  const pushUnique = (opt: ProSelectOption) => {
    const key = String(opt.value)
    if (seen.has(key)) return
    seen.add(key)
    result.push(opt)
  }

  for (const item of baseOptions.value) {
    pushUnique(item)
  }
  for (const raw of props.initialOptions ?? []) {
    pushUnique(normalizeOption(raw))
  }
  for (const item of backfillOptions.value) {
    pushUnique(item)
  }
  return result
})

const virtualOptions = computed(() =>
  mergedOptions.value.map((opt) => ({
    label: opt.label,
    value: opt.value as string | number,
    disabled: opt.disabled,
  })),
)

let backfillReqId = 0

async function syncBackfill() {
  if (!props.resolveSelected) return
  const rawVal = props.modelValue
  if (rawVal === null || rawVal === undefined || rawVal === '') return
  const values = (Array.isArray(rawVal) ? rawVal : [rawVal]).filter(
    (v): v is string | number => v !== null && v !== undefined && v !== '',
  )
  if (!values.length) return

  const known = new Set(mergedOptions.value.map((o) => String(o.value)))
  const missing = values.filter((v) => !known.has(String(v)))
  if (!missing.length) return

  const reqId = ++backfillReqId
  try {
    const resolved = await props.resolveSelected(missing)
    if (reqId !== backfillReqId) return
    if (Array.isArray(resolved) && resolved.length) {
      const existing = new Set(backfillOptions.value.map((o) => String(o.value)))
      const additions = resolved
        .map(normalizeOption)
        .filter((opt) => !existing.has(String(opt.value)))
      backfillOptions.value = [...backfillOptions.value, ...additions]
    }
  } catch (err) {
    if (reqId === backfillReqId) {
      emit('error', err instanceof Error ? err : new Error(String(err)))
    }
  }
}

onMounted(() => {
  if (props.request && props.immediate) {
    void fetchRemote(1, false, '')
  }
})

watch(
  () => props.modelValue,
  () => {
    void syncBackfill()
  },
  { immediate: true, deep: true },
)

onBeforeUnmount(() => {
  latestReqId += 1
  backfillReqId += 1
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
})

const isLoading = computed(() => remoteLoading.value || dictLoading.value)

const innerValue = computed({
  get: () => props.modelValue,
  set: (val) => {
    emit('update:modelValue', val)
    const optionMap = new Map(mergedOptions.value.map((o) => [String(o.value), o]))
    if (Array.isArray(val)) {
      const selected = val
        .map((v) => optionMap.get(String(v)))
        .filter((item): item is ProSelectOption => Boolean(item))
      emit('change', val, selected)
    } else {
      emit('change', val, val != null ? optionMap.get(String(val)) : undefined)
    }
  },
})

defineExpose({
  refresh,
  loadMore,
  options: mergedOptions,
  loading: isLoading,
  hasMore,
})
</script>

<template>
  <div :class="ns.b()">
    <ElSelectV2
      v-if="props.virtual"
      v-model="innerValue"
      :options="virtualOptions"
      :multiple="props.multiple"
      :collapse-tags="props.multiple ? props.collapseTags : false"
      :collapse-tags-tooltip="props.multiple ? props.collapseTagsTooltip : false"
      :max-collapse-tags="props.maxCollapseTags"
      :filterable="props.filterable"
      :remote="Boolean(props.request)"
      :remote-method="props.request ? handleRemoteSearch : undefined"
      :clearable="props.clearable"
      :disabled="props.disabled"
      :loading="isLoading"
      :placeholder="props.placeholder ?? t('proForm.selectPlaceholder', { label: '' })"
      :size="props.size"
      :height="props.height"
      :class="ns.e('control')"
    >
      <template v-if="props.request && hasMore" #footer>
        <div :class="ns.e('footer')">
          <ElButton link type="primary" size="small" :loading="loadingMore" @click.stop="loadMore">
            {{ t('proSelect.loadMore') }}
          </ElButton>
        </div>
      </template>
    </ElSelectV2>

    <ElSelect
      v-else
      v-model="innerValue"
      :multiple="props.multiple"
      :collapse-tags="props.multiple ? props.collapseTags : false"
      :collapse-tags-tooltip="props.multiple ? props.collapseTagsTooltip : false"
      :max-collapse-tags="props.maxCollapseTags"
      :filterable="props.filterable"
      :remote="Boolean(props.request)"
      :remote-method="props.request ? handleRemoteSearch : undefined"
      :clearable="props.clearable"
      :disabled="props.disabled"
      :loading="isLoading"
      :placeholder="props.placeholder ?? t('proForm.selectPlaceholder', { label: '' })"
      :size="props.size"
      :class="ns.e('control')"
    >
      <ElOption
        v-for="opt in mergedOptions"
        :key="String(opt.value)"
        :label="opt.label"
        :value="opt.value"
        :disabled="opt.disabled"
      >
        <slot name="option" :option="opt">
          {{ opt.label }}
        </slot>
      </ElOption>

      <template v-if="props.request && (hasMore || remoteOptions.length > 0)" #footer>
        <div :class="ns.e('footer')">
          <ElButton
            v-if="hasMore"
            link
            type="primary"
            size="small"
            :loading="loadingMore"
            @click.stop="loadMore"
          >
            {{ t('proSelect.loadMore') }}
          </ElButton>
          <span v-else :class="ns.e('no-more')">{{ t('proSelect.noMore') }}</span>
        </div>
      </template>
    </ElSelect>
  </div>
</template>
