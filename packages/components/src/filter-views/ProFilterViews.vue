<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElButton, ElIcon, ElInput, ElMessage, ElPopover } from 'element-plus'
import { Close, Plus } from '@element-plus/icons-vue'
import { useLocale, useNamespace } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import { deepClone, isPlainObject, omitEmpty } from '@vebk/utils'
import type { ProFilterView, ProFilterViewsProps } from './types'

defineOptions({
  name: 'ProFilterViews',
})

const ALL_VIEW_ID = '__all__'

const props = withDefaults(defineProps<ProFilterViewsProps>(), {
  modelValue: ALL_VIEW_ID,
  presetViews: () => [],
  currentParams: () => ({}),
  showAll: true,
  savable: true,
})

const emit = defineEmits<{
  (e: 'update:modelValue', id: string): void
  (e: 'select', params: Recordable, view: ProFilterView | null): void
  (e: 'save', view: ProFilterView): void
  (e: 'delete', view: ProFilterView): void
}>()

const ns = useNamespace('pro-filter-views')
const { t } = useLocale()

const customViews = ref<ProFilterView[]>([])
const savePopoverVisible = ref(false)
const newViewName = ref('')
const saving = ref(false)
const deletingIds = new Set<string>()
const activeId = ref(props.modelValue || (props.showAll ? ALL_VIEW_ID : props.presetViews[0]?.id ?? ''))

watch(
  () => props.modelValue,
  (val) => {
    activeId.value = val || (props.showAll ? ALL_VIEW_ID : allViews.value[0]?.id ?? '')
  },
)

const storageKey = computed(() =>
  props.persistenceKey ? `vebk:filter-views:${props.persistenceKey}` : '',
)

function loadCustomViews() {
  customViews.value = []
  if (!storageKey.value || typeof window === 'undefined') return
  try {
    const raw = window.localStorage.getItem(storageKey.value)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      customViews.value = parsed.filter(
        (item): item is ProFilterView =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          isPlainObject(item.params),
      )
    }
  } catch {
    // Ignore storage corruption
  }
}

function persistCustomViews() {
  if (!storageKey.value || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(storageKey.value, JSON.stringify(customViews.value))
  } catch {
    // Ignore storage quota
  }
}

let isMounted = false

watch(storageKey, () => {
  if (isMounted) {
    loadCustomViews()
  }
})

onMounted(() => {
  isMounted = true
  loadCustomViews()
})

const allViews = computed<ProFilterView[]>(() => [
  ...props.presetViews.map((v) => ({ ...v, preset: true })),
  ...customViews.value.map((v) => ({ ...v, preset: false })),
])

function selectView(id: string) {
  activeId.value = id
  emit('update:modelValue', id)
  if (id === ALL_VIEW_ID) {
    emit('select', {}, null)
    return
  }
  const found = allViews.value.find((v) => v.id === id)
  if (found) {
    emit('select', deepClone(found.params), found)
  }
}

async function saveCurrentView(nameInput?: string): Promise<ProFilterView | null> {
  if (saving.value) return null
  const name = (nameInput ?? newViewName.value).trim()
  if (!name) return null

  const cleanedParams = omitEmpty(deepClone(props.currentParams ?? {}), { removeEmptyArray: true })
  if (Object.keys(cleanedParams).length === 0) {
    ElMessage.warning(t('proFilterViews.emptyFilterTip'))
    return null
  }

  let view: ProFilterView = {
    id: `view_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    params: cleanedParams,
    preset: false,
  }

  saving.value = true
  try {
    const customRes = await props.onSaveView?.(view)
    if (customRes && typeof customRes === 'object') {
      view = { ...view, ...customRes, preset: false }
    }
    customViews.value = [...customViews.value, view]
    persistCustomViews()
    newViewName.value = ''
    savePopoverVisible.value = false
    activeId.value = view.id
    emit('update:modelValue', view.id)
    emit('save', view)
    ElMessage.success(t('proFilterViews.saveSuccess'))
    return view
  } finally {
    saving.value = false
  }
}

async function deleteView(id: string) {
  if (deletingIds.has(id)) return
  const target = customViews.value.find((v) => v.id === id)
  if (!target) return
  deletingIds.add(id)
  try {
    await props.onDeleteView?.(target)
    customViews.value = customViews.value.filter((v) => v.id !== id)
    persistCustomViews()
    emit('delete', target)
    if (activeId.value === id) {
      const fallbackId = props.showAll ? ALL_VIEW_ID : (allViews.value[0]?.id ?? '')
      if (fallbackId) {
        selectView(fallbackId)
      } else {
        activeId.value = ''
        emit('update:modelValue', '')
      }
    }
  } finally {
    deletingIds.delete(id)
  }
}

defineExpose({
  views: allViews,
  selectView,
  saveCurrentView,
  deleteView,
})
</script>

<template>
  <div :class="ns.b()">
    <div :class="ns.e('list')" role="group" aria-label="Filter views">
      <button
        v-if="props.showAll"
        type="button"
        :class="[ns.e('pill'), ns.is('active', activeId === ALL_VIEW_ID)]"
        :aria-pressed="activeId === ALL_VIEW_ID"
        @click="selectView(ALL_VIEW_ID)"
      >
        <span>{{ props.allText ?? t('proFilterViews.all') }}</span>
      </button>

      <div
        v-for="view in allViews"
        :key="view.id"
        :class="[ns.e('pill-group'), ns.is('active', activeId === view.id)]"
      >
        <button
          type="button"
          :class="[ns.e('pill'), ns.is('grouped'), ns.is('active', activeId === view.id)]"
          :aria-pressed="activeId === view.id"
          @click="selectView(view.id)"
          @keydown.enter.prevent="selectView(view.id)"
          @keydown.space.prevent="selectView(view.id)"
        >
          <span>{{ view.name }}</span>
          <span v-if="view.count !== undefined" :class="ns.e('count')">{{ view.count }}</span>
        </button>
        <button
          v-if="!view.preset"
          type="button"
          :class="ns.e('remove')"
          :aria-label="t('proFilterViews.deleteView')"
          @click.stop="deleteView(view.id)"
        >
          <ElIcon :size="11"><Close /></ElIcon>
        </button>
      </div>

      <ElPopover
        v-if="props.savable"
        v-model:visible="savePopoverVisible"
        trigger="click"
        placement="bottom-start"
        :width="240"
        :persistent="false"
      >
        <template #reference>
          <ElButton link type="primary" size="small" :icon="Plus" :class="ns.e('save-trigger')">
            {{ t('proFilterViews.saveView') }}
          </ElButton>
        </template>

        <div :class="ns.e('popover')">
          <div :class="ns.e('popover-title')">{{ t('proFilterViews.viewName') }}</div>
          <ElInput
            v-model="newViewName"
            size="small"
            :placeholder="t('proFilterViews.viewNamePlaceholder')"
            @keyup.enter="saveCurrentView()"
          />
          <div :class="ns.e('popover-actions')">
            <ElButton size="small" @click="savePopoverVisible = false">
              {{ t('common.cancel') }}
            </ElButton>
            <ElButton
              type="primary"
              size="small"
              :loading="saving"
              :disabled="!newViewName.trim()"
              @click="saveCurrentView()"
            >
              {{ t('common.confirm') }}
            </ElButton>
          </div>
        </div>
      </ElPopover>
    </div>
  </div>
</template>
