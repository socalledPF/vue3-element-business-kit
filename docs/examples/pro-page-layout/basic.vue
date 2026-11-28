<script setup lang="ts">
import { ref } from 'vue'
import { ElButton, ElMessage } from 'element-plus'

const activeTab = ref('list')
const dept = ref('研发中心')
</script>

<template>
  <ProPageLayout
    v-model:active-tab="activeTab"
    title="成员权限管理"
    subtitle="标准化面包屑、页头操作区、分栏树与吸底保存条"
    show-back
    :breadcrumbs="[{ label: '控制台' }, { label: '权限中心' }, { label: '成员管理' }]"
    :tabs="[
      { name: 'list', label: '成员列表', badge: 20 },
      { name: 'audit', label: '变更日志' },
    ]"
    @back="ElMessage.info('触发返回')"
  >
    <template #extra>
      <ElButton type="primary" size="small">新建规则</ElButton>
    </template>

    <ProSplitLayout left-title="组织树" :left-width="180">
      <template #left>
        <div style="display: flex; flex-direction: column; gap: 6px; font-size: 13px">
          <ElButton
            v-for="item in ['研发中心', '产品部', '运营部']"
            :key="item"
            :type="dept === item ? 'primary' : 'default'"
            text
            style="justify-content: flex-start; margin: 0"
            @click="dept = item"
          >
            {{ item }}
          </ElButton>
        </div>
      </template>

      <div style="padding: 16px; border: 1px solid var(--el-border-color-lighter); border-radius: 6px">
        当前页签：<strong>{{ activeTab }}</strong> ｜ 当前选中组织：<strong>{{ dept }}</strong>
      </div>
    </ProSplitLayout>

    <template #footer>
      <ElButton size="small">取消</ElButton>
      <ElButton type="primary" size="small" @click="ElMessage.success('已保存页面配置')">
        保存配置
      </ElButton>
    </template>
  </ProPageLayout>
</template>
