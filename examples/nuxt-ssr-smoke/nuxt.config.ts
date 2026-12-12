export default defineNuxtConfig({
  ssr: true,
  telemetry: false,
  devtools: { enabled: false },
  compatibilityDate: '2026-12-01',
  vite: {
    define: {
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true',
    },
  },
  build: {
    transpile: ['element-plus', '@vebk/ui', '@vebk/charts', '@vebk/screen'],
  },
  css: [
    'element-plus/dist/index.css',
    'element-plus/theme-chalk/dark/css-vars.css',
    '@vebk/ui/dist/index.css',
    '@vebk/charts/dist/index.css',
    '@vebk/screen/dist/index.css',
  ],
})
