import ElementPlus, { ID_INJECTION_KEY } from 'element-plus'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import VebkUI from '@vebk/ui'
import VebkCharts from '@vebk/charts'
import '@vebk/theme/index.scss'
import '@vebk/charts/styles/index.scss'
import DemoBlock from './DemoBlock.vue'
import './custom.css'

const theme: Theme = {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.provide(ID_INJECTION_KEY, { prefix: 1024, current: 0 })
    app.use(ElementPlus)
    app.use(VebkUI)
    app.use(VebkCharts)
    app.component('DemoBlock', DemoBlock)
  },
}

export default theme
