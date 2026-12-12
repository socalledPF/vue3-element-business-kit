<script setup lang="ts">
import { computed, provide } from 'vue'
import { ElConfigProvider } from 'element-plus'
import type { VebkGlobalConfigInput } from '@vebk/hooks'
import {
  mergeGlobalConfig,
  useGlobalConfig,
  VEBK_CONFIG_CONTEXT_KEY,
} from '@vebk/hooks'
import type { ProConfigProviderProps } from './types'

defineOptions({
  name: 'ProConfigProvider',
})

const props = withDefaults(defineProps<ProConfigProviderProps>(), {
  useElConfigProvider: true,
})

const parentConfig = useGlobalConfig()

const mergedConfig = computed(() => {
  const override: VebkGlobalConfigInput = {}
  if (props.locale) override.locale = props.locale
  if (props.size) override.size = props.size
  if (props.emptyText !== undefined) override.emptyText = props.emptyText
  if (props.table) override.table = props.table
  if (props.dict) override.dict = props.dict
  if (props.permission) override.permission = props.permission
  if (props.upload) override.upload = props.upload
  if (props.overlay) override.overlay = props.overlay
  return mergeGlobalConfig(parentConfig.value, override)
})

provide(VEBK_CONFIG_CONTEXT_KEY, mergedConfig)

const elProviderProps = computed(() => ({
  size: mergedConfig.value.size,
  ...(props.elLocale ? { locale: props.elLocale } : {}),
  ...(props.elConfig ?? {}),
}))
</script>

<template>
  <ElConfigProvider v-if="props.useElConfigProvider" v-bind="elProviderProps">
    <slot />
  </ElConfigProvider>
  <slot v-else />
</template>
