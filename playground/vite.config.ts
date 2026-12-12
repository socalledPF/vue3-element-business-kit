import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const rootDir = fileURLToPath(new URL('..', import.meta.url))

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: [
      { find: /^@vebk\/ui\/resolver$/, replacement: resolve(rootDir, 'packages/resolver/src/index.ts') },
      { find: /^@vebk\/ui\/utils$/, replacement: resolve(rootDir, 'packages/utils/src/kit.ts') },
      { find: /^@vebk\/ui$/, replacement: resolve(rootDir, 'packages/ui/src/index.ts') },
      { find: /^@vebk\/components$/, replacement: resolve(rootDir, 'packages/components/src/index.ts') },
      { find: /^@vebk\/components\/(.+)$/, replacement: resolve(rootDir, 'packages/components/src/$1') },
      { find: /^@vebk\/hooks$/, replacement: resolve(rootDir, 'packages/hooks/src/index.ts') },
      { find: /^@vebk\/hooks\/(.+)$/, replacement: resolve(rootDir, 'packages/hooks/src/$1') },
      { find: /^@vebk\/utils$/, replacement: resolve(rootDir, 'packages/utils/src/index.ts') },
      { find: /^@vebk\/utils\/(.+)$/, replacement: resolve(rootDir, 'packages/utils/src/$1') },
      { find: /^@vebk\/locale$/, replacement: resolve(rootDir, 'packages/locale/src/index.ts') },
      { find: /^@vebk\/locale\/(.+)$/, replacement: resolve(rootDir, 'packages/locale/src/$1') },
      { find: /^@vebk\/theme\/(.+)$/, replacement: resolve(rootDir, 'packages/theme/src/$1') },
      { find: /^@vebk\/charts$/, replacement: resolve(rootDir, 'packages/charts/src/index.ts') },
      { find: /^@vebk\/charts\/(.+)$/, replacement: resolve(rootDir, 'packages/charts/src/$1') },
      { find: /^@vebk\/screen$/, replacement: resolve(rootDir, 'packages/screen/src/index.ts') },
      { find: /^@vebk\/screen\/(.+)$/, replacement: resolve(rootDir, 'packages/screen/src/$1') },
      { find: /^@vebk\/screen-geo$/, replacement: resolve(rootDir, 'packages/screen-geo/src/index.ts') },
      { find: /^@vebk\/screen-video$/, replacement: resolve(rootDir, 'packages/screen-video/src/index.ts') },
      { find: /^@vebk\/screen-designer$/, replacement: resolve(rootDir, 'packages/screen-designer/src/index.ts') },
      { find: /^@vebk\/screen-designer\/(.+)$/, replacement: resolve(rootDir, 'packages/screen-designer/src/$1') },
    ],
  },
})
