import ElementPlus, { ID_INJECTION_KEY } from 'element-plus'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import VebkUI from '@vebk/ui'
import VebkCharts from '@vebk/charts'
import VebkScreen from '@vebk/screen'
import VebkScreenDesigner from '@vebk/screen-designer'
import '@vebk/theme/index.scss'
import '@vebk/charts/styles/index.scss'
import '@vebk/screen/styles/index.scss'
import '@vebk/screen-designer/styles/index.scss'
import DemoBlock from './DemoBlock.vue'
import ScreenStudioPage from './ScreenStudioPage.vue'
import SfcPlayground from './SfcPlayground.vue'
import './custom.css'

const theme: Theme = {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.provide(ID_INJECTION_KEY, { prefix: 1024, current: 0 })
    app.use(ElementPlus)
    app.use(VebkUI)
    app.use(VebkCharts)
    app.use(VebkScreen)
    app.use(VebkScreenDesigner)
    app.component('DemoBlock', DemoBlock)
    app.component('ScreenStudioPage', ScreenStudioPage)
    app.component('SfcPlayground', SfcPlayground)
  },
}

export default theme
