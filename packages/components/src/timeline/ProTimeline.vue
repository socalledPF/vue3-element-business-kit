<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ElButton, ElTag } from 'element-plus'
import type { DictTagType } from '@vebk/hooks'
import { useLocale, useNamespace } from '@vebk/hooks'
import { formatDate, sanitizeUrl } from '@vebk/utils'
import type { ProTimelineItem, ProTimelineProps, ProTimelineStatus } from './types'

defineOptions({
  name: 'ProTimeline',
})

const props = withDefaults(defineProps<ProTimelineProps>(), {
  items: () => [],
  reverse: false,
  showFilter: false,
  dateFormat: 'YYYY-MM-DD HH:mm:ss',
  card: false,
  compact: false,
  clickable: false,
})

const emit = defineEmits<{
  (e: 'item-click', item: ProTimelineItem, index: number): void
  (e: 'filter-change', status: ProTimelineStatus | 'all'): void
}>()

const ns = useNamespace('pro-timeline')
const { t } = useLocale()

const expanded = ref(false)
const activeStatus = ref<ProTimelineStatus | 'all'>('all')
const openDetailMap = reactive<Record<string, boolean>>({})

const STATUS_TAG_TYPE: Record<ProTimelineStatus, DictTagType> = {
  approved: 'success',
  processing: 'primary',
  rejected: 'danger',
  warning: 'warning',
  pending: 'info',
  canceled: 'info',
  info: 'info',
}

const orderedItems = computed(() => {
  const list = props.items ?? []
  return props.reverse ? [...list].reverse() : list
})

const availableStatuses = computed<ProTimelineStatus[]>(() => {
  const seen = new Set<ProTimelineStatus>()
  for (const item of orderedItems.value) {
    if (item.status) seen.add(item.status)
  }
  return Array.from(seen)
})

const filteredItems = computed(() => {
  if (activeStatus.value === 'all') return orderedItems.value
  return orderedItems.value.filter((item) => item.status === activeStatus.value)
})

const visibleItems = computed(() => {
  const list = filteredItems.value
  if (!props.maxVisible || props.maxVisible <= 0 || expanded.value) {
    return list
  }
  return list.slice(0, props.maxVisible)
})

const hiddenCount = computed(() =>
  Math.max(0, filteredItems.value.length - visibleItems.value.length),
)

function itemKey(item: ProTimelineItem, idx: number): string {
  return String(item.id ?? `${item.title}-${idx}`)
}

function resolveTimestamp(ts?: string | number | Date): string {
  if (ts === undefined || ts === null || ts === '') return ''
  if (typeof ts === 'string' && !/^\d{4}-\d{2}-\d{2}T/.test(ts) && Number.isNaN(Number(ts))) {
    return ts
  }
  return formatDate(ts, props.dateFormat, String(ts))
}

function resolveTagType(item: ProTimelineItem): DictTagType {
  if (item.tagType) return item.tagType
  return item.status ? STATUS_TAG_TYPE[item.status] : 'info'
}

function resolveStatusLabel(status: ProTimelineStatus): string {
  return props.statusLabels?.[status] ?? status
}

function formatDetail(detail: ProTimelineItem['detail']): string {
  if (typeof detail === 'string') return detail
  try {
    return JSON.stringify(detail, null, 2)
  } catch {
    return String(detail)
  }
}

function selectFilter(status: ProTimelineStatus | 'all') {
  activeStatus.value = status
  emit('filter-change', status)
}

function toggleDetail(key: string) {
  openDetailMap[key] = !openDetailMap[key]
}

function toggleExpand() {
  expanded.value = !expanded.value
}

function handleItemActivate(item: ProTimelineItem, index: number) {
  if (!props.clickable) return
  emit('item-click', item, index)
}

defineExpose({
  expanded,
  activeStatus,
  toggleExpand,
})
</script>

<template>
  <div :class="ns.b()">
    <div
      v-if="props.showFilter && availableStatuses.length > 0"
      :class="ns.e('filters')"
      role="group"
      :aria-label="t('proTimeline.filterAll')"
    >
      <button
        type="button"
        :class="[ns.e('filter-pill'), ns.is('active', activeStatus === 'all')]"
        :aria-pressed="activeStatus === 'all'"
        @click="selectFilter('all')"
      >
        {{ t('proTimeline.filterAll') }} ({{ orderedItems.length }})
      </button>
      <button
        v-for="st in availableStatuses"
        :key="st"
        type="button"
        :class="[ns.e('filter-pill'), ns.is('active', activeStatus === st)]"
        :aria-pressed="activeStatus === st"
        @click="selectFilter(st)"
      >
        {{ resolveStatusLabel(st) }}
      </button>
    </div>

    <div v-if="visibleItems.length === 0" :class="ns.e('empty')">
      <slot name="empty">{{ props.emptyText ?? t('proTimeline.empty') }}</slot>
    </div>

    <ol v-else :class="ns.e('list')" role="list">
      <li
        v-for="(item, idx) in visibleItems"
        :key="itemKey(item, idx)"
        :class="[ns.e('item'), ns.is('compact', props.compact)]"
      >
        <div :class="ns.e('rail')" aria-hidden="true">
          <slot name="dot" :item="item" :index="idx">
            <span :class="[ns.e('dot'), item.status ? ns.is(item.status) : '']" />
          </slot>
          <span :class="ns.e('line')" />
        </div>

        <div
          :class="[ns.e('body'), ns.is('card', props.card), ns.is('clickable', props.clickable)]"
          :role="props.clickable ? 'button' : undefined"
          :tabindex="props.clickable ? 0 : undefined"
          @click="handleItemActivate(item, idx)"
          @keydown.enter.prevent="handleItemActivate(item, idx)"
          @keydown.space.prevent="handleItemActivate(item, idx)"
        >
          <slot name="item" :item="item" :index="idx">
            <div :class="ns.e('header')">
              <div :class="ns.e('title-group')">
                <span :class="ns.e('title')">{{ item.title }}</span>
                <ElTag
                  v-if="item.tag || item.status"
                  size="small"
                  effect="light"
                  :type="resolveTagType(item)"
                >
                  {{ item.tag ?? resolveStatusLabel(item.status!) }}
                </ElTag>
              </div>
              <time v-if="item.timestamp" :class="ns.e('time')">
                {{ resolveTimestamp(item.timestamp) }}
              </time>
            </div>

            <div v-if="item.operator || item.role" :class="ns.e('actor')">
              <img
                v-if="item.avatar && sanitizeUrl(item.avatar)"
                :src="sanitizeUrl(item.avatar)"
                :alt="item.operator ?? item.title"
                :class="ns.e('avatar')"
              />
              <span v-if="item.operator">{{ item.operator }}</span>
              <span v-if="item.role" :class="ns.e('role')">{{ item.role }}</span>
            </div>

            <p v-if="item.description" :class="ns.e('desc')">{{ item.description }}</p>

            <div v-if="item.meta?.length" :class="ns.e('meta')">
              <span v-for="(m, mIdx) in item.meta" :key="mIdx" :class="ns.e('meta-item')">
                <span>{{ m.label }}:</span>
                <strong>{{ m.value }}</strong>
              </span>
            </div>

            <div v-if="item.attachments?.length" :class="ns.e('attachments')">
              <a
                v-for="(att, aIdx) in item.attachments"
                :key="aIdx"
                :href="sanitizeUrl(att.url)"
                target="_blank"
                rel="noopener noreferrer"
                :class="ns.e('attachment')"
                @click.stop
              >
                {{ att.name }}
              </a>
            </div>

            <slot name="extra" :item="item" :index="idx" />

            <template v-if="item.detail !== undefined">
              <div :class="ns.e('detail-toggle')">
                <ElButton
                  link
                  type="primary"
                  size="small"
                  :aria-expanded="Boolean(openDetailMap[itemKey(item, idx)])"
                  @click.stop="toggleDetail(itemKey(item, idx))"
                >
                  {{
                    openDetailMap[itemKey(item, idx)]
                      ? t('proTimeline.collapse')
                      : t('proTimeline.expand')
                  }}
                </ElButton>
              </div>
              <div v-if="openDetailMap[itemKey(item, idx)]">
                <slot name="detail" :item="item" :index="idx">
                  <pre :class="ns.e('detail-box')">{{ formatDetail(item.detail) }}</pre>
                </slot>
              </div>
            </template>
          </slot>
        </div>
      </li>
    </ol>

    <div v-if="props.maxVisible && filteredItems.length > props.maxVisible" :class="ns.e('footer')">
      <ElButton link type="primary" size="small" @click="toggleExpand">
        {{
          expanded
            ? t('proTimeline.collapse')
            : t('proTimeline.showMore', { count: hiddenCount })
        }}
      </ElButton>
    </div>
  </div>
</template>
