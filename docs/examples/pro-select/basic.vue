<script setup lang="ts">
import { ref } from 'vue'

const selectedUser = ref<number | undefined>(25)
const selectedSku = ref<number | undefined>(undefined)

const ALL_USERS = Array.from({ length: 30 }, (_, i) => ({
  id: i + 1,
  name: `工程师-${String(i + 1).padStart(2, '0')}`,
}))

const LARGE_SKUS = Array.from({ length: 1000 }, (_, i) => ({
  label: `SKU-${String(i + 1).padStart(4, '0')}`,
  value: i + 1,
}))

async function fetchUsers({ keyword, page, pageSize }: { keyword: string; page: number; pageSize: number }) {
  await new Promise((r) => setTimeout(r, 150))
  const filtered = keyword ? ALL_USERS.filter((u) => u.name.includes(keyword)) : ALL_USERS
  const start = (page - 1) * pageSize
  return { list: filtered.slice(start, start + pageSize), total: filtered.length }
}

async function resolveSelected(ids: Array<string | number>) {
  return ALL_USERS.filter((u) => ids.includes(u.id))
}
</script>

<template>
  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px">
    <div>
      <div style="margin-bottom: 6px; font-size: 12px; color: var(--el-text-color-secondary)">
        远程搜索 + 分页加载更多 + 第 25 项自动回显
      </div>
      <ProSelect
        v-model="selectedUser"
        :field-names="{ label: 'name', value: 'id' }"
        :request="fetchUsers"
        :resolve-selected="resolveSelected"
        :page-size="8"
      />
    </div>
    <div>
      <div style="margin-bottom: 6px; font-size: 12px; color: var(--el-text-color-secondary)">
        1000 条数据虚拟滚动 (virtual=true)
      </div>
      <ProSelect v-model="selectedSku" :options="LARGE_SKUS" virtual placeholder="检索 1000 个 SKU" />
    </div>
  </div>
</template>
