<script setup lang="ts">
import { computed } from 'vue'
import {
  ElBadge,
  ElBreadcrumb,
  ElBreadcrumbItem,
  ElButton,
  ElIcon,
  ElTabPane,
  ElTabs,
} from 'element-plus'
import { ArrowLeft } from '@element-plus/icons-vue'
import { useLocale, useNamespace } from '@vebk/hooks'
import type { ProBreadcrumbItem, ProPageLayoutProps } from './types'

defineOptions({
  name: 'ProPageLayout',
})

const props = withDefaults(defineProps<ProPageLayoutProps>(), {
  breadcrumbs: () => [],
  tabs: () => [],
  showBack: false,
  cardHeader: true,
  stickyFooter: true,
})

const emit = defineEmits<{
  (e: 'back'): void
  (e: 'update:activeTab', name: string): void
  (e: 'tab-change', name: string): void
}>()

const ns = useNamespace('pro-page-layout')
const { t } = useLocale()

const currentTab = computed({
  get: () => props.activeTab ?? props.tabs[0]?.name ?? '',
  set: (val: string) => {
    emit('update:activeTab', val)
    emit('tab-change', val)
  },
})

const containerStyle = computed(() => {
  if (!props.maxWidth) return undefined
  const maxWidth = typeof props.maxWidth === 'number' ? `${props.maxWidth}px` : props.maxWidth
  return { maxWidth }
})

function handleBreadcrumbClick(item: ProBreadcrumbItem) {
  item.onClick?.()
}
</script>

<template>
  <div :class="ns.b()" :style="containerStyle">
    <header
      v-if="
        props.title ||
        props.subtitle ||
        props.breadcrumbs.length ||
        props.tabs.length ||
        $slots.header ||
        $slots.title ||
        $slots.extra
      "
      :class="[ns.e('header'), props.cardHeader ? ns.is('card') : '']"
    >
      <slot name="header">
        <ElBreadcrumb v-if="props.breadcrumbs.length" :class="ns.e('breadcrumb')">
          <ElBreadcrumbItem
            v-for="(item, idx) in props.breadcrumbs"
            :key="`${item.label}-${idx}`"
            :to="item.to"
          >
            <span
              :class="item.onClick ? ns.e('breadcrumb-link') : ''"
              @click="handleBreadcrumbClick(item)"
            >
              {{ item.label }}
            </span>
          </ElBreadcrumbItem>
        </ElBreadcrumb>

        <div :class="ns.e('head-main')">
          <div :class="ns.e('title-area')">
            <ElButton
              v-if="props.showBack"
              link
              :class="ns.e('back-btn')"
              :aria-label="t('proPageLayout.back')"
              @click="emit('back')"
            >
              <ElIcon :size="16"><ArrowLeft /></ElIcon>
            </ElButton>

            <div :class="ns.e('title-stack')">
              <div :class="ns.e('title-row')">
                <h2 :class="ns.e('title')">
                  <slot name="title">{{ props.title }}</slot>
                </h2>
                <slot name="tags" />
              </div>
              <p v-if="props.subtitle" :class="ns.e('subtitle')">{{ props.subtitle }}</p>
            </div>
          </div>

          <div v-if="$slots.extra" :class="ns.e('extra')">
            <slot name="extra" />
          </div>
        </div>

        <ElTabs v-if="props.tabs.length" v-model="currentTab" :class="ns.e('tabs')">
          <ElTabPane
            v-for="tab in props.tabs"
            :key="tab.name"
            :name="tab.name"
            :disabled="tab.disabled"
          >
            <template #label>
              <span :class="ns.e('tab-label')">
                <span>{{ tab.label }}</span>
                <ElBadge
                  v-if="tab.badge !== undefined && tab.badge !== ''"
                  :value="tab.badge"
                  type="primary"
                  :class="ns.e('tab-badge')"
                />
              </span>
            </template>
          </ElTabPane>
        </ElTabs>
      </slot>
    </header>

    <div :class="ns.e('body')">
      <slot />
    </div>

    <footer
      v-if="$slots.footer"
      :class="[ns.e('footer'), props.stickyFooter ? ns.is('sticky') : '']"
    >
      <slot name="footer" />
    </footer>
  </div>
</template>
