import { createApp } from 'vue'
import { createPinia } from 'pinia'
import * as echarts from 'echarts'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import '@vebk/ui/theme/base.css'
import '@vebk/ui/theme/components/pro-dialog.css'
import '@vebk/ui/theme/components/pro-drawer.css'
import '@vebk/ui/theme/components/pro-form.css'
import '@vebk/charts/dist/index.css'
import '@vebk/screen/dist/index.css'
import '@vebk/screen-designer/dist/index.css'
import './styles/app.css'
import { vPermission } from '@vebk/ui'
import { setEChartsProvider } from '@vebk/charts'
import App from './App.vue'
import { router } from './router'

setEChartsProvider(echarts)

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)
app.directive('permission', vPermission)
app.mount('#app')
