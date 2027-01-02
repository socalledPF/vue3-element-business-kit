import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      'packages/ui/es/**',
      'packages/ui/lib/**',
      'packages/ui/theme/**',
      'packages/ui/global.d.ts',
      'packages/charts/es/**',
      'packages/charts/lib/**',
      'packages/charts/dist/**',
      'packages/charts/global.d.ts',
      'packages/screen/es/**',
      'packages/screen/lib/**',
      'packages/screen/dist/**',
      'packages/screen/global.d.ts',
      'packages/screen-geo/es/**',
      'packages/screen-geo/lib/**',
      'packages/screen-video/es/**',
      'packages/screen-video/lib/**',
      'packages/screen-3d/es/**',
      'packages/screen-3d/lib/**',
      'packages/screen-designer/es/**',
      'packages/screen-designer/lib/**',
      'packages/screen-designer/dist/**',
      'packages/screen-designer/global.d.ts',
      'packages/create-vebk/dist/**',
      'packages/mcp/dist/**',
      'packages/mcp/data/**',
      'docs/.vitepress/cache/**',
      'docs/.vitepress/dist/**',
      'examples/admin-demo/components.d.ts',
      'examples/vending-ops/components.d.ts',
      'examples/nuxt-ssr-smoke/.nuxt/**',
      'examples/nuxt-ssr-smoke/.output/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    files: ['**/*.{ts,tsx,mts,cts,vue}'],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: ['.vue'],
        sourceType: 'module',
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'vue/multi-word-component-names': 'off',
      'vue/require-default-prop': 'off',
      'vue/no-v-html': 'off',
    },
  },
  {
    files: ['**/__tests__/**/*.{ts,tsx,vue}', 'tests/**/*.{ts,tsx,vue}'],
    rules: {
      'vue/one-component-per-file': 'off',
    },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  prettier,
)
