import ElementPlus, { ID_INJECTION_KEY, ZINDEX_INJECTION_KEY } from 'element-plus'
import VebkUI from '@vebk/ui'
import VebkCharts from '@vebk/charts'
import VebkScreen from '@vebk/screen'

const EP_ID_PREFIX = 1024

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.provide(ID_INJECTION_KEY, { prefix: EP_ID_PREFIX, current: 0 })
  nuxtApp.vueApp.provide(ZINDEX_INJECTION_KEY, { current: 2000 })

  // Flush Element Plus's `#el-popper-container-<prefix>` SSR teleports into <body>
  // so client hydration matches server-rendered teleport anchors with 0 warnings.
  if (import.meta.server) {
    nuxtApp.hook('app:rendered', ({ ssrContext }) => {
      const popperId = `el-popper-container-${EP_ID_PREFIX}`
      const popperHtml = ssrContext?.teleports?.[`#${popperId}`]
      if (popperHtml && ssrContext?.teleports) {
        ssrContext.teleports.body =
          (ssrContext.teleports.body ?? '') + `<div id="${popperId}">${popperHtml}</div>`
      }
    })
  }

  nuxtApp.vueApp.use(ElementPlus)
  nuxtApp.vueApp.use(VebkUI)
  nuxtApp.vueApp.use(VebkCharts)
  nuxtApp.vueApp.use(VebkScreen)
})
