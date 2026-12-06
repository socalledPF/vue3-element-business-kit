import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { VebkChartsResolver, VebkResolver, VebkScreenResolver } from '@vebk/ui/resolver'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'DEMO_')
  return {
    base: env.DEMO_BASE || './',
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
    server: {
      port: 5180,
    },
  }
})
