import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import * as echarts from 'echarts'
import VebkUI from '@vebk/ui'
import VebkCharts from '@vebk/charts'
import VebkScreen from '@vebk/screen'
import VebkScreenDesigner from '@vebk/screen-designer'
import '@vebk/theme/index.scss'
import '@vebk/charts/styles/index.scss'
import '@vebk/screen/styles/index.scss'
import '@vebk/screen-designer/styles/index.scss'
import App from './App.vue'

const app = createApp(App)
app.use(ElementPlus)
app.use(VebkUI)
app.use(VebkCharts, { echarts })
app.use(VebkScreen, { echarts })
app.use(VebkScreenDesigner)
app.mount('#app')
