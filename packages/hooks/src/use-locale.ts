import type { MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { VebkLocale } from '@vebk/locale'
import { formatMessage, zhCn } from '@vebk/locale'
import { useGlobalConfig } from './context'

export function useLocale(localeOverride?: MaybeRefOrGetter<VebkLocale | undefined>) {
  const globalConfig = useGlobalConfig()

  const locale = computed<VebkLocale>(() => {
    const custom = toValue(localeOverride)
    return custom ?? globalConfig.value.locale ?? zhCn
  })

  const lang = computed(() => locale.value.name)

  const t = (path: string, params?: Record<string, string | number>): string => {
    return formatMessage(locale.value, path, params)
  }

  return {
    locale,
    lang,
    t,
  }
}
