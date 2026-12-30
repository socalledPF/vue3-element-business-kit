<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
import * as echarts from 'echarts'
import { ElButton, ElMessage, ElTag } from 'element-plus'
import { withBase } from 'vitepress'
import { registerScreenWidget } from '@vebk/screen'
import type { ScreenSchema } from '@vebk/screen-designer'
import { ScreenDesigner, createDefaultScreenSchema } from '@vebk/screen-designer'

const schema = ref<ScreenSchema>(createDefaultScreenSchema())
const customRegistered = ref(false)
const designerRef = ref<InstanceType<typeof ScreenDesigner>>()

const HostClusterBeacon = defineComponent({
  name: 'OnlineHostClusterBeacon',
  props: {
    title: { type: String, default: '宿主自定义健康灯' },
    cluster: { type: String, default: 'CN-EAST-01' },
    latencyMs: { type: Number, default: 18 },
  },
  setup(props) {
    return () =>
      h(
        'div',
        {
          style: {
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: '8px',
            height: '100%',
            padding: '14px 16px',
            borderRadius: '8px',
            border: '1px solid var(--vebk-screen-border)',
            background: 'var(--vebk-screen-surface)',
            color: 'var(--vebk-screen-text)',
          },
          'data-online-host-beacon': props.cluster,
        },
        [
          h(
            'div',
            {
              style: {
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              },
            },
            [
              h(
                'strong',
                { style: { fontSize: '14px', color: 'var(--vebk-screen-accent)' } },
                props.title,
              ),
              h(
                'span',
                {
                  style: {
                    fontSize: '11px',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: 'rgb(34 197 94 / 16%)',
                    color: 'var(--vebk-screen-success)',
                    fontWeight: '600',
                  },
                },
                'ONLINE',
              ),
            ],
          ),
          h(
            'div',
            { style: { fontSize: '12px', color: 'var(--vebk-screen-text-muted)' } },
            `集群：${props.cluster} | 平均延迟：${props.latencyMs}ms`,
          ),
        ],
      )
  },
})

function handleRegisterCustomWidget() {
  registerScreenWidget('host-cluster-beacon', HostClusterBeacon, {
    label: '宿主自定义健康灯',
    category: 'custom',
    defaultSize: { colSpan: 8, rowSpan: 1 },
    defaultProps: {
      title: '宿主自定义健康灯',
      cluster: 'CN-EAST-01',
      latencyMs: 18,
    },
  })
  customRegistered.value = true
  ElMessage.success('已通过 registerScreenWidget() 注册自定义物料，请在左侧物料库底部查看并点击添加')
}

function handleResetSchema() {
  schema.value = createDefaultScreenSchema()
  ElMessage.success('已重置为初始编排模板')
}
</script>

<template>
  <div class="vebk-studio-page">
    <div class="vebk-studio-page__bar">
      <div class="vebk-studio-page__bar-left">
        <span class="vebk-studio-page__title">@vebk/screen-designer 在线编排工作台</span>
        <ElTag size="small" type="success" effect="plain">
          Schema JSON 零改动直通 ScreenRenderer
        </ElTag>
      </div>

      <div class="vebk-studio-page__bar-right">
        <ElButton
          size="small"
          type="warning"
          plain
          data-studio-register-custom
          @click="handleRegisterCustomWidget"
        >
          {{ customRegistered ? '已注册宿主物料 (点击再次同步)' : '动态注册宿主自定义物料' }}
        </ElButton>
        <ElButton size="small" @click="handleResetSchema">重置画布</ElButton>
        <a
          class="vebk-studio-page__link"
          :href="withBase('/playground?preset=screen-designer-studio')"
        >
          在 SFC Playground 中编码
        </a>
        <a class="vebk-studio-page__link" :href="withBase('/components/pro-screen-designer')">
          查看文档
        </a>
      </div>
    </div>

    <div class="vebk-studio-page__body">
      <ScreenDesigner
        ref="designerRef"
        v-model="schema"
        :echarts="echarts"
        draft-key="vebk:screen-studio:draft"
        height="100%"
      />
    </div>
  </div>
</template>

<style scoped>
.vebk-studio-page {
  display: flex;
  flex-direction: column;
  height: calc(100vh - var(--vp-nav-height, 64px));
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
}

.vebk-studio-page__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 16px;
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.vebk-studio-page__bar-left,
.vebk-studio-page__bar-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.vebk-studio-page__title {
  font-size: 14px;
  font-weight: 700;
}

.vebk-studio-page__link {
  padding: 4px 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--vp-c-brand-1);
  text-decoration: none;
  background: var(--vp-c-bg);
  transition: border-color 0.15s ease;
}

.vebk-studio-page__link:hover {
  border-color: var(--vp-c-brand-1);
}

.vebk-studio-page__body {
  flex: 1;
  min-height: 0;
  padding: 10px;
}

@media (width <= 960px) {
  .vebk-studio-page {
    height: auto;
    min-height: calc(100vh - var(--vp-nav-height, 64px));
  }

  .vebk-studio-page__body {
    height: 760px;
  }
}
</style>
