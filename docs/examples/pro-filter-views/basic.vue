<script setup lang="ts">
import { ref } from 'vue'
import type { ProFilterView } from '@vebk/ui'

const activeView = ref('__all__')
const currentParams = ref<Record<string, any>>({ status: 'active', dept: 'rd' })

const presets: ProFilterView[] = [
  { id: 'rd-active', name: '在职研发', params: { status: 'active', dept: 'rd' }, count: 12 },
  { id: 'pending', name: '待审批', params: { status: 'pending' }, count: 3 },
]
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <ProFilterViews
      v-model="activeView"
      :preset-views="presets"
      :current-params="currentParams"
      persistence-key="docs-filter-views"
      @select="(p: Record<string, any>) => (currentParams = p)"
    />
    <div style="font-size: 12px; color: var(--el-text-color-secondary)">
      当前视图条件：{{ JSON.stringify(currentParams) }}
    </div>
  </div>
</template>
