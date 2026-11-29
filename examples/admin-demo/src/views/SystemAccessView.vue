<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  ElButton,
  ElCard,
  ElCheckbox,
  ElCheckboxGroup,
  ElMessage,
  ElRadioButton,
  ElRadioGroup,
  ElTable,
  ElTableColumn,
  ElTag,
} from 'element-plus'
import { Plus, Refresh } from '@element-plus/icons-vue'
import { clearDictCache, useProDialog } from '@vebk/ui'
import type { ProFormSchema, ProPageTabItem, VebkDictItem } from '@vebk/ui'
import { dictStore } from '../mock/db'
import {
  currentRole,
  PERMISSION_CATALOG,
  resetRolePermissions,
  ROLE_LIST,
  rolePermissions,
  setRolePermissions,
} from '../store/auth'
import type { RoleKey } from '../store/auth'

const activeTab = ref('rbac')
const editingRole = ref<RoleKey>(currentRole.value)
const checkedPerms = ref<string[]>([...(rolePermissions[editingRole.value] ?? [])])
const selectedDictType = ref('user_status')
const dictRenderVersion = ref(0)

const { open: openDialog } = useProDialog()

const pageTabs: ProPageTabItem[] = [
  { name: 'rbac', label: 'RBAC 角色权限矩阵' },
  { name: 'dict', label: '全局数据字典中心 (useDict 缓存刷新)' },
]

watch(editingRole, (role) => {
  checkedPerms.value = [...(rolePermissions[role] ?? [])]
})

const groupedPermissions = computed(() => {
  const map = new Map<string, typeof PERMISSION_CATALOG>()
  for (const item of PERMISSION_CATALOG) {
    const bucket = map.get(item.module) ?? []
    bucket.push(item)
    map.set(item.module, bucket)
  }
  return Array.from(map.entries()).map(([module, items]) => ({ module, items }))
})

function savePerms() {
  setRolePermissions(editingRole.value, checkedPerms.value)
  ElMessage.success(
    `已保存「${ROLE_LIST.find((r) => r.key === editingRole.value)?.name}」权限配置，菜单与 v-permission 按钮已实时生效`,
  )
}

function handleResetPerms() {
  resetRolePermissions()
  checkedPerms.value = [...rolePermissions[editingRole.value]]
  ElMessage.info('已恢复所有角色的默认权限矩阵')
}

const dictTypes = [
  { key: 'user_status', label: '员工状态 (user_status)' },
  { key: 'department', label: '组织部门 (department)' },
  { key: 'role_type', label: '岗位级别 (role_type)' },
  { key: 'order_status', label: '订单状态 (order_status)' },
  { key: 'cloud_region', label: '云区域 (cloud_region)' },
]

const currentDictItems = computed<VebkDictItem[]>(() => dictStore[selectedDictType.value] ?? [])

const dictFormSchemas: ProFormSchema[] = [
  { prop: 'label', label: '显示名称', required: true },
  { prop: 'value', label: '字典编码', required: true },
  {
    prop: 'tagType',
    label: '语义色',
    valueType: 'select',
    defaultValue: 'primary',
    options: [
      { label: 'Primary (主色)', value: 'primary' },
      { label: 'Success (成功)', value: 'success' },
      { label: 'Warning (告警)', value: 'warning' },
      { label: 'Danger (危险)', value: 'danger' },
      { label: 'Info (中性)', value: 'info' },
    ],
  },
]

async function openAddDictItem() {
  await openDialog({
    title: `新增字典项 (${selectedDictType.value})`,
    subtitle: '保存后自动调用 clearDictCache() 刷新全局 ProDictTag 与表单下拉缓存',
    width: '480px',
    formSchemas: dictFormSchemas,
    onConfirm: async (values) => {
      if (!values) return false
      const list = dictStore[selectedDictType.value] ?? []
      list.push({
        label: String(values.label),
        value: String(values.value),
        tagType: values.tagType || 'info',
      })
      dictStore[selectedDictType.value] = [...list]
      clearDictCache(selectedDictType.value)
      dictRenderVersion.value += 1
      ElMessage.success(`已新增字典项「${values.label}」并刷新全局缓存`)
      return true
    },
  })
}

function handleRefreshDictCache() {
  clearDictCache()
  dictRenderVersion.value += 1
  ElMessage.success('已清空全局 useDict 缓存并重新拉取')
}
</script>

<template>
  <ProPageLayout
    title="权限中心与全局数据字典"
    subtitle="实时编辑 RBAC 权限码观察菜单与 v-permission 联动，或维护全局字典缓存"
    :tabs="pageTabs"
    :active-tab="activeTab"
    @tab-change="(next) => (activeTab = next)"
  >
    <div v-if="activeTab === 'rbac'" class="sys-grid">
      <ElCard shadow="never" class="sys-card">
        <template #header>
          <div class="sys-card-head">
            <span>角色权限点配置</span>
            <div class="sys-head-ops">
              <ElRadioGroup v-model="editingRole" size="small">
                <ElRadioButton v-for="r in ROLE_LIST" :key="r.key" :value="r.key">
                  {{ r.name }}
                </ElRadioButton>
              </ElRadioGroup>
              <ElButton
                v-permission="'system:manage'"
                size="small"
                @click="handleResetPerms"
              >
                恢复默认
              </ElButton>
              <ElButton
                v-permission="'system:manage'"
                type="primary"
                size="small"
                @click="savePerms"
              >
                保存并生效
              </ElButton>
            </div>
          </div>
        </template>

        <ElCheckboxGroup v-model="checkedPerms" class="sys-perm-groups">
          <div v-for="group in groupedPermissions" :key="group.module" class="sys-perm-group">
            <div class="sys-perm-module">{{ group.module }}</div>
            <div class="sys-perm-items">
              <ElCheckbox
                v-for="item in group.items"
                :key="item.code"
                :value="item.code"
              >
                <span class="sys-perm-label">{{ item.label }}</span>
                <code class="sys-perm-code">{{ item.code }}</code>
              </ElCheckbox>
            </div>
          </div>
        </ElCheckboxGroup>
      </ElCard>

      <ElCard shadow="never" class="sys-card">
        <template #header>
          <span class="sys-card-title">当前登录角色实时生效演示 (`v-permission` &amp; `ProActionBar`)</span>
        </template>

        <div class="sys-preview-stack">
          <div>
            <div class="sys-preview-label">当前激活权限码：</div>
            <div class="sys-tag-wrap">
              <ElTag
                v-for="code in rolePermissions[currentRole]"
                :key="code"
                size="small"
                effect="plain"
              >
                {{ code }}
              </ElTag>
            </div>
          </div>

          <div>
            <div class="sys-preview-label">`v-permission` 按钮级响应式隐藏/显现：</div>
            <div class="sys-btn-row">
              <ElButton v-permission="'member:create'" type="primary" size="small">
                新增成员 (member:create)
              </ElButton>
              <ElButton v-permission="'member:delete'" type="danger" size="small">
                危险删除 (member:delete)
              </ElButton>
              <ElButton v-permission="'system:manage'" type="warning" size="small">
                系统治理 (system:manage)
              </ElButton>
            </div>
          </div>

          <div>
            <div class="sys-preview-label">`ProActionBar` 自动权限过滤与折叠：</div>
            <ProActionBar
              :max-visible="2"
              :actions="[
                { key: 'v', label: '查看', permission: 'member:view', onClick: () => ElMessage.info('查看详情') },
                { key: 'e', label: '编辑', permission: 'member:edit', onClick: () => ElMessage.info('编辑记录') },
                { key: 'x', label: '导出', permission: 'member:export', onClick: () => ElMessage.info('导出数据') },
                { key: 'd', label: '删除', type: 'danger', permission: 'member:delete', confirm: '确认删除？', onClick: () => ElMessage.warning('已删除') },
              ]"
            />
          </div>
        </div>
      </ElCard>
    </div>

    <ElCard v-else shadow="never" class="sys-card">
      <template #header>
        <div class="sys-card-head">
          <ElRadioGroup v-model="selectedDictType" size="small">
            <ElRadioButton v-for="dt in dictTypes" :key="dt.key" :value="dt.key">
              {{ dt.label }}
            </ElRadioButton>
          </ElRadioGroup>
          <div class="sys-head-ops">
            <ElButton size="small" :icon="Refresh" @click="handleRefreshDictCache">
              刷新全局缓存
            </ElButton>
            <ElButton
              v-permission="'system:manage'"
              type="primary"
              size="small"
              :icon="Plus"
              @click="openAddDictItem"
            >
              新增字典项
            </ElButton>
          </div>
        </div>
      </template>

      <ElTable :key="`${selectedDictType}-${dictRenderVersion}`" :data="currentDictItems" size="small">
        <ElTableColumn prop="label" label="显示名称" min-width="140" />
        <ElTableColumn prop="value" label="字典编码" width="140" />
        <ElTableColumn label="Tag 模式预览" width="160">
          <template #default="{ row }">
            <ProDictTag :value="row.value" :dict-type="selectedDictType" mode="tag" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="状态点模式预览" width="160">
          <template #default="{ row }">
            <ProDictTag :value="row.value" :dict-type="selectedDictType" mode="dot" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="纯文本预览" min-width="140">
          <template #default="{ row }">
            <ProDictTag :value="row.value" :dict-type="selectedDictType" mode="text" />
          </template>
        </ElTableColumn>
      </ElTable>
    </ElCard>
  </ProPageLayout>
</template>

<style scoped>
.sys-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.sys-card {
  border-color: var(--cp-border);
}

.sys-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 14px;
  font-weight: 600;
}

.sys-card-title {
  font-size: 14px;
  font-weight: 600;
}

.sys-head-ops {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.sys-perm-groups {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sys-perm-group {
  padding-bottom: 12px;
  border-bottom: 1px dashed var(--cp-border);
}

.sys-perm-group:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.sys-perm-module {
  font-size: 13px;
  font-weight: 600;
  color: var(--cp-ink);
  margin-bottom: 8px;
}

.sys-perm-items {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 14px;
}

.sys-perm-label {
  font-size: 13px;
  margin-right: 6px;
}

.sys-perm-code {
  font-size: 11px;
  color: var(--cp-ink-muted);
}

.sys-preview-stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.sys-preview-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--cp-ink-secondary);
  margin-bottom: 8px;
}

.sys-tag-wrap,
.sys-btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

@media (max-width: 1024px) {
  .sys-grid {
    grid-template-columns: 1fr;
  }
}
</style>
