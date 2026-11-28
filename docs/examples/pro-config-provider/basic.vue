<script setup lang="ts">
import { ref } from 'vue'
import { ElRadioButton, ElRadioGroup } from 'element-plus'
import { en, zhCn } from '@vebk/ui'

const lang = ref<'zh' | 'en'>('zh')
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <ElRadioGroup v-model="lang" size="small">
      <ElRadioButton value="zh">简体中文</ElRadioButton>
      <ElRadioButton value="en">English</ElRadioButton>
    </ElRadioGroup>

    <ProConfigProvider :locale="lang === 'zh' ? zhCn : en" empty-text="N/A">
      <ProSearch :schemas="[{ prop: 'q', label: lang === 'zh' ? '关键字' : 'Keyword' }]" />
    </ProConfigProvider>
  </div>
</template>
