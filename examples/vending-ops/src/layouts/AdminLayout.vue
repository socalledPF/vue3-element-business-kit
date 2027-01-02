<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ElBadge,
  ElBreadcrumb,
  ElBreadcrumbItem,
  ElButton,
  ElDialog,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElEmpty,
  ElIcon,
  ElMenu,
  ElMenuItem,
  ElMessage,
  ElPopover,
  ElRadioButton,
  ElRadioGroup,
  ElSubMenu,
  ElSwitch,
  ElTag,
  ElTooltip,
} from 'element-plus'
import {
  Bell,
  Box,
  Brush,
  Camera,
  Collection,
  Cpu,
  DataBoard,
  Document,
  Expand,
  Fold,
  Grid,
  Key,
  List,
  Memo,
  Monitor,
  Moon,
  OfficeBuilding,
  Operation,
  Postcard,
  Setting,
  Sunny,
  SwitchButton,
  Tickets,
  Timer,
  User,
  UserFilled,
  View,
} from '@element-plus/icons-vue'
import type { VebkThemeDensity, VebkThemePresetKey } from '@vebk/ui'
import { useThemeSingleton } from '@/composables/useThemeSingleton'
import { clearDynamicRoutes } from '@/router'
import { useAppStore } from '@/stores/app'
import type { AppLocale } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import { useDictStore } from '@/stores/dict'
import type { RouterVo } from '@/types/api'
import type { SysNotice } from '@/types/system'
import { resolveAssetUrl } from '@/utils/asset'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const appStore = useAppStore()
const dictStore = useDictStore()

const themeDrawerOpen = ref(false)
const noticeDialogOpen = ref(false)
const activeNotice = ref<SysNotice | null>(null)

const { preset, density, dark, presets, setPreset, setDensity, setDark, resetTheme } =
  useThemeSingleton()

interface MenuTreeNode {
  index: string
  title: string
  icon: Component
  children: MenuTreeNode[]
}

const ICON_MAP: Record<string, Component> = {
  dashboard: DataBoard,
  vending: Box,
  cabinet: Box,
  shopping: Box,
  photo: Camera,
  picture: Camera,
  recognition: Cpu,
  eye: View,
  inspector: UserFilled,
  peoples: UserFilled,
  user: User,
  system: Setting,
  role: Key,
  tree: OfficeBuilding,
  'tree-table': Grid,
  dept: OfficeBuilding,
  post: Postcard,
  dict: Collection,
  edit: Memo,
  config: Operation,
  message: Bell,
  notice: Bell,
  log: Document,
  form: Tickets,
  logininfor: List,
  monitor: Monitor,
  online: UserFilled,
  job: Timer,
  server: Cpu,
  redis: Collection,
  'redis-list': List,
}

function resolveMenuIcon(iconName?: string, path = ''): Component {
  if (iconName && ICON_MAP[iconName]) {
    return ICON_MAP[iconName]
  }
  const normalizedPath = path.toLowerCase()
  for (const [key, comp] of Object.entries(ICON_MAP)) {
    if (normalizedPath.includes(key)) {
      return comp
    }
  }
  return Document
}

function joinMenuPath(parent: string, child: string): string {
  if (child.startsWith('/')) return child
  const base = parent.endsWith('/') ? parent.slice(0, -1) : parent
  return `${base}/${child}`.replace(/\/+/g, '/')
}

function buildMenuTree(items: RouterVo[], parentPath = ''): MenuTreeNode[] {
  const nodes: MenuTreeNode[] = []
  for (const item of items) {
    if (item.hidden) continue
    const fullPath = parentPath ? joinMenuPath(parentPath, item.path) : item.path
    const children = item.children ? buildMenuTree(item.children, fullPath) : []
    nodes.push({
      index: fullPath.startsWith('/') ? fullPath : `/${fullPath}`,
      title: item.meta?.title || item.name || item.path,
      icon: resolveMenuIcon(item.meta?.icon, fullPath),
      children,
    })
  }
  return nodes
}

const dynamicMenuTree = computed<MenuTreeNode[]>(() => buildMenuTree(authStore.routers))

const activeMenuPath = computed(() => route.path)

const breadcrumbs = computed(() => {
  const list: Array<{ title: string; path: string }> = []
  for (const matched of route.matched) {
    const title = typeof matched.meta?.title === 'string' ? matched.meta.title : ''
    if (title && !list.some((item) => item.title === title)) {
      list.push({ title, path: matched.path })
    }
  }
  return list
})

const userAvatarUrl = computed(() => resolveAssetUrl(authStore.avatarPath))
const userInitials = computed(() => {
  const name = authStore.displayName.trim()
  return name ? name.slice(0, 1).toUpperCase() : 'V'
})
const primaryRoleLabel = computed(() => {
  if (authStore.roles.includes('admin')) return '超级管理员'
  if (authStore.user?.roles?.[0]?.roleName) return authStore.user.roles[0].roleName
  return authStore.roles[0] || '操作员'
})

function handleMenuSelect(index: string) {
  if (index && index !== route.path) {
    void router.push(index)
  }
}

function stripHtmlToPlainText(raw?: string): string {
  if (!raw) return '暂无公告内容'
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

async function handleOpenNotice(notice: SysNotice) {
  activeNotice.value = notice
  noticeDialogOpen.value = true
  if (!notice.isRead) {
    try {
      await appStore.markRead(notice.noticeId)
    } catch {
      // Error toast already handled by HTTP layer
    }
  }
}

async function handleMarkAllRead() {
  try {
    await appStore.markAllRead()
    ElMessage.success('已将全部通知标记为已读')
  } catch {
    // Error toast already handled by HTTP layer
  }
}

async function handleUserCommand(cmd: string) {
  if (cmd === 'profile') {
    await router.push('/profile')
  } else if (cmd === 'screen') {
    await router.push('/screen')
  } else if (cmd === 'studio') {
    await router.push('/screen-studio')
  } else if (cmd === 'theme') {
    themeDrawerOpen.value = true
  } else if (cmd === 'logout') {
    await authStore.logout(true)
    clearDynamicRoutes()
    ElMessage.success('已退出登录')
    await router.replace('/login')
  }
}

onMounted(() => {
  void appStore.fetchTopNotices()
  void dictStore.fetchDict('sys_notice_type')
})
</script>

<template>
  <div class="vo-shell">
    <aside class="vo-aside" :class="{ 'is-collapsed': appStore.sidebarCollapsed }">
      <div class="vo-brand" @click="router.push('/dashboard')">
        <span class="vo-brand-mark">VO</span>
        <div v-if="!appStore.sidebarCollapsed">
          <div class="vo-brand-name">VendingOps</div>
          <div class="vo-brand-sub">智能货柜运维平台</div>
        </div>
      </div>

      <div class="vo-menu-scroll">
        <ElMenu
          class="vo-menu"
          :default-active="activeMenuPath"
          :collapse="appStore.sidebarCollapsed"
          :collapse-transition="false"
          unique-opened
          @select="handleMenuSelect"
        >
          <ElMenuItem index="/dashboard">
            <ElIcon><DataBoard /></ElIcon>
            <template #title>运维总览</template>
          </ElMenuItem>

          <template v-for="group in dynamicMenuTree" :key="group.index">
            <ElSubMenu v-if="group.children.length > 0" :index="group.index">
              <template #title>
                <ElIcon><component :is="group.icon" /></ElIcon>
                <span>{{ group.title }}</span>
              </template>

              <template v-for="child in group.children" :key="child.index">
                <ElSubMenu v-if="child.children.length > 0" :index="child.index">
                  <template #title>
                    <ElIcon><component :is="child.icon" /></ElIcon>
                    <span>{{ child.title }}</span>
                  </template>
                  <ElMenuItem
                    v-for="grand in child.children"
                    :key="grand.index"
                    :index="grand.index"
                  >
                    <ElIcon><component :is="grand.icon" /></ElIcon>
                    <template #title>{{ grand.title }}</template>
                  </ElMenuItem>
                </ElSubMenu>

                <ElMenuItem v-else :index="child.index">
                  <ElIcon><component :is="child.icon" /></ElIcon>
                  <template #title>{{ child.title }}</template>
                </ElMenuItem>
              </template>
            </ElSubMenu>

            <ElMenuItem v-else :index="group.index">
              <ElIcon><component :is="group.icon" /></ElIcon>
              <template #title>{{ group.title }}</template>
            </ElMenuItem>
          </template>
        </ElMenu>
      </div>

      <div class="vo-aside-footer">
        <ElTooltip
          content="进入全屏指挥大屏 (@vebk/screen)"
          placement="right"
          :disabled="!appStore.sidebarCollapsed"
        >
          <button type="button" class="vo-screen-btn" @click="router.push('/screen')">
            <ElIcon :size="15"><Monitor /></ElIcon>
            <span v-if="!appStore.sidebarCollapsed">指挥大屏</span>
          </button>
        </ElTooltip>

        <ElTooltip
          content="进入大屏设计器 (@vebk/screen-designer)"
          placement="right"
          :disabled="!appStore.sidebarCollapsed"
        >
          <button
            type="button"
            class="vo-screen-btn is-studio"
            @click="router.push('/screen-studio')"
          >
            <ElIcon :size="15"><Grid /></ElIcon>
            <span v-if="!appStore.sidebarCollapsed">大屏设计器</span>
          </button>
        </ElTooltip>
      </div>
    </aside>

    <div class="vo-main-wrap">
      <header class="vo-topbar">
        <div class="vo-topbar-left">
          <button
            type="button"
            class="vo-icon-btn"
            :aria-label="appStore.sidebarCollapsed ? '展开侧边栏' : '收起侧边栏'"
            @click="appStore.toggleSidebar()"
          >
            <ElIcon :size="16">
              <Expand v-if="appStore.sidebarCollapsed" />
              <Fold v-else />
            </ElIcon>
          </button>

          <ElBreadcrumb separator="/">
            <ElBreadcrumbItem :to="{ path: '/dashboard' }">VendingOps</ElBreadcrumbItem>
            <ElBreadcrumbItem v-for="crumb in breadcrumbs" :key="crumb.path">
              {{ crumb.title }}
            </ElBreadcrumbItem>
          </ElBreadcrumb>
        </div>

        <div class="vo-topbar-right">
          <ElPopover placement="bottom-end" :width="340" trigger="click">
            <template #reference>
              <ElBadge
                :value="appStore.unreadCount"
                :hidden="appStore.unreadCount === 0"
                :max="99"
              >
                <button
                  type="button"
                  class="vo-icon-btn"
                  title="系统通知公告"
                  aria-label="系统通知公告"
                  @click="appStore.fetchTopNotices()"
                >
                  <ElIcon :size="16"><Bell /></ElIcon>
                </button>
              </ElBadge>
            </template>

            <div class="vo-notice-head">
              <span style="font-size: 13px; font-weight: 600">
                通知公告 ({{ appStore.unreadCount }} 未读)
              </span>
              <ElButton
                v-if="appStore.unreadCount > 0"
                link
                type="primary"
                size="small"
                @click="handleMarkAllRead"
              >
                全部已读
              </ElButton>
            </div>

            <div v-if="appStore.notices.length > 0" class="vo-notice-list">
              <button
                v-for="notice in appStore.notices"
                :key="notice.noticeId"
                type="button"
                class="vo-notice-item"
                @click="handleOpenNotice(notice)"
              >
                <div class="vo-notice-row">
                  <span class="vo-notice-title">{{ notice.noticeTitle }}</span>
                  <span v-if="!notice.isRead" class="vo-notice-dot" />
                </div>
                <div class="vo-notice-meta">
                  <ProDictTag :value="notice.noticeType" dict-type="sys_notice_type" mode="text" />
                  <span class="tabular-nums">{{ notice.createTime }}</span>
                </div>
              </button>
            </div>

            <ElEmpty v-else description="暂无系统通知" :image-size="56" />
          </ElPopover>

          <ElRadioGroup
            :model-value="appStore.lang"
            size="small"
            @update:model-value="(val) => appStore.setLang(val as AppLocale)"
          >
            <ElRadioButton value="zh-cn">中</ElRadioButton>
            <ElRadioButton value="en">EN</ElRadioButton>
          </ElRadioGroup>

          <button
            type="button"
            class="vo-icon-btn"
            :title="dark ? '切换亮色模式' : '切换暗黑模式'"
            :aria-label="dark ? '切换亮色模式' : '切换暗黑模式'"
            @click="setDark(!dark)"
          >
            <ElIcon :size="16">
              <Sunny v-if="dark" />
              <Moon v-else />
            </ElIcon>
          </button>

          <button
            type="button"
            class="vo-icon-btn"
            title="主题与密度设置"
            aria-label="主题与密度设置"
            @click="themeDrawerOpen = true"
          >
            <ElIcon :size="16"><Brush /></ElIcon>
          </button>

          <ElDropdown trigger="click" @command="handleUserCommand">
            <div class="vo-user-trigger">
              <span class="vo-avatar">
                <img v-if="userAvatarUrl" :src="userAvatarUrl" :alt="authStore.displayName" />
                <template v-else>{{ userInitials }}</template>
              </span>
              <div class="vo-user-meta">
                <span class="vo-user-name">{{ authStore.displayName }}</span>
                <span class="vo-user-role">{{ primaryRoleLabel }}</span>
              </div>
            </div>
            <template #dropdown>
              <ElDropdownMenu>
                <ElDropdownItem command="profile">
                  <ElIcon><User /></ElIcon>
                  <span>个人中心</span>
                </ElDropdownItem>
                <ElDropdownItem command="screen">
                  <ElIcon><Monitor /></ElIcon>
                  <span>指挥大屏</span>
                </ElDropdownItem>
                <ElDropdownItem command="studio">
                  <ElIcon><Grid /></ElIcon>
                  <span>大屏设计器</span>
                </ElDropdownItem>
                <ElDropdownItem command="theme">
                  <ElIcon><Brush /></ElIcon>
                  <span>主题与密度</span>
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

      <main class="vo-content">
        <RouterView />
      </main>
    </div>

    <ProDrawer
      v-model="themeDrawerOpen"
      title="品牌主题与外观配置"
      subtitle="基于 @vebk/ui useTheme()，支持 5 套品牌色预设、密度与暗黑模式实时联动"
      size="360px"
      :show-footer="false"
    >
      <div class="vo-theme-section">
        <div class="vo-theme-label">品牌色预设</div>
        <div class="vo-preset-grid">
          <button
            v-for="item in presets"
            :key="item.key"
            type="button"
            class="vo-preset-btn"
            :class="{ 'is-active': preset === item.key }"
            @click="setPreset(item.key as VebkThemePresetKey)"
          >
            <span class="vo-preset-swatch" :style="{ backgroundColor: item.primaryColor }" />
            <span>{{ item.name }}</span>
          </button>
        </div>
      </div>

      <div class="vo-theme-section">
        <div class="vo-theme-label">界面信息密度</div>
        <ElRadioGroup
          :model-value="density"
          size="small"
          @update:model-value="(val) => setDensity(val as VebkThemeDensity)"
        >
          <ElRadioButton value="compact">紧凑</ElRadioButton>
          <ElRadioButton value="default">默认</ElRadioButton>
          <ElRadioButton value="comfortable">宽松</ElRadioButton>
        </ElRadioGroup>
      </div>

      <div
        class="vo-theme-section"
        style="display: flex; align-items: center; justify-content: space-between"
      >
        <span class="vo-theme-label" style="margin-bottom: 0">暗黑模式 (Dark Mode)</span>
        <ElSwitch :model-value="dark" @update:model-value="(v) => setDark(Boolean(v))" />
      </div>

      <ElButton style="width: 100%" @click="resetTheme">恢复默认主题</ElButton>
    </ProDrawer>

    <ElDialog
      v-model="noticeDialogOpen"
      :title="activeNotice?.noticeTitle || '通知详情'"
      width="560px"
    >
      <div v-if="activeNotice" style="display: flex; flex-direction: column; gap: 12px">
        <div style="display: flex; align-items: center; gap: 10px; font-size: 12px; color: var(--vo-ink-muted)">
          <ProDictTag :value="activeNotice.noticeType" dict-type="sys_notice_type" />
          <ElTag size="small" :type="activeNotice.isRead ? 'info' : 'success'">
            {{ activeNotice.isRead ? '已读' : '未读' }}
          </ElTag>
          <span>发布人: {{ activeNotice.createBy || '-' }}</span>
          <span class="tabular-nums">{{ activeNotice.createTime || '-' }}</span>
        </div>
        <div
          style="
            padding: 14px 16px;
            border-radius: 8px;
            background-color: var(--el-fill-color-light);
            font-size: 13px;
            line-height: 1.7;
            white-space: pre-wrap;
            color: var(--vo-ink);
          "
        >
          {{ stripHtmlToPlainText(activeNotice.noticeContent) }}
        </div>
      </div>
    </ElDialog>
  </div>
</template>
