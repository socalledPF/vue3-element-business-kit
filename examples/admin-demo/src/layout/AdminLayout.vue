<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ElButton,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElIcon,
  ElOption,
  ElRadioButton,
  ElRadioGroup,
  ElSelect,
  ElSwitch,
  ElTooltip,
} from 'element-plus'
import {
  Brush,
  Close,
  DataBoard,
  EditPen,
  Expand,
  Fold,
  Monitor,
  Setting,
  SwitchButton,
  Tickets,
  User,
} from '@element-plus/icons-vue'
import type { VebkThemeDensity, VebkThemePresetKey } from '@vebk/ui'
import { useAppTheme } from '../store/theme'
import {
  checkPermission,
  closeOtherVisitedTabs,
  closeVisitedTab,
  currentLang,
  currentRole,
  currentRoleMeta,
  logout,
  ROLE_LIST,
  setLang,
  switchRole,
  visitedTabs,
} from '../store/auth'
import type { RoleKey } from '../store/auth'

const route = useRoute()
const router = useRouter()

const collapsed = ref(false)
const themeDrawerOpen = ref(false)

const {
  preset,
  density,
  dark,
  presets,
  setPreset,
  setDensity,
  setDark,
  resetTheme,
} = useAppTheme()

const ICON_MAP: Record<string, any> = {
  DataBoard,
  User,
  Tickets,
  EditPen,
  Setting,
}

interface NavGroup {
  group: string
  items: Array<{ path: string; title: string; icon: any; permission?: string }>
}

const navGroups = computed<NavGroup[]>(() => {
  const raw = [
    {
      group: '概览',
      items: [
        { path: '/dashboard', title: '经营工作台', icon: ICON_MAP.DataBoard, permission: 'dashboard:view' },
      ],
    },
    {
      group: '核心业务',
      items: [
        { path: '/org/members', title: '组织与员工', icon: ICON_MAP.User, permission: 'member:view' },
        { path: '/commerce/orders', title: '订单与万级流水', icon: ICON_MAP.Tickets, permission: 'order:view' },
        { path: '/workflow/projects', title: '项目立项与配置', icon: ICON_MAP.EditPen, permission: 'workflow:view' },
      ],
    },
    {
      group: '治理与配置',
      items: [
        { path: '/system/access', title: '权限与数据字典', icon: ICON_MAP.Setting, permission: 'system:view' },
      ],
    },
  ]

  return raw
    .map((g) => ({
      group: g.group,
      items: g.items.filter((it) => !it.permission || checkPermission(it.permission)),
    }))
    .filter((g) => g.items.length > 0)
})

const canEnterScreen = computed(() => checkPermission('screen:view'))

const currentGroup = computed(() => (route.meta?.group as string | undefined) ?? '工作区')
const currentTitle = computed(() => (route.meta?.title as string | undefined) ?? '经营工作台')

function handleRoleChange(nextRole: RoleKey) {
  switchRole(nextRole)
  const requiredPerm = route.meta?.permission as string | undefined
  if (requiredPerm && !checkPermission(requiredPerm)) {
    void router.push('/dashboard')
  }
}

function handleCloseTab(path: string) {
  const nextPath = closeVisitedTab(path)
  if (nextPath && route.path === path) {
    void router.push(nextPath)
  }
}

function handleUserCommand(cmd: string) {
  if (cmd === 'screen') {
    void router.push('/screen')
  } else if (cmd === 'theme') {
    themeDrawerOpen.value = true
  } else if (cmd === 'logout') {
    logout()
    void router.push('/login')
  }
}
</script>

<template>
  <div class="cp-shell">
    <aside class="cp-aside" :class="{ 'is-collapsed': collapsed }">
      <div class="cp-brand">
        <span class="cp-brand-mark">CP</span>
        <div v-if="!collapsed" class="cp-brand-text">
          <div class="cp-brand-name">CloudPulse</div>
          <div class="cp-brand-sub">@vebk/ui v1.0 Console</div>
        </div>
      </div>

      <nav class="cp-nav" aria-label="主导航">
        <div v-for="section in navGroups" :key="section.group">
          <div v-if="!collapsed" class="cp-nav-group-title">{{ section.group }}</div>
          <ElTooltip
            v-for="item in section.items"
            :key="item.path"
            :content="item.title"
            placement="right"
            :disabled="!collapsed"
          >
            <button
              type="button"
              class="cp-nav-item"
              :class="{ 'is-active': route.path === item.path }"
              @click="router.push(item.path)"
            >
              <ElIcon :size="16"><component :is="item.icon" /></ElIcon>
              <span v-if="!collapsed" class="cp-nav-label">{{ item.title }}</span>
            </button>
          </ElTooltip>
        </div>
      </nav>

      <div v-if="canEnterScreen" class="cp-aside-footer">
        <ElTooltip content="进入全屏指挥大屏 (@vebk/screen)" placement="right" :disabled="!collapsed">
          <button type="button" class="cp-screen-entry" @click="router.push('/screen')">
            <ElIcon :size="15"><Monitor /></ElIcon>
            <span v-if="!collapsed" class="cp-screen-label">进入指挥大屏</span>
          </button>
        </ElTooltip>
      </div>
    </aside>

    <div class="cp-main-wrap">
      <header class="cp-topbar">
        <div class="cp-topbar-left">
          <button
            type="button"
            class="cp-icon-btn"
            :aria-label="collapsed ? '展开菜单' : '收起菜单'"
            @click="collapsed = !collapsed"
          >
            <ElIcon :size="16">
              <Expand v-if="collapsed" />
              <Fold v-else />
            </ElIcon>
          </button>

          <div class="cp-breadcrumb">
            <span>CloudPulse</span>
            <span>/</span>
            <span>{{ currentGroup }}</span>
            <span>/</span>
            <span class="cp-breadcrumb-current">{{ currentTitle }}</span>
          </div>
        </div>

        <div class="cp-topbar-right">
          <ElSelect
            :model-value="currentRole"
            size="small"
            style="width: 126px"
            aria-label="切换体验角色"
            @update:model-value="(val) => handleRoleChange(val as RoleKey)"
          >
            <ElOption
              v-for="role in ROLE_LIST"
              :key="role.key"
              :label="role.name"
              :value="role.key"
            />
          </ElSelect>

          <ElRadioGroup
            :model-value="currentLang"
            size="small"
            @update:model-value="(val) => setLang(val as 'zh-cn' | 'en')"
          >
            <ElRadioButton value="zh-cn">中</ElRadioButton>
            <ElRadioButton value="en">EN</ElRadioButton>
          </ElRadioGroup>

          <button
            type="button"
            class="cp-icon-btn"
            title="主题与外观设置"
            aria-label="主题与外观设置"
            @click="themeDrawerOpen = true"
          >
            <ElIcon :size="16"><Brush /></ElIcon>
          </button>

          <ElDropdown trigger="click" @command="handleUserCommand">
            <div class="cp-user-trigger">
              <span class="cp-avatar">{{ currentRoleMeta.avatarText }}</span>
              <div class="cp-user-meta">
                <span class="cp-user-name">{{ currentRoleMeta.userName }}</span>
                <span class="cp-user-role">{{ currentRoleMeta.name }}</span>
              </div>
            </div>
            <template #dropdown>
              <ElDropdownMenu>
                <ElDropdownItem v-if="canEnterScreen" command="screen">
                  <ElIcon><Monitor /></ElIcon>
                  <span>进入实时指挥大屏</span>
                </ElDropdownItem>
                <ElDropdownItem command="theme">
                  <ElIcon><Brush /></ElIcon>
                  <span>主题与密度配置</span>
                </ElDropdownItem>
                <ElDropdownItem divided command="logout">
                  <ElIcon><SwitchButton /></ElIcon>
                  <span>退出登录</span>
                </ElDropdownItem>
              </ElDropdownMenu>
            </template>
          </ElDropdown>
        </div>
      </header>

      <div class="cp-tabsbar">
        <div class="cp-tabs-scroll">
          <div
            v-for="tab in visitedTabs"
            :key="tab.path"
            class="cp-tab-chip"
            :class="{ 'is-active': route.path === tab.path }"
            @click="router.push(tab.path)"
          >
            <span>{{ tab.title }}</span>
            <button
              v-if="!tab.affix"
              type="button"
              class="cp-tab-close"
              :aria-label="`关闭 ${tab.title}`"
              @click.stop="handleCloseTab(tab.path)"
            >
              <ElIcon :size="11"><Close /></ElIcon>
            </button>
          </div>
        </div>

        <ElButton
          v-if="visitedTabs.length > 2"
          link
          size="small"
          type="info"
          @click="closeOtherVisitedTabs(route.path)"
        >
          关闭其他
        </ElButton>
      </div>

      <main class="cp-content">
        <RouterView />
      </main>
    </div>

    <ProDrawer
      v-model="themeDrawerOpen"
      title="品牌主题与外观配置"
      subtitle="由 @vebk/ui useTheme() 驱动，实时同步全站组件与 ECharts 主题"
      size="360px"
      :show-footer="false"
    >
      <div class="cp-theme-section">
        <div class="cp-theme-label">品牌色预设</div>
        <div class="cp-preset-grid">
          <button
            v-for="item in presets"
            :key="item.key"
            type="button"
            class="cp-preset-btn"
            :class="{ 'is-active': preset === item.key }"
            @click="setPreset(item.key as VebkThemePresetKey)"
          >
            <span class="cp-preset-swatch" :style="{ backgroundColor: item.primaryColor }" />
            <span>{{ item.name }}</span>
          </button>
        </div>
      </div>

      <div class="cp-theme-section">
        <div class="cp-theme-label">界面信息密度</div>
        <ElRadioGroup
          :model-value="density"
          size="small"
          @update:model-value="(val) => setDensity(val as VebkThemeDensity)"
        >
          <ElRadioButton value="compact">紧凑 (Compact)</ElRadioButton>
          <ElRadioButton value="default">默认 (Default)</ElRadioButton>
          <ElRadioButton value="comfortable">宽松 (Comfortable)</ElRadioButton>
        </ElRadioGroup>
      </div>

      <div class="cp-theme-section" style="display: flex; align-items: center; justify-content: space-between">
        <span class="cp-theme-label" style="margin-bottom: 0">暗黑模式 (Dark Mode)</span>
        <ElSwitch :model-value="dark" @update:model-value="(v) => setDark(Boolean(v))" />
      </div>

      <ElButton style="width: 100%" @click="resetTheme">恢复默认主题</ElButton>
    </ProDrawer>
  </div>
</template>
