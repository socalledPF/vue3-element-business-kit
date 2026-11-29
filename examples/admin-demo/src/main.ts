import { createApp } from 'vue'
import * as echarts from 'echarts'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import '@vebk/ui/theme/base.css'
import '@vebk/ui/theme/components/pro-dialog.css'
import '@vebk/ui/theme/components/pro-drawer.css'
import '@vebk/ui/theme/components/pro-form.css'
import './styles/admin.css'
import { vPermission } from '@vebk/ui'
import { setEChartsProvider } from '@vebk/charts'
import App from './App.vue'
import { router } from './router'

setEChartsProvider(echarts)

const app = createApp(App)
app.directive('permission', vPermission)
app.use(router)
app.mount('#app')
