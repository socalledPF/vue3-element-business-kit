<script setup lang="ts">
import { computed } from 'vue'
import elEn from 'element-plus/es/locale/lang/en'
import elZhCn from 'element-plus/es/locale/lang/zh-cn'
import { en, zhCn } from '@vebk/ui'
import { checkPermission, currentLang } from './store/auth'
import { useAppTheme } from './store/theme'
import { mockFetchDict, mockUploadFile } from './mock/db'

const { componentSize } = useAppTheme()

const activeLocale = computed(() => (currentLang.value === 'zh-cn' ? zhCn : en))
const activeElLocale = computed(() => (currentLang.value === 'zh-cn' ? elZhCn : elEn))
const permissionConfig = computed(() => ({
  hasPermission: checkPermission,
}))
</script>

<template>
  <ProConfigProvider
    :locale="activeLocale"
    :el-locale="activeElLocale"
    :size="componentSize"
    :dict="{ request: mockFetchDict }"
    :permission="permissionConfig"
    :upload="{ request: mockUploadFile }"
  >
    <RouterView />
  </ProConfigProvider>
</template>
