import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import VebkUI from '@vebk/ui'
import '@vebk/theme/index.scss'
import App from './App.vue'

const app = createApp(App)
app.use(ElementPlus)
app.use(VebkUI)
app.mount('#app')
