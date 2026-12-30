import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

const rootDir = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: [
      { find: /^@vebk\/ui\/resolver$/, replacement: resolve(rootDir, 'packages/resolver/src/index.ts') },
      { find: /^@vebk\/ui\/utils$/, replacement: resolve(rootDir, 'packages/utils/src/kit.ts') },
      { find: /^@vebk\/ui\/locale\/(.+)$/, replacement: resolve(rootDir, 'packages/locale/src/lang/$1.ts') },
      { find: /^@vebk\/ui\/theme\/(.+)$/, replacement: resolve(rootDir, 'packages/theme/src/$1') },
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
      { find: /^@vebk\/resolver$/, replacement: resolve(rootDir, 'packages/resolver/src/index.ts') },
      { find: /^@vebk\/charts$/, replacement: resolve(rootDir, 'packages/charts/src/index.ts') },
      { find: /^@vebk\/charts\/(.+)$/, replacement: resolve(rootDir, 'packages/charts/src/$1') },
      { find: /^@vebk\/screen$/, replacement: resolve(rootDir, 'packages/screen/src/index.ts') },
      { find: /^@vebk\/screen\/(.+)$/, replacement: resolve(rootDir, 'packages/screen/src/$1') },
      { find: /^@vebk\/screen-geo$/, replacement: resolve(rootDir, 'packages/screen-geo/src/index.ts') },
      { find: /^@vebk\/screen-video$/, replacement: resolve(rootDir, 'packages/screen-video/src/index.ts') },
      { find: /^@vebk\/screen-3d$/, replacement: resolve(rootDir, 'packages/screen-3d/src/index.ts') },
      { find: /^@vebk\/screen-designer$/, replacement: resolve(rootDir, 'packages/screen-designer/src/index.ts') },
      { find: /^@vebk\/screen-designer\/(.+)$/, replacement: resolve(rootDir, 'packages/screen-designer/src/$1') },
    ],
  },
  test: {
    environment: 'happy-dom',
    globals: true,
    setupFiles: [resolve(rootDir, 'tests/setup.ts')],
    include: [
      'packages/**/__tests__/**/*.spec.ts',
      'tests/**/*.spec.ts',
    ],
    css: false,
    server: {
      deps: {
        inline: ['element-plus'],
      },
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'packages/utils/src/**/*.ts',
        'packages/locale/src/**/*.ts',
        'packages/hooks/src/**/*.ts',
        'packages/components/src/**/*.{ts,vue}',
        'packages/charts/src/**/*.{ts,vue}',
        'packages/screen/src/**/*.{ts,vue}',
        'packages/screen-geo/src/**/*.ts',
        'packages/screen-video/src/**/*.ts',
        'packages/screen-3d/src/**/*.ts',
        'packages/screen-designer/src/**/*.{ts,vue}',
        'packages/resolver/src/**/*.ts',
        'packages/create-vebk/src/**/*.ts',
        'packages/mcp/src/**/*.ts',
      ],
      exclude: ['**/__tests__/**', '**/*.d.ts', '**/types.ts', '**/bin.ts'],
      thresholds: {
        statements: 85,
        lines: 85,
      },
    },
  },
})
