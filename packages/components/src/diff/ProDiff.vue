<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElButton, ElMessage, ElSwitch, ElTag } from 'element-plus'
import type { DictTagType } from '@vebk/hooks'
import { useLocale, useNamespace } from '@vebk/hooks'
import { copyToClipboard } from '@vebk/utils'
import { computeStructuredDiff } from './engine'
import type { ProDiffMode, ProDiffProps, ProDiffStatus } from './types'

defineOptions({
  name: 'ProDiff',
})

const props = withDefaults(defineProps<ProDiffProps>(), {
  mode: 'split',
  onlyChanged: false,
  showToolbar: true,
  showCopy: true,
  maxDepth: 6,
  emptyText: '-',
})

const emit = defineEmits<{
  (e: 'update:mode', mode: ProDiffMode): void
  (e: 'update:onlyChanged', value: boolean): void
}>()

const ns = useNamespace('pro-diff')
const { t } = useLocale()

const innerMode = ref<ProDiffMode>(props.mode)
const innerOnlyChanged = ref<boolean>(props.onlyChanged)

watch(
  () => props.mode,
  (val) => {
    innerMode.value = val
  },
)

watch(
  () => props.onlyChanged,
  (val) => {
    innerOnlyChanged.value = val
  },
)

function setMode(mode: ProDiffMode) {
  innerMode.value = mode
  emit('update:mode', mode)
}

function setOnlyChanged(val: string | number | boolean) {
  const next = Boolean(val)
  innerOnlyChanged.value = next
  emit('update:onlyChanged', next)
}

const diffResult = computed(() =>
  computeStructuredDiff(props.before, props.after, {
    fields: props.fields,
    ignoreKeys: props.ignoreKeys,
    maxDepth: props.maxDepth,
    emptyText: props.emptyText,
  }),
)

const entries = computed(() => diffResult.value.entries)
const stats = computed(() => diffResult.value.stats)

const visibleEntries = computed(() =>
  innerOnlyChanged.value
    ? entries.value.filter((item) => item.status !== 'unchanged')
    : entries.value,
)

const STATUS_TAG_TYPE: Record<ProDiffStatus, DictTagType> = {
  added: 'success',
  removed: 'danger',
  changed: 'warning',
  unchanged: 'info',
}

function statusLabel(status: ProDiffStatus): string {
  return t(`proDiff.${status}`)
}

function resolveCopyValue(raw: unknown, formatted: string, desensitized?: boolean): unknown {
  if (!desensitized) return raw
  if (raw === undefined || raw === null || raw === '') return raw
  return formatted
}

async function copyDiffJson(): Promise<boolean> {
  const payload = entries.value
    .filter((e) => e.status !== 'unchanged')
    .map((e) => ({
      path: e.path,
      label: e.label,
      status: e.status,
      before: resolveCopyValue(e.before, e.beforeText, e.desensitized),
      after: resolveCopyValue(e.after, e.afterText, e.desensitized),
    }))
  const ok = await copyToClipboard(JSON.stringify(payload, null, 2))
  if (ok) {
    ElMessage.success(t('common.copied'))
  } else {
    ElMessage.error(t('common.copyFailed'))
  }
  return ok
}

defineExpose({
  entries,
  stats,
  copyDiffJson,
})
</script>

<template>
  <div :class="ns.b()">
    <div v-if="props.showToolbar" :class="ns.e('toolbar')">
      <div :class="ns.e('toolbar-left')">
        <span v-if="props.title" :class="ns.e('title')">{{ props.title }}</span>
        <div :class="ns.e('stats')" aria-live="polite">
          <span v-if="stats.added > 0" :class="[ns.e('stat'), ns.is('added')]">
            +{{ stats.added }} {{ t('proDiff.added') }}
          </span>
          <span v-if="stats.changed > 0" :class="[ns.e('stat'), ns.is('changed')]">
            ~{{ stats.changed }} {{ t('proDiff.changed') }}
          </span>
          <span v-if="stats.removed > 0" :class="[ns.e('stat'), ns.is('removed')]">
            -{{ stats.removed }} {{ t('proDiff.removed') }}
          </span>
        </div>
      </div>

      <div :class="ns.e('toolbar-right')">
        <slot name="toolbar-extra" :stats="stats" />

        <ElSwitch
          :model-value="innerOnlyChanged"
          size="small"
          :active-text="t('proDiff.onlyChanged')"
          @update:model-value="setOnlyChanged"
        />

        <div role="group" :aria-label="t('proDiff.viewSplit')">
          <ElButton
            size="small"
            :type="innerMode === 'split' ? 'primary' : 'default'"
            :aria-pressed="innerMode === 'split'"
            @click="setMode('split')"
          >
            {{ t('proDiff.viewSplit') }}
          </ElButton>
          <ElButton
            size="small"
            :type="innerMode === 'inline' ? 'primary' : 'default'"
            :aria-pressed="innerMode === 'inline'"
            @click="setMode('inline')"
          >
            {{ t('proDiff.viewInline') }}
          </ElButton>
        </div>

        <ElButton v-if="props.showCopy" size="small" @click="copyDiffJson">
          {{ t('proDiff.copyJson') }}
        </ElButton>
      </div>
    </div>

    <div v-if="visibleEntries.length === 0" :class="ns.e('empty')">
      {{ t('proDiff.noDiff') }}
    </div>

    <div v-else :class="ns.e('table-wrap')">
      <table :class="ns.e('table')">
        <thead>
          <tr>
            <th scope="col">{{ t('proDiff.field') }}</th>
            <th scope="col">{{ t('proDiff.changed') }}</th>
            <template v-if="innerMode === 'split'">
              <th scope="col">{{ props.beforeTitle ?? t('proDiff.before') }}</th>
              <th scope="col">{{ props.afterTitle ?? t('proDiff.after') }}</th>
            </template>
            <th v-else scope="col">
              {{ props.beforeTitle ?? t('proDiff.before') }} / {{ props.afterTitle ?? t('proDiff.after') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="entry in visibleEntries"
            :key="entry.path"
            :class="[ns.e('row'), ns.is(entry.status)]"
          >
            <td :class="ns.e('field-cell')">
              <span>{{ entry.label }}</span>
              <span v-if="entry.label !== entry.path" :class="ns.e('field-path')">
                {{ entry.path }}
              </span>
            </td>

            <td :class="ns.e('status-cell')">
              <ElTag size="small" effect="light" :type="STATUS_TAG_TYPE[entry.status]">
                {{ statusLabel(entry.status) }}
              </ElTag>
            </td>

            <template v-if="innerMode === 'split'">
              <td>
                <slot name="value" :entry="entry" side="before" :value="entry.before">
                  <pre
                    :class="[
                      ns.e('value'),
                      ns.is('before', entry.status === 'removed' || entry.status === 'changed'),
                    ]"
                  >{{ entry.beforeText }}</pre>
                </slot>
              </td>
              <td>
                <slot name="value" :entry="entry" side="after" :value="entry.after">
                  <pre
                    :class="[
                      ns.e('value'),
                      ns.is('after', entry.status === 'added' || entry.status === 'changed'),
                    ]"
                  >{{ entry.afterText }}</pre>
                </slot>
              </td>
            </template>

            <td v-else>
              <div :class="ns.e('inline-pair')">
                <slot
                  v-if="entry.status === 'removed' || entry.status === 'changed'"
                  name="value"
                  :entry="entry"
                  side="before"
                  :value="entry.before"
                >
                  <pre :class="[ns.e('value'), ns.is('before')]">{{ entry.beforeText }}</pre>
                </slot>
                <span v-if="entry.status === 'changed'" :class="ns.e('arrow')" aria-hidden="true">
                  -&gt;
                </span>
                <slot
                  v-if="entry.status !== 'removed'"
                  name="value"
                  :entry="entry"
                  side="after"
                  :value="entry.after"
                >
                  <pre :class="[ns.e('value'), ns.is('after', entry.status !== 'unchanged')]">{{
                    entry.afterText
                  }}</pre>
                </slot>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
