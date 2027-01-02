import https from 'node:https'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { VebkChartsResolver, VebkResolver, VebkScreenResolver } from '@vebk/ui/resolver'

const proxyAgent = new https.Agent({
  keepAlive: true,
  timeout: 60_000,
})

export default defineConfig({
  plugins: [
    vue(),
    Components({
      dts: 'components.d.ts',
      resolvers: [
        ElementPlusResolver({ importStyle: false }),
        VebkResolver({ importStyle: 'css' }),
        VebkChartsResolver({ importStyle: 'css' }),
        VebkScreenResolver({ importStyle: 'css' }),
      ],
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5175,
    proxy: {
      '/dev-api': {
        target: 'https://vending.382382.best/api',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/dev-api/, ''),
        agent: proxyAgent,
      },
    },
  },
})
