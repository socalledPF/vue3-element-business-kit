<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElIcon, ElLink, ElMessage, ElTag } from 'element-plus'
import { CopyDocument, Hide, View } from '@element-plus/icons-vue'
import type { DictTagType, VebkDictItem } from '@vebk/hooks'
import { useGlobalConfig, useLocale } from '@vebk/hooks'
import type { DesensitizeRule, FormatMoneyOptions, FormatPercentOptions } from '@vebk/utils'
import {
  copyToClipboard,
  desensitizeValue,
  formatDate,
  formatMoney,
  formatPercent,
  isEmptyValue,
  sanitizeUrl,
} from '@vebk/utils'
import { ProDictTag } from '../dict-tag'
import type { ProDictTagMode } from '../dict-tag/types'

export type ProDisplayValueType =
  | 'text'
  | 'dict'
  | 'date'
  | 'datetime'
  | 'money'
  | 'percent'
  | 'tag'
  | 'link'

defineOptions({
  name: 'ProValueDisplay',
})

const props = withDefaults(
  defineProps<{
    value?: unknown
    valueType?: ProDisplayValueType
    dictType?: string
    dictOptions?: VebkDictItem[]
    dictMode?: ProDictTagMode
    dateFormat?: string
    moneyOptions?: FormatMoneyOptions
    percentOptions?: FormatPercentOptions
    tagType?: DictTagType
    copyable?: boolean
    desensitize?: DesensitizeRule
    desensitizeToggleable?: boolean
    emptyText?: string
    href?: string
    onLinkClick?: () => void
  }>(),
  {
    valueType: 'text',
    dictMode: 'tag',
    copyable: false,
    desensitizeToggleable: true,
  },
)

const { t } = useLocale()
const globalConfig = useGlobalConfig()
const revealed = ref(false)

watch(
  () => props.value,
  () => {
    revealed.value = false
  },
)

const resolvedEmptyText = computed(() => props.emptyText ?? globalConfig.value.emptyText ?? '-')
const isEmpty = computed(() => isEmptyValue(props.value, { emptyArrayIsEmpty: true }))
const safeHref = computed(() => sanitizeUrl(props.href))
const isExternalHref = computed(() => Boolean(safeHref.value && /^https?:\/\//i.test(safeHref.value)))

const plaintext = computed<string>(() => {
  if (isEmpty.value) return resolvedEmptyText.value

  switch (props.valueType) {
    case 'date':
      return formatDate(props.value, props.dateFormat ?? 'YYYY-MM-DD', resolvedEmptyText.value)
    case 'datetime':
      return formatDate(
        props.value,
        props.dateFormat ?? 'YYYY-MM-DD HH:mm:ss',
        resolvedEmptyText.value,
      )
    case 'money':
      return formatMoney(props.value, {
        emptyText: resolvedEmptyText.value,
        ...(props.moneyOptions ?? {}),
      })
    case 'percent':
      return formatPercent(props.value, {
        emptyText: resolvedEmptyText.value,
        ...(props.percentOptions ?? {}),
      })
    default:
      return String(props.value)
  }
})

const displayedText = computed<string>(() => {
  if (isEmpty.value) return resolvedEmptyText.value
  if (props.desensitize && !revealed.value) {
    return desensitizeValue(plaintext.value, props.desensitize)
  }
  return plaintext.value
})

async function handleCopy() {
  if (isEmpty.value) return
  const textToCopy = props.desensitize && !revealed.value ? displayedText.value : plaintext.value
  const ok = await copyToClipboard(textToCopy)
  if (ok) {
    ElMessage.success(t('common.copied'))
  } else {
    ElMessage.error(t('common.copyFailed'))
  }
}
</script>

<template>
  <span class="vebk-inline-cell">
    <span v-if="isEmpty" class="vebk-empty-text">{{ resolvedEmptyText }}</span>

    <ProDictTag
      v-else-if="props.valueType === 'dict'"
      :value="props.value as any"
      :dict-type="props.dictType"
      :options="props.dictOptions"
      :mode="props.dictMode"
      :empty-text="resolvedEmptyText"
    />

    <ElTag v-else-if="props.valueType === 'tag'" :type="props.tagType ?? 'primary'" disable-transitions>
      {{ displayedText }}
    </ElTag>

    <ElLink
      v-else-if="props.valueType === 'link'"
      type="primary"
      :href="safeHref"
      :rel="isExternalHref ? 'noopener noreferrer' : undefined"
      underline="never"
      @click="props.onLinkClick?.()"
    >
      {{ displayedText }}
    </ElLink>

    <span v-else class="vebk-inline-cell__text" :title="displayedText">
      {{ displayedText }}
    </span>

    <button
      v-if="!isEmpty && props.valueType !== 'dict' && props.desensitize && props.desensitizeToggleable"
      type="button"
      class="vebk-icon-trigger"
      :aria-pressed="revealed"
      :aria-label="revealed ? t('proDescriptions.hidePlaintext') : t('proDescriptions.showPlaintext')"
      :title="revealed ? t('proDescriptions.hidePlaintext') : t('proDescriptions.showPlaintext')"
      @click.stop="revealed = !revealed"
    >
      <ElIcon :size="14">
        <Hide v-if="revealed" />
        <View v-else />
      </ElIcon>
    </button>

    <button
      v-if="!isEmpty && props.copyable"
      type="button"
      class="vebk-icon-trigger"
      :aria-label="t('common.copy')"
      :title="t('common.copy')"
      @click.stop="handleCopy"
    >
      <ElIcon :size="14"><CopyDocument /></ElIcon>
    </button>
  </span>
</template>
