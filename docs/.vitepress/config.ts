import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitepress'
import { createDemoContainerPlugin } from './plugins/demo-container'

const docsDir = fileURLToPath(new URL('..', import.meta.url))
const rootDir = resolve(docsDir, '..')
const examplesDir = resolve(docsDir, 'examples')

export default defineConfig({
  base: process.env.DOCS_BASE || '/',
  lang: 'zh-CN',
  title: '@vebk/ui',
  description: '基于 Vue 3 + Element Plus 的企业级前端业务组件库',
  themeConfig: {
    nav: [
      { text: '指南', link: '/guide/getting-started' },
      { text: '组件', link: '/components/pro-table' },
      { text: 'Hooks', link: '/hooks/overview' },
      { text: '路线图', link: '/guide/roadmap' },
      { text: '在线 Playground', link: '/playground' },
      { text: '大屏编排器', link: '/screen-studio' },
      { text: '在线体验 Demo', link: 'https://socalledpf.github.io/vue3-element-business-kit/demo/' },
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/socalledPF/vue3-element-business-kit' },
    ],
    sidebar: {
      '/guide/': [
        {
          text: '开发指南',
          items: [
            { text: '快速开始', link: '/guide/getting-started' },
            { text: 'Quick Start (EN)', link: '/guide/getting-started-en' },
            { text: '架构设计 (Architecture)', link: '/guide/architecture' },
            { text: '按需引入 (Resolver)', link: '/guide/on-demand' },
            { text: '全局配置与暗黑主题', link: '/guide/config-provider' },
            { text: '多品牌主题预设 (useTheme)', link: '/guide/theme-presets' },
            { text: 'Nuxt 3 / SSR 零水合指南', link: '/guide/ssr-nuxt' },
            { text: '微前端沙箱兼容 (qiankun/Wujie)', link: '/guide/micro-frontend' },
            { text: '业务工具集 (@vebk/ui/utils)', link: '/guide/utils' },
            { text: '国际化 (i18n)', link: '/guide/i18n' },
            { text: 'AI-Native 研发套件', link: '/guide/ai-native' },
            { text: '私有源发布指南', link: '/guide/private-registry' },
            { text: 'v1.0 升级迁移与稳定契约', link: '/guide/migration-v1' },
            { text: '迭代路线图 (Roadmap)', link: '/guide/roadmap' },
          ],
        },
      ],
      '/hooks/': [
        {
          text: '无头业务 Hooks',
          items: [{ text: 'Hooks 总览与 API', link: '/hooks/overview' }],
        },
      ],
      '/components/': [
        {
          text: '全局与基础',
          items: [
            { text: 'ProConfigProvider 全局配置', link: '/components/pro-config-provider' },
            { text: 'ProDictTag 字典标签', link: '/components/pro-dict-tag' },
            { text: 'ProActionBar 操作栏', link: '/components/pro-action-bar' },
            { text: 'ProUpload 文件上传', link: '/components/pro-upload' },
          ],
        },
        {
          text: '页面框架与筛选',
          items: [
            { text: 'ProPageLayout / SplitLayout 页面框架', link: '/components/pro-page-layout' },
            { text: 'ProSearch 查询栏', link: '/components/pro-search' },
            { text: 'ProQueryBuilder 嵌套规则筛选器', link: '/components/pro-query-builder' },
            { text: 'ProFilterViews 筛选视图', link: '/components/pro-filter-views' },
          ],
        },
        {
          text: '数据录入与流程',
          items: [
            { text: 'ProForm 配置化表单', link: '/components/pro-form' },
            { text: 'ProSelect 远程分页选择器', link: '/components/pro-select' },
            { text: 'ProStepForm / TabForm 流程表单', link: '/components/pro-step-form' },
            { text: 'ProImport 批量导入向导', link: '/components/pro-import' },
            { text: 'ProTimeline 审批与操作时间轴', link: '/components/pro-timeline' },
          ],
        },
        {
          text: '数据展示',
          items: [
            { text: 'ProTable 高级表格', link: '/components/pro-table' },
            { text: 'ProDescriptions 详情展示', link: '/components/pro-descriptions' },
            { text: 'ProDiff 结构化差异对比', link: '/components/pro-diff' },
          ],
        },
        {
          text: '交互容器',
          items: [
            { text: 'ProDialog 业务弹窗', link: '/components/pro-dialog' },
            { text: 'ProDrawer 业务抽屉', link: '/components/pro-drawer' },
          ],
        },
        {
          text: '经营看板与大屏 (@vebk/charts & @vebk/screen)',
          items: [
            { text: 'ProStatCard / ProChart 图表看板', link: '/components/pro-charts' },
            { text: '@vebk/screen 企业大屏可视化套件', link: '/components/pro-screen' },
            { text: '@vebk/screen-geo & video IOC 适配器', link: '/components/pro-screen-adapters' },
            { text: '@vebk/screen-3d 3D 数字孪生与流调试', link: '/components/pro-screen-3d' },
            { text: '@vebk/screen-designer 可视化编排器', link: '/components/pro-screen-designer' },
          ],
        },
      ],
    },
    outline: {
      label: '本页目录',
    },
    docFooter: {
      prev: '上一页',
      next: '下一页',
    },
  },
  markdown: {
    config(md) {
      createDemoContainerPlugin(examplesDir)(md)
    },
  },
  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          api: 'modern-compiler',
        },
      },
    },
    resolve: {
      alias: [
        { find: /^@vebk\/ui\/resolver$/, replacement: resolve(rootDir, 'packages/resolver/src/index.ts') },
        { find: /^@vebk\/ui\/utils$/, replacement: resolve(rootDir, 'packages/utils/src/kit.ts') },
        { find: /^@vebk\/ui$/, replacement: resolve(rootDir, 'packages/ui/src/index.ts') },
        { find: /^@vebk\/charts$/, replacement: resolve(rootDir, 'packages/charts/src/index.ts') },
        { find: /^@vebk\/charts\/(.+)$/, replacement: resolve(rootDir, 'packages/charts/src/$1') },
        { find: /^@vebk\/screen$/, replacement: resolve(rootDir, 'packages/screen/src/index.ts') },
        { find: /^@vebk\/screen\/(.+)$/, replacement: resolve(rootDir, 'packages/screen/src/$1') },
        { find: /^@vebk\/screen-geo$/, replacement: resolve(rootDir, 'packages/screen-geo/src/index.ts') },
        { find: /^@vebk\/screen-video$/, replacement: resolve(rootDir, 'packages/screen-video/src/index.ts') },
        { find: /^@vebk\/screen-3d$/, replacement: resolve(rootDir, 'packages/screen-3d/src/index.ts') },
        { find: /^@vebk\/screen-designer$/, replacement: resolve(rootDir, 'packages/screen-designer/src/index.ts') },
        { find: /^@vebk\/screen-designer\/(.+)$/, replacement: resolve(rootDir, 'packages/screen-designer/src/$1') },
        { find: /^@vebk\/components$/, replacement: resolve(rootDir, 'packages/components/src/index.ts') },
        { find: /^@vebk\/components\/(.+)$/, replacement: resolve(rootDir, 'packages/components/src/$1') },
        { find: /^@vebk\/hooks$/, replacement: resolve(rootDir, 'packages/hooks/src/index.ts') },
        { find: /^@vebk\/hooks\/(.+)$/, replacement: resolve(rootDir, 'packages/hooks/src/$1') },
        { find: /^@vebk\/utils$/, replacement: resolve(rootDir, 'packages/utils/src/index.ts') },
        { find: /^@vebk\/utils\/(.+)$/, replacement: resolve(rootDir, 'packages/utils/src/$1') },
        { find: /^@vebk\/locale$/, replacement: resolve(rootDir, 'packages/locale/src/index.ts') },
        { find: /^@vebk\/locale\/(.+)$/, replacement: resolve(rootDir, 'packages/locale/src/$1') },
        { find: /^@vebk\/theme\/(.+)$/, replacement: resolve(rootDir, 'packages/theme/src/$1') },
      ],
    },
    ssr: {
      noExternal: ['element-plus', '@element-plus/icons-vue', /^@vebk\//],
    },
  },
})
