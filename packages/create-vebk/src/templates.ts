import type { GeneratedFile, ScaffoldOptions } from './types'

const PUBLISHED_VERSIONS = {
  vebkUi: '^1.3.0',
  vebkCharts: '^1.1.0',
  vebkScreen: '^1.0.2',
  echarts: '^5.6.0',
  elementPlus: '^2.9.5',
  elementPlusIcons: '^2.3.1',
  vue: '^3.5.13',
  vueRouter: '^4.5.0',
  vitePluginVue: '^5.2.1',
  typescript: '^5.7.3',
  unpluginVueComponents: '^28.4.0',
  vite: '^6.2.0',
  vueTsc: '^2.2.8',
} as const

function escapeHtmlText(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\{\{/g, '&#123;&#123;')
    .replace(/\}\}/g, '&#125;&#125;')
}

function buildPackageJson(options: ScaffoldOptions): string {
  const { charts, screen } = options.features
  const needsCharts = charts || screen

  const dependencies: Record<string, string> = {
    '@element-plus/icons-vue': PUBLISHED_VERSIONS.elementPlusIcons,
    ...(needsCharts ? { '@vebk/charts': PUBLISHED_VERSIONS.vebkCharts } : {}),
    ...(screen ? { '@vebk/screen': PUBLISHED_VERSIONS.vebkScreen } : {}),
    '@vebk/ui': PUBLISHED_VERSIONS.vebkUi,
    ...(needsCharts ? { echarts: PUBLISHED_VERSIONS.echarts } : {}),
    'element-plus': PUBLISHED_VERSIONS.elementPlus,
    vue: PUBLISHED_VERSIONS.vue,
    'vue-router': PUBLISHED_VERSIONS.vueRouter,
  }

  const pkg = {
    name: options.packageName,
    version: '0.1.0',
    private: true,
    type: 'module',
    description: `${options.projectName} — Enterprise Vue 3 + Element Plus application scaffolded by @vebk/create`,
    scripts: {
      dev: 'vite --port 5180',
      build: 'vite build',
      preview: 'vite preview --port 4180',
      typecheck: 'vue-tsc --noEmit -p tsconfig.json',
    },
    dependencies,
    devDependencies: {
      '@vitejs/plugin-vue': PUBLISHED_VERSIONS.vitePluginVue,
      typescript: PUBLISHED_VERSIONS.typescript,
      'unplugin-vue-components': PUBLISHED_VERSIONS.unpluginVueComponents,
      vite: PUBLISHED_VERSIONS.vite,
      'vue-tsc': PUBLISHED_VERSIONS.vueTsc,
    },
  }

  return `${JSON.stringify(pkg, null, 2)}\n`
}

function buildTsConfig(options: ScaffoldOptions): string {
  const { charts, screen } = options.features
  const types = ['vite/client', '@vebk/ui/global']
  if (charts || screen) types.push('@vebk/charts/global')
  if (screen) types.push('@vebk/screen/global')

  const config = {
    compilerOptions: {
      target: 'ES2022',
      module: 'ESNext',
      moduleResolution: 'bundler',
      strict: true,
      jsx: 'preserve',
      resolveJsonModule: true,
      isolatedModules: true,
      esModuleInterop: true,
      skipLibCheck: true,
      noEmit: true,
      lib: ['ES2022', 'DOM', 'DOM.Iterable'],
      types,
    },
    include: ['src/**/*.ts', 'src/**/*.vue', 'components.d.ts', 'vite.config.ts'],
  }

  return `${JSON.stringify(config, null, 2)}\n`
}

function buildViteConfig(options: ScaffoldOptions): string {
  const { charts, screen } = options.features
  const resolverImports = ['VebkResolver']
  const resolverEntries = [
    '          ElementPlusResolver({ importStyle: false }),',
    "          VebkResolver({ importStyle: 'css' }),",
  ]
  if (charts || screen) {
    resolverImports.push('VebkChartsResolver')
    resolverEntries.push("          VebkChartsResolver({ importStyle: 'css' }),")
  }
  if (screen) {
    resolverImports.push('VebkScreenResolver')
    resolverEntries.push("          VebkScreenResolver({ importStyle: 'css' }),")
  }

  return `import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { ${resolverImports.join(', ')} } from '@vebk/ui/resolver'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'APP_')
  return {
    base: env.APP_BASE || './',
    plugins: [
      vue(),
      Components({
        dts: 'components.d.ts',
        resolvers: [
${resolverEntries.join('\n')}
        ],
      }),
    ],
    server: {
      port: 5180,
    },
  }
})
`
}

function buildIndexHtml(options: ScaffoldOptions): string {
  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtmlText(options.projectName)} (@vebk/ui)</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
`
}

function buildGitignore(): string {
  return `node_modules
dist
components.d.ts
*.local
.DS_Store
`
}

function buildMainTs(options: ScaffoldOptions): string {
  const { charts, screen, rbac } = options.features
  const needsCharts = charts || screen

  const lines: string[] = [
    "import { createApp } from 'vue'",
    ...(needsCharts ? ["import * as echarts from 'echarts'"] : []),
    "import 'element-plus/dist/index.css'",
    "import 'element-plus/theme-chalk/dark/css-vars.css'",
    "import '@vebk/ui/theme/base.css'",
    "import '@vebk/ui/theme/components/pro-dialog.css'",
    "import '@vebk/ui/theme/components/pro-drawer.css'",
    "import '@vebk/ui/theme/components/pro-form.css'",
    ...(needsCharts ? ["import '@vebk/charts/dist/index.css'"] : []),
    ...(screen ? ["import '@vebk/screen/dist/index.css'"] : []),
    "import './styles/main.css'",
    ...(rbac ? ["import { vPermission } from '@vebk/ui'"] : []),
    ...(needsCharts ? ["import { setEChartsProvider } from '@vebk/charts'"] : []),
    "import App from './App.vue'",
    "import { router } from './router'",
    '',
  ]

  if (needsCharts) {
    lines.push('setEChartsProvider(echarts)', '')
  }

  lines.push('const app = createApp(App)')
  if (rbac) {
    lines.push("app.directive('permission', vPermission)")
  }
  lines.push('app.use(router)', "app.mount('#app')", '')

  return lines.join('\n')
}

function buildThemeStore(options: ScaffoldOptions): string {
  return `import { effectScope } from 'vue'
import { useTheme } from '@vebk/ui'

const themeScope = effectScope(true)
const sharedTheme = themeScope.run(() =>
  useTheme({
    initialPreset: '${options.themePreset}',
    persistenceKey: '${options.packageName}-theme',
  }),
)!

export function useAppTheme() {
  return sharedTheme
}
`
}

function buildLocaleStore(): string {
  return `import { computed, ref } from 'vue'
import elEn from 'element-plus/es/locale/lang/en'
import elZhCn from 'element-plus/es/locale/lang/zh-cn'
import { en as vebkEn, zhCn as vebkZhCn } from '@vebk/ui'

export type AppLang = 'zh-CN' | 'en-US'

const currentLang = ref<AppLang>('zh-CN')

export function useAppLocale() {
  const vebkLocale = computed(() => (currentLang.value === 'zh-CN' ? vebkZhCn : vebkEn))
  const elLocale = computed(() => (currentLang.value === 'zh-CN' ? elZhCn : elEn))

  function toggleLang() {
    currentLang.value = currentLang.value === 'zh-CN' ? 'en-US' : 'zh-CN'
  }

  return {
    lang: currentLang,
    vebkLocale,
    elLocale,
    toggleLang,
  }
}
`
}

function buildAuthStore(): string {
  return `import { computed, ref } from 'vue'

export type RoleCode = 'admin' | 'operator' | 'auditor'

export interface RolePreset {
  code: RoleCode
  label: string
  description: string
  permissions: string[]
}

export const ROLE_PRESETS: Record<RoleCode, RolePreset> = {
  admin: {
    code: 'admin',
    label: '超级管理员',
    description: '拥有全部菜单、数据编辑、批量导出与权限配置权限',
    permissions: ['member:view', 'member:create', 'member:edit', 'member:delete', 'system:manage'],
  },
  operator: {
    code: 'operator',
    label: '业务运营专员',
    description: '允许新增与编辑成员记录，不可删除记录或修改系统角色',
    permissions: ['member:view', 'member:create', 'member:edit'],
  },
  auditor: {
    code: 'auditor',
    label: '只读审计员',
    description: '仅可查阅明细数据，所有写入与删除按钮自动隐藏',
    permissions: ['member:view'],
  },
}

const currentRole = ref<RoleCode>('admin')

export function useAuthStore() {
  const roleMeta = computed(() => ROLE_PRESETS[currentRole.value])
  const permissions = computed(() => roleMeta.value.permissions)

  function switchRole(next: RoleCode) {
    currentRole.value = next
  }

  function checkPermission(code: string | string[], mode: 'some' | 'every' = 'some'): boolean {
    const owned = permissions.value
    const list = Array.isArray(code) ? code : [code]
    return mode === 'every'
      ? list.every((item) => owned.includes(item))
      : list.some((item) => owned.includes(item))
  }

  return {
    currentRole,
    roleMeta,
    permissions,
    switchRole,
    checkPermission,
  }
}
`
}

function buildMockDb(): string {
  return `import { ref } from 'vue'
import type { VebkDictItem } from '@vebk/ui'

export interface DeptFlatNode {
  id: string
  parentId: string | null
  name: string
  code: string
}

export interface MemberRecord {
  id: number
  code: string
  name: string
  department: string
  phone: string
  email: string
  status: 'active' | 'probation' | 'disabled'
  salary: number
  remark?: string
}

export const FLAT_DEPARTMENTS: DeptFlatNode[] = [
  { id: 'hq', parentId: null, name: '集团总部', code: 'hq' },
  { id: 'rd', parentId: 'hq', name: '技术研发中心', code: 'rd' },
  { id: 'pm', parentId: 'hq', name: '产品规划部', code: 'pm' },
  { id: 'ops', parentId: 'hq', name: '运营增长部', code: 'ops' },
  { id: 'fin', parentId: 'hq', name: '财务风控部', code: 'fin' },
]

export const APP_DICTS: Record<string, VebkDictItem[]> = {
  user_status: [
    { label: '在职', value: 'active', tagType: 'success' },
    { label: '试用期', value: 'probation', tagType: 'warning' },
    { label: '已停用', value: 'disabled', tagType: 'danger' },
  ],
  department: [
    { label: '技术研发中心', value: 'rd', tagType: 'primary' },
    { label: '产品规划部', value: 'pm', tagType: 'success' },
    { label: '运营增长部', value: 'ops', tagType: 'warning' },
    { label: '财务风控部', value: 'fin', tagType: 'info' },
  ],
}

export async function fetchAppDict(dictType: string): Promise<VebkDictItem[]> {
  return APP_DICTS[dictType] ?? []
}

export const membersRef = ref<MemberRecord[]>([
  {
    id: 1001,
    code: 'EMP-1001',
    name: '陈知行',
    department: 'rd',
    phone: '13800138001',
    email: 'chen.zhixing@vebk.dev',
    status: 'active',
    salary: 32500.5,
    remark: '前端基础架构负责人',
  },
  {
    id: 1002,
    code: 'EMP-1002',
    name: '林婉清',
    department: 'pm',
    phone: '13912345678',
    email: 'lin.wanqing@vebk.dev',
    status: 'active',
    salary: 26800.25,
    remark: '企业中后台产品总监',
  },
  {
    id: 1003,
    code: 'EMP-1003',
    name: '周远航',
    department: 'ops',
    phone: '13688886666',
    email: 'zhou.yuanhang@vebk.dev',
    status: 'probation',
    salary: 18500.75,
    remark: '华东区增长经理',
  },
  {
    id: 1004,
    code: 'EMP-1004',
    name: '苏明月',
    department: 'fin',
    phone: '13799990001',
    email: 'su.mingyue@vebk.dev',
    status: 'active',
    salary: 24200,
    remark: '资金核算与合规审计',
  },
  {
    id: 1005,
    code: 'EMP-1005',
    name: '赵承志',
    department: 'rd',
    phone: '13522223333',
    email: 'zhao.chengzhi@vebk.dev',
    status: 'disabled',
    salary: 21000,
    remark: '已调岗归档',
  },
])

let nextId = 1006

export async function mockFetchMembers(params: Record<string, any>) {
  const { page = 1, pageSize = 10, name, department, status } = params
  let list = [...membersRef.value]
  if (name) {
    const keyword = String(name).trim().toLowerCase()
    list = list.filter(
      (item) =>
        item.name.toLowerCase().includes(keyword) || item.code.toLowerCase().includes(keyword),
    )
  }
  if (department && department !== 'hq') {
    list = list.filter((item) => item.department === department)
  }
  if (status) {
    list = list.filter((item) => item.status === status)
  }
  const start = (Number(page) - 1) * Number(pageSize)
  return {
    list: list.slice(start, start + Number(pageSize)),
    total: list.length,
  }
}

export async function mockSaveMember(payload: Partial<MemberRecord> & { id?: number }) {
  if (payload.id) {
    const idx = membersRef.value.findIndex((m) => m.id === payload.id)
    if (idx >= 0) {
      membersRef.value[idx] = { ...membersRef.value[idx], ...payload }
      return membersRef.value[idx]
    }
  }
  const id = nextId++
  const created: MemberRecord = {
    id,
    code: \`EMP-\${id}\`,
    name: payload.name ?? '新成员',
    department: payload.department ?? 'rd',
    phone: payload.phone ?? '13800000000',
    email: payload.email ?? \`user\${id}@vebk.dev\`,
    status: (payload.status as MemberRecord['status']) ?? 'active',
    salary: Number(payload.salary ?? 20000),
    remark: payload.remark ?? '',
  }
  membersRef.value.unshift(created)
  return created
}

export async function mockDeleteMember(id: number) {
  membersRef.value = membersRef.value.filter((item) => item.id !== id)
}
`
}

function buildAppVue(options: ScaffoldOptions): string {
  const { rbac, i18n } = options.features
  const imports: string[] = [
    "import { RouterView } from 'vue-router'",
    "import { fetchAppDict } from './mock/db'",
    "import { useAppTheme } from './store/theme'",
  ]
  if (rbac) imports.push("import { useAuthStore } from './store/auth'")
  if (i18n) imports.push("import { useAppLocale } from './store/locale'")

  const setupLines: string[] = ['useAppTheme()']
  if (rbac) setupLines.push('const { checkPermission } = useAuthStore()')
  if (i18n) setupLines.push('const { vebkLocale, elLocale } = useAppLocale()')

  const providerAttrs: string[] = [':dict="{ request: fetchAppDict }"']
  if (i18n) {
    providerAttrs.push(':locale="vebkLocale"', ':el-locale="elLocale"')
  }
  if (rbac) {
    providerAttrs.push(':permission="{ hasPermission: checkPermission }"')
  }

  return `<script setup lang="ts">
${imports.join('\n')}

${setupLines.join('\n')}
</script>

<template>
  <ProConfigProvider
    ${providerAttrs.join('\n    ')}
  >
    <RouterView />
  </ProConfigProvider>
</template>
`
}

function buildRouterTs(options: ScaffoldOptions): string {
  const { charts, screen, rbac } = options.features
  const defaultRedirect = charts ? '/dashboard' : '/members'

  const childRoutes: string[] = []
  if (charts) {
    childRoutes.push(`      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('../views/DashboardView.vue'),
        meta: { title: '经营看板' },
      },`)
  }
  childRoutes.push(`      {
        path: 'members',
        name: 'Members',
        component: () => import('../views/MembersView.vue'),
        meta: { title: '组织与成员' },
      },`)
  if (rbac) {
    childRoutes.push(`      {
        path: 'system-access',
        name: 'SystemAccess',
        component: () => import('../views/SystemAccessView.vue'),
        meta: { title: '权限中心' },
      },`)
  }

  const rootRoutes: string[] = [
    `  {
    path: '/',
    component: AdminLayout,
    redirect: '${defaultRedirect}',
    children: [
${childRoutes.join('\n')}
    ],
  },`,
  ]

  if (screen) {
    rootRoutes.push(`  {
    path: '/screen',
    name: 'BigScreen',
    component: () => import('../views/BigScreenView.vue'),
    meta: { title: '实时指挥大屏' },
  },`)
  }

  return `import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import AdminLayout from '../layout/AdminLayout.vue'

const routes: RouteRecordRaw[] = [
${rootRoutes.join('\n')}
]

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
})
`
}

function buildAdminLayoutVue(options: ScaffoldOptions): string {
  const { charts, screen, rbac, i18n } = options.features

  const navItems: string[] = []
  if (charts) {
    navItems.push(`  { path: '/dashboard', label: '经营看板' },`)
  }
  navItems.push(`  { path: '/members', label: '组织与成员' },`)
  if (rbac) {
    navItems.push(`  { path: '/system-access', label: '权限中心' },`)
  }
  if (screen) {
    navItems.push(`  { path: '/screen', label: '实时指挥大屏' },`)
  }

  const imports = [
    "import { computed } from 'vue'",
    "import { RouterView, useRoute, useRouter } from 'vue-router'",
    "import { ElButton, ElOption, ElSelect, ElSwitch, ElTag } from 'element-plus'",
    "import { VEBK_THEME_PRESETS } from '@vebk/ui'",
    "import type { VebkThemePresetKey } from '@vebk/ui'",
    "import { useAppTheme } from '../store/theme'",
  ]
  if (rbac) {
    imports.push("import { ROLE_PRESETS, useAuthStore } from '../store/auth'")
    imports.push("import type { RoleCode } from '../store/auth'")
  }
  if (i18n) {
    imports.push("import { useAppLocale } from '../store/locale'")
  }

  const setupLines = [
    'const route = useRoute()',
    'const router = useRouter()',
    'const { preset, dark, setPreset, setDark } = useAppTheme()',
    'const themeOptions = Object.values(VEBK_THEME_PRESETS)',
  ]
  if (rbac) {
    setupLines.push('const { currentRole, switchRole } = useAuthStore()')
    setupLines.push('const roleList = Object.values(ROLE_PRESETS)')
  }
  if (i18n) {
    setupLines.push('const { lang, toggleLang } = useAppLocale()')
  }

  const headerControls: string[] = []
  if (rbac) {
    headerControls.push(`        <ElSelect
          :model-value="currentRole"
          size="small"
          style="width: 140px"
          @update:model-value="(val) => switchRole(val as RoleCode)"
        >
          <ElOption
            v-for="role in roleList"
            :key="role.code"
            :label="role.label"
            :value="role.code"
          />
        </ElSelect>`)
  }
  headerControls.push(`        <ElSelect
          :model-value="preset"
          size="small"
          style="width: 136px"
          @update:model-value="(val) => setPreset(val as VebkThemePresetKey)"
        >
          <ElOption
            v-for="item in themeOptions"
            :key="item.key"
            :label="item.name"
            :value="item.key"
          />
        </ElSelect>`)
  if (i18n) {
    headerControls.push(`        <ElButton size="small" @click="toggleLang">
          {{ lang === 'zh-CN' ? 'EN' : '中文' }}
        </ElButton>`)
  }
  headerControls.push(`        <ElSwitch
          :model-value="dark"
          inline-prompt
          active-text="暗"
          inactive-text="亮"
          @update:model-value="(val) => setDark(Boolean(val))"
        />`)

  return `<script setup lang="ts">
${imports.join('\n')}

${setupLines.join('\n')}

const navItems = [
${navItems.join('\n')}
]

const currentTitle = computed(() => String(route.meta.title ?? ${JSON.stringify(options.projectName).replace(/</g, '\\u003c')}))
</script>

<template>
  <div class="app-shell">
    <aside class="app-sidebar">
      <div class="app-brand">
        <span class="app-brand__dot" />
        <span class="app-brand__name">${escapeHtmlText(options.projectName)}</span>
      </div>
      <nav class="app-nav">
        <button
          v-for="item in navItems"
          :key="item.path"
          type="button"
          class="app-nav__item"
          :class="{ 'is-active': route.path === item.path }"
          @click="router.push(item.path)"
        >
          {{ item.label }}
        </button>
      </nav>
      <div class="app-sidebar__foot">
        <ElTag size="small" effect="plain">@vebk/ui</ElTag>
      </div>
    </aside>

    <div class="app-main">
      <header class="app-header">
        <strong class="app-header__title">{{ currentTitle }}</strong>
        <div class="app-header__tools">
${headerControls.join('\n')}
        </div>
      </header>
      <main class="app-content">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  min-height: 100vh;
  background: var(--el-bg-color-page);
  color: var(--el-text-color-primary);
}

.app-sidebar {
  width: 224px;
  flex: none;
  display: flex;
  flex-direction: column;
  padding: 16px 12px;
  background: var(--el-bg-color);
  border-right: 1px solid var(--el-border-color-lighter);
}

.app-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px 18px;
  font-size: 16px;
  font-weight: 700;
}

.app-brand__dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--el-color-primary);
}

.app-nav {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
}

.app-nav__item {
  width: 100%;
  text-align: left;
  padding: 10px 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--el-text-color-regular);
  font-size: 14px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.app-nav__item:hover {
  background: var(--el-fill-color-light);
}

.app-nav__item.is-active {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-weight: 600;
}

.app-sidebar__foot {
  padding: 12px 10px 0;
  border-top: 1px solid var(--el-border-color-lighter);
}

.app-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.app-header {
  height: 56px;
  padding: 0 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.app-header__title {
  font-size: 15px;
}

.app-header__tools {
  display: flex;
  align-items: center;
  gap: 10px;
}

.app-content {
  flex: 1;
  min-width: 0;
  padding: 16px;
}
</style>
`
}

function buildMembersViewVue(options: ScaffoldOptions): string {
  const { rbac } = options.features
  const createBtnDirective = rbac ? ` v-permission="'member:create'"` : ''
  const editPermField = rbac ? ` permission: 'member:edit',` : ''
  const deletePermField = rbac ? ` permission: 'member:delete',` : ''

  return `<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElMessage, ElTree } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { useProDialog } from '@vebk/ui'
import type { ProDescriptionItem, ProFormSchema, ProTable, ProTableColumn } from '@vebk/ui'
import { createBusinessValidators, listToTree, moneyToChinese, safeSum } from '@vebk/ui/utils'
import {
  FLAT_DEPARTMENTS,
  membersRef,
  mockDeleteMember,
  mockFetchMembers,
  mockSaveMember,
} from '../mock/db'
import type { MemberRecord } from '../mock/db'

const tableRef = ref<InstanceType<typeof ProTable>>()
const { open: openDialog } = useProDialog()

const selectedDept = ref('hq')
const detailOpen = ref(false)
const activeRecord = ref<MemberRecord | null>(null)

const deptTree = computed(() =>
  listToTree(FLAT_DEPARTMENTS, { idKey: 'id', parentIdKey: 'parentId' }),
)

const totalPayroll = computed(() => safeSum(membersRef.value.map((m) => m.salary)))

const defaultParams = computed(() =>
  selectedDept.value === 'hq' ? {} : { department: selectedDept.value },
)

const v = createBusinessValidators({ trigger: 'blur' })

const memberSchemas: ProFormSchema[] = [
  { prop: 'name', label: '员工姓名', required: true, colSpan: 12 },
  {
    prop: 'department',
    label: '所属部门',
    valueType: 'select',
    dictType: 'department',
    required: true,
    colSpan: 12,
  },
  {
    prop: 'status',
    label: '在职状态',
    valueType: 'select',
    dictType: 'user_status',
    required: true,
    colSpan: 12,
  },
  {
    prop: 'salary',
    label: '月薪标准',
    valueType: 'number',
    defaultValue: 20000,
    rules: [v.moneyRange({ required: true, min: 3000, max: 500000 })],
    fieldProps: { min: 3000, step: 1000 },
    colSpan: 12,
  },
  { prop: 'phone', label: '手机号', rules: [v.phone({ required: true })], colSpan: 12 },
  { prop: 'email', label: '企业邮箱', rules: [v.email({ required: true })], colSpan: 12 },
  { prop: 'remark', label: '岗位说明', valueType: 'textarea', colSpan: 24 },
]

const columns: ProTableColumn<MemberRecord>[] = [
  { prop: 'code', label: '工号', width: 120 },
  { prop: 'name', label: '姓名', search: true, editable: { required: true }, minWidth: 110 },
  {
    prop: 'department',
    label: '部门',
    valueType: 'dict',
    dictType: 'department',
    minWidth: 130,
  },
  {
    prop: 'status',
    label: '状态',
    valueType: 'dict',
    dictType: 'user_status',
    dictMode: 'dot',
    search: true,
    width: 110,
  },
  { prop: 'phone', label: '手机号', width: 140 },
  {
    prop: 'salary',
    label: '月薪',
    valueType: 'money',
    summary: 'sum',
    width: 140,
  },
  {
    prop: 'actions',
    label: '操作',
    valueType: 'action',
    width: 200,
    actions: (row) => [
      {
        key: 'view',
        label: '详情',
        onClick: () => {
          activeRecord.value = row
          detailOpen.value = true
        },
      },
      {
        key: 'edit',
        label: '编辑',${editPermField}
        onClick: () => openMemberModal(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',${deletePermField}
        confirm: \`确定删除员工 \${row.name} 吗？\`,
        onClick: async () => {
          await mockDeleteMember(row.id)
          ElMessage.success('已删除成员')
          await tableRef.value?.reload()
        },
      },
    ],
  },
]

const detailItems: ProDescriptionItem<MemberRecord>[] = [
  { prop: 'code', label: '工号', copyable: true },
  { prop: 'name', label: '姓名' },
  { prop: 'department', label: '所属部门', valueType: 'dict', dictType: 'department' },
  { prop: 'status', label: '状态', valueType: 'dict', dictType: 'user_status' },
  { prop: 'phone', label: '手机号', desensitize: 'phone' },
  { prop: 'email', label: '企业邮箱', copyable: true },
  { prop: 'salary', label: '月薪标准', valueType: 'money' },
  { prop: 'remark', label: '岗位说明', span: 2 },
]

async function openMemberModal(record?: MemberRecord) {
  await openDialog({
    title: record ? \`编辑员工 — \${record.name}\` : '新增企业成员',
    width: '620px',
    formSchemas: memberSchemas,
    initialValues: record ? { ...record } : { department: 'rd', status: 'active', salary: 20000 },
    onConfirm: async (values) => {
      await mockSaveMember({ ...values, id: record?.id })
      ElMessage.success(record ? '成员信息已更新' : '已新增企业成员')
      await tableRef.value?.reload()
    },
  })
}

function handleDeptSelect(node: { code?: string }) {
  selectedDept.value = node.code ?? 'hq'
  void tableRef.value?.reload()
}
</script>

<template>
  <ProPageLayout
    title="组织与成员管理"
    :subtitle="\`基于 ProSplitLayout + ProTable + @vebk/ui/utils | 月度薪酬合计：\${moneyToChinese(totalPayroll)}\`"
  >
    <template #extra>
      <ElButton${createBtnDirective} type="primary" :icon="Plus" @click="openMemberModal()">
        新增成员
      </ElButton>
    </template>

    <ProSplitLayout left-title="组织架构" :left-width="230" collapsible resizable>
      <template #left>
        <ElTree
          :data="deptTree"
          node-key="id"
          default-expand-all
          highlight-current
          :props="{ label: 'name', children: 'children' }"
          @node-click="handleDeptSelect"
        />
      </template>

      <ProTable
        ref="tableRef"
        row-key="id"
        :columns="columns"
        :request="mockFetchMembers"
        :params="defaultParams"
        show-summary
        exportable
        persistence-key="${options.packageName}-members-table"
      />
    </ProSplitLayout>

    <ProDrawer v-model="detailOpen" title="成员档案详情" size="520px">
      <ProDescriptions
        v-if="activeRecord"
        :data="activeRecord"
        :items="detailItems"
        :column="2"
        border
      />
    </ProDrawer>
  </ProPageLayout>
</template>
`
}

function buildDashboardViewVue(): string {
  return `<script setup lang="ts">
import { computed } from 'vue'
import { formatMoney } from '@vebk/ui'
import { safeSum } from '@vebk/ui/utils'
import { membersRef } from '../mock/db'
import { useAppTheme } from '../store/theme'

const { primaryColor } = useAppTheme()

const totalPayroll = computed(() => safeSum(membersRef.value.map((m) => m.salary)))
const activeCount = computed(() => membersRef.value.filter((m) => m.status === 'active').length)

const revenueOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  legend: { top: 0, right: 0 },
  grid: { left: 48, right: 20, top: 36, bottom: 26 },
  xAxis: { type: 'category', data: ['1月', '2月', '3月', '4月', '5月', '6月'] },
  yAxis: { type: 'value', name: '万元' },
  series: [
    {
      name: '平台营收',
      type: 'bar',
      barWidth: 22,
      itemStyle: { color: primaryColor.value, borderRadius: [4, 4, 0, 0] },
      data: [128, 152, 174, 198, 224, 268],
    },
    {
      name: '净增 ARR',
      type: 'line',
      smooth: true,
      itemStyle: { color: '#0f9d58' },
      data: [42, 54, 66, 78, 92, 118],
    },
  ],
}))

const deptMixOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}: {c}人 ({d}%)' },
  legend: { bottom: 0 },
  series: [
    {
      name: '部门人数',
      type: 'pie',
      radius: ['42%', '64%'],
      center: ['50%', '44%'],
      data: [
        { value: 42, name: '技术研发中心', itemStyle: { color: primaryColor.value } },
        { value: 18, name: '产品规划部', itemStyle: { color: '#0f9d58' } },
        { value: 24, name: '运营增长部', itemStyle: { color: '#d97706' } },
        { value: 12, name: '财务风控部', itemStyle: { color: '#6366f1' } },
      ],
    },
  ],
}))
</script>

<template>
  <ProPageLayout title="经营分析看板" subtitle="由 @vebk/charts ProStatCard 与 ProChart 驱动">
    <div class="kpi-grid">
      <ProStatCard
        title="月度订阅 GMV"
        :value="2684500"
        prefix="¥"
        :trend="14.6"
        trend-label="环比上月"
        :sparkline="[168, 184, 196, 215, 242, 268]"
      />
      <ProStatCard
        title="团队月度薪酬基线"
        :value="formatMoney(totalPayroll)"
        :trend="4.2"
        trend-label="BigInt 精准聚合"
        :sparkline="[98, 102, 105, 112, 118, 123]"
      />
      <ProStatCard
        title="在职核心成员"
        :value="activeCount"
        suffix="人"
        :trend="8.3"
        trend-label="组织活跃度"
        :sparkline="[2, 3, 3, 4, 4, 5]"
      />
      <ProStatCard
        title="SLA 可用性"
        value="99.98%"
        :trend="0.02"
        trend-label="30 天滚动窗口"
        :sparkline="[99.92, 99.95, 99.96, 99.97, 99.98, 99.98]"
      />
    </div>

    <div class="chart-grid">
      <ProChart title="营收与 ARR 趋势" :option="revenueOption" height="320px" />
      <ProChart title="组织人员结构" :option="deptMixOption" height="320px" />
    </div>
  </ProPageLayout>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 14px;
  margin-bottom: 16px;
}

.chart-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
  gap: 14px;
}
</style>
`
}

function buildBigScreenViewVue(): string {
  return `<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts'
import { ElButton, ElRadioButton, ElRadioGroup } from 'element-plus'
import type { ScreenSchema, ScreenThemeKey } from '@vebk/screen'

const router = useRouter()
const theme = ref<ScreenThemeKey>('cyber-dark')

const schema = computed<ScreenSchema>(() => ({
  id: 'enterprise-command-screen',
  title: '企业实时运营指挥舱',
  subtitle: '由 @vebk/screen ScreenRenderer 驱动 | 1920x1080 等比自适应缩放',
  theme: theme.value,
  headerVariant: 'tech',
  scaleMode: 'fit',
  designWidth: 1920,
  designHeight: 1080,
  gridColumns: 24,
  gridGap: 14,
  gridRowTemplate: '124px minmax(0, 1.1fr) minmax(0, 1fr)',
  nodes: [
    {
      id: 'kpi-gmv',
      type: 'metric-card',
      grid: { colSpan: 6 },
      props: {
        title: '今日实时 GMV',
        value: 5286400,
        prefix: '¥',
        trend: 15.8,
        trendLabel: '环比昨日',
        tileMode: true,
      },
    },
    {
      id: 'kpi-tenants',
      type: 'metric-card',
      grid: { colSpan: 6 },
      props: {
        title: '活跃企业租户',
        value: 1642,
        unit: '家',
        trend: 10.4,
        trendLabel: '续约率 96.2%',
      },
    },
    {
      id: 'kpi-qps',
      type: 'metric-card',
      grid: { colSpan: 6 },
      props: {
        title: '网关实时 QPS',
        value: 48620,
        unit: 'req/s',
        trend: 6.2,
        trendLabel: 'P99 延迟 18ms',
      },
    },
    {
      id: 'kpi-sla',
      type: 'metric-card',
      grid: { colSpan: 6 },
      props: {
        title: '核心集群 SLA',
        value: 99.99,
        unit: '%',
        decimals: 2,
        trend: 0.01,
        trendLabel: '零一级告警',
      },
    },
    {
      id: 'region-rank',
      type: 'rank-bar',
      title: '大区营收贡献排行',
      grid: { colSpan: 10, rowSpan: 2 },
      props: {
        items: [
          { label: '华东一区', value: 1860, unit: '万' },
          { label: '华南一区', value: 1420, unit: '万' },
          { label: '华北二区', value: 1180, unit: '万' },
          { label: '新加坡亚太', value: 826, unit: '万' },
        ],
      },
    },
    {
      id: 'live-events',
      type: 'scroll-board',
      title: '实时集群调度日志',
      grid: { colSpan: 14, rowSpan: 2 },
      props: {
        columns: [
          { prop: 'time', label: '时间', width: 120 },
          { prop: 'region', label: '区域', width: 140 },
          { prop: 'event', label: '事件摘要' },
          { prop: 'level', label: '状态', width: 110 },
        ],
        rows: [
          { time: '14:02:18', region: '华东一区', event: '自动弹性扩容完成 (+8 Pod)', level: '正常' },
          { time: '14:01:45', region: '华南一区', event: '订单结算批处理耗时 1.2s', level: '正常' },
          { time: '14:00:12', region: '新加坡亚太', event: '边缘节点缓存命中率 98.6%', level: '优' },
          { time: '13:58:30', region: '华北二区', event: '数据库只读副本健康巡检通过', level: '正常' },
        ],
      },
    },
  ],
}))
</script>

<template>
  <div class="screen-page">
    <div class="screen-toolbar">
      <ElButton size="small" @click="router.push('/')">返回管理后台</ElButton>
      <ElRadioGroup v-model="theme" size="small">
        <ElRadioButton value="cyber-dark">赛博深空</ElRadioButton>
        <ElRadioButton value="command-blue">指挥深蓝</ElRadioButton>
        <ElRadioButton value="emerald-ops">态势翡翠</ElRadioButton>
      </ElRadioGroup>
    </div>

    <div class="screen-stage">
      <ScreenRenderer :schema="schema" :echarts="echarts" height="100%" />
    </div>
  </div>
</template>

<style scoped>
.screen-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #060b19;
}

.screen-toolbar {
  height: 48px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #0c1428;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.screen-stage {
  flex: 1;
  min-height: 0;
}
</style>
`
}

function buildSystemAccessViewVue(): string {
  return `<script setup lang="ts">
import { ElButton, ElCard, ElTag } from 'element-plus'
import { usePermission } from '@vebk/ui'
import { ROLE_PRESETS, useAuthStore } from '../store/auth'
import type { RoleCode } from '../store/auth'

const { currentRole, roleMeta, switchRole } = useAuthStore()
const { hasPermission } = usePermission()

const roles = Object.values(ROLE_PRESETS)
const allCodes = ['member:view', 'member:create', 'member:edit', 'member:delete', 'system:manage']
</script>

<template>
  <ProPageLayout
    title="RBAC 权限中心"
    subtitle="联动 ProConfigProvider.permission、usePermission() 与 v-permission 指令"
  >
    <div class="role-grid">
      <ElCard
        v-for="role in roles"
        :key="role.code"
        shadow="hover"
        :class="{ 'is-selected': currentRole === role.code }"
      >
        <template #header>
          <div class="role-head">
            <strong>{{ role.label }}</strong>
            <ElButton
              size="small"
              :type="currentRole === role.code ? 'primary' : 'default'"
              @click="switchRole(role.code as RoleCode)"
            >
              {{ currentRole === role.code ? '当前角色' : '切换体验' }}
            </ElButton>
          </div>
        </template>
        <p class="role-desc">{{ role.description }}</p>
        <div class="role-tags">
          <ElTag v-for="code in role.permissions" :key="code" size="small" effect="plain">
            {{ code }}
          </ElTag>
        </div>
      </ElCard>
    </div>

    <ElCard style="margin-top: 16px">
      <template #header>
        <strong>实时权限探针（当前角色：{{ roleMeta.label }}）</strong>
      </template>
      <div class="probe-list">
        <div v-for="code in allCodes" :key="code" class="probe-item">
          <code>{{ code }}</code>
          <ElTag :type="hasPermission(code) ? 'success' : 'info'" size="small">
            {{ hasPermission(code) ? '已授权' : '无权限' }}
          </ElTag>
        </div>
      </div>
    </ElCard>
  </ProPageLayout>
</template>

<style scoped>
.role-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 14px;
}

.is-selected {
  border-color: var(--el-color-primary);
}

.role-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.role-desc {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.role-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.probe-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.probe-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 6px;
  background: var(--el-fill-color-light);
}
</style>
`
}

function buildMainCss(): string {
  return `* {
  box-sizing: border-box;
}

html,
body,
#app {
  margin: 0;
  padding: 0;
  min-height: 100vh;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'PingFang SC', 'Microsoft YaHei', sans-serif;
}
`
}

function buildAgentsMd(options: ScaffoldOptions): string {
  const { charts, screen } = options.features
  const installed = ['@vebk/ui']
  if (charts || screen) installed.push('@vebk/charts')
  if (screen) installed.push('@vebk/screen')

  return `# AI Coding Assistant Guide (${options.projectName})

This project uses ${installed.join(', ')} with Vue 3 and Element Plus.

## Recommended AI Context Sources

1. **Local MCP Server (\`@vebk/mcp\`)**: Configure \`npx -y @vebk/mcp\` in Cursor / Claude Code / Antigravity to query component props, slots, expose methods, business utils, and generate standard page scaffolds.
2. **Bundled \`llms.txt\`**: Read \`node_modules/@vebk/ui/llms.txt\` and \`node_modules/@vebk/ui/component-schema.json\` before writing new pages.

## Key Guardrails

- Prefer \`ProTable\` (columns + search + valueType + actions + showSummary) instead of manually assembling \`ElForm\` + \`ElTable\` + \`ElPagination\`.
- Prefer \`useProDialog()\` / \`useProDrawer()\` inside \`<script setup>\` so dialogs inherit \`ProConfigProvider\` context.
- Use \`@vebk/ui/utils\` (\`createBusinessValidators\`, \`safeSum\`, \`moneyToChinese\`, \`listToTree\`) for enterprise validation, BigInt currency precision, and tree conversion.
`
}

function buildProjectReadme(options: ScaffoldOptions): string {
  const pm = options.packageManager
  const installCmd = pm === 'npm' ? 'npm install' : `${pm} install`
  const runPrefix = pm === 'npm' ? 'npm run' : pm
  const enabledList = [
    '`@vebk/ui` + `@vebk/ui/utils` (ProTable / ProForm / ProSplitLayout / useProDialog / Validators / BigInt Finance)',
    ...(options.features.charts ? ['`@vebk/charts` (ProStatCard / ProChart + ECharts)'] : []),
    ...(options.features.screen ? ['`@vebk/screen` (1920x1080 ScreenRenderer Big-Screen Cockpit)'] : []),
    ...(options.features.rbac ? ['RBAC (`ProConfigProvider.permission` + `usePermission` + `v-permission`)'] : []),
    ...(options.features.i18n ? ['i18n (`zh-CN` / `en-US` runtime locale switcher)'] : []),
  ]

  return `# ${options.projectName}

Enterprise Vue 3 + Element Plus admin project scaffolded with \`@vebk/create\`.

## Enabled Modules

${enabledList.map((item) => `- ${item}`).join('\n')}

## Quick Start

\`\`\`bash
${installCmd}
${runPrefix} dev
\`\`\`

## Scripts

- \`${runPrefix} dev\`: Start Vite dev server on port 5180
- \`${runPrefix} typecheck\`: Run strict \`vue-tsc\` check
- \`${runPrefix} build\`: Build production bundle
`
}

export function buildProjectFiles(options: ScaffoldOptions): GeneratedFile[] {
  const files: GeneratedFile[] = [
    { path: 'package.json', content: buildPackageJson(options) },
    { path: 'tsconfig.json', content: buildTsConfig(options) },
    { path: 'vite.config.ts', content: buildViteConfig(options) },
    { path: 'index.html', content: buildIndexHtml(options) },
    { path: '.gitignore', content: buildGitignore() },
    { path: 'README.md', content: buildProjectReadme(options) },
    { path: 'AGENTS.md', content: buildAgentsMd(options) },
    { path: 'src/main.ts', content: buildMainTs(options) },
    { path: 'src/App.vue', content: buildAppVue(options) },
    { path: 'src/styles/main.css', content: buildMainCss() },
    { path: 'src/store/theme.ts', content: buildThemeStore(options) },
    { path: 'src/mock/db.ts', content: buildMockDb() },
    { path: 'src/router/index.ts', content: buildRouterTs(options) },
    { path: 'src/layout/AdminLayout.vue', content: buildAdminLayoutVue(options) },
    { path: 'src/views/MembersView.vue', content: buildMembersViewVue(options) },
  ]

  if (options.features.i18n) {
    files.push({ path: 'src/store/locale.ts', content: buildLocaleStore() })
  }
  if (options.features.rbac) {
    files.push({ path: 'src/store/auth.ts', content: buildAuthStore() })
    files.push({ path: 'src/views/SystemAccessView.vue', content: buildSystemAccessViewVue() })
  }
  if (options.features.charts) {
    files.push({ path: 'src/views/DashboardView.vue', content: buildDashboardViewVue() })
  }
  if (options.features.screen) {
    files.push({ path: 'src/views/BigScreenView.vue', content: buildBigScreenViewVue() })
  }

  if (options.packageManager === 'pnpm') {
    files.push({
      path: 'pnpm-workspace.yaml',
      content: 'allowBuilds:\n  esbuild: true\n',
    })
  }

  return files
}
