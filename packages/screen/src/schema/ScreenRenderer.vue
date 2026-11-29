<script setup lang="ts">
import { computed, ref } from 'vue'
import { useNamespace } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import {
  ScreenContainer,
  ScreenGrid,
  ScreenHeader,
  ScreenPanel,
} from '../components'
import { getScreenWidget } from './registry'
import type { ScreenNodeSchema, ScreenRendererProps } from './types'

defineOptions({
  name: 'ScreenRenderer',
})

const props = withDefaults(defineProps<ScreenRendererProps>(), {
  demoMode: false,
  showHeader: true,
})

const ns = useNamespace('screen-renderer')
const containerRef = ref<InstanceType<typeof ScreenContainer>>()

const layoutMode = computed(() => props.schema.layoutMode ?? 'grid')

function resolveNodeProps(node: ScreenNodeSchema): Recordable {
  const def = getScreenWidget(node.type)
  const merged: Recordable = {
    ...(def?.meta.defaultProps ?? {}),
    ...(node.props ?? {}),
  }
  if (node.title && merged.title === undefined) {
    merged.title = node.title
  }
  if (node.dataSourceKey && props.dataSources?.[node.dataSourceKey] && !merged.dataSource) {
    merged.dataSource = props.dataSources[node.dataSourceKey]
  }
  if (node.type === 'chart-card' && props.echarts && !merged.echarts) {
    merged.echarts = props.echarts
  }
  if (!merged.sourceId) {
    merged.sourceId = node.id
  }
  return merged
}

function getGridItemStyle(node: ScreenNodeSchema): Record<string, string> {
  const def = getScreenWidget(node.type)
  const colSpan = node.grid?.colSpan ?? def?.meta.defaultSize.colSpan ?? 8
  const rowSpan = node.grid?.rowSpan ?? def?.meta.defaultSize.rowSpan ?? 1
  return {
    gridColumn: `span ${Math.max(1, colSpan)}`,
    gridRow: `span ${Math.max(1, rowSpan)}`,
  }
}

function getCanvasItemStyle(node: ScreenNodeSchema): Record<string, string> {
  const rect = node.rect ?? { x: 0, y: 0, w: 420, h: 240 }
  return {
    position: 'absolute',
    left: `${rect.x}px`,
    top: `${rect.y}px`,
    width: `${rect.w}px`,
    height: `${rect.h}px`,
    zIndex: String(rect.zIndex ?? 1),
  }
}

function shouldWrapPanel(node: ScreenNodeSchema): boolean {
  if (node.panel !== undefined) return node.panel
  return node.type === 'scroll-board' || node.type === 'rank-bar' || node.type === 'video-wall'
}

defineExpose({
  containerRef,
})
</script>

<template>
  <ScreenContainer
    ref="containerRef"
    :class="ns.b()"
    :design-width="props.schema.designWidth ?? 1920"
    :design-height="props.schema.designHeight ?? 1080"
    :mode="props.schema.scaleMode ?? 'responsive'"
    :theme="props.schema.theme ?? 'cyber-dark'"
    :initial-filters="props.schema.initialFilters"
    :demo-mode="props.demoMode"
    :height="props.height"
  >
    <template v-if="$slots.backdrop" #backdrop="slotScope">
      <slot name="backdrop" v-bind="slotScope" />
    </template>

    <template #default="{ toggleFullscreen, scale, theme, linkage }">
      <ScreenHeader
        v-if="props.showHeader"
        :title="props.schema.title"
        :subtitle="props.schema.subtitle"
        :variant="props.schema.headerVariant ?? 'tech'"
        @fullscreen="toggleFullscreen"
      >
        <template v-if="$slots['header-left']" #left>
          <slot name="header-left" :scale="scale" :theme="theme" :linkage="linkage" />
        </template>
        <template v-if="$slots['header-right']" #right>
          <slot name="header-right" :scale="scale" :theme="theme" :linkage="linkage" />
        </template>
      </ScreenHeader>

      <div v-if="layoutMode === 'canvas'" :class="ns.e('canvas')">
        <div
          v-for="node in props.schema.nodes"
          :key="node.id"
          :class="ns.e('item')"
          :style="getCanvasItemStyle(node)"
          :data-widget-id="node.id"
          :data-widget-type="node.type"
        >
          <slot
            v-if="node.slot || $slots[`widget-${node.id}`]"
            :name="node.slot ?? `widget-${node.id}`"
            :node="node"
            :linkage="linkage"
            :theme="theme"
          />
          <ScreenPanel v-else-if="shouldWrapPanel(node)" :title="node.title">
            <component
              :is="getScreenWidget(node.type)?.component"
              v-if="getScreenWidget(node.type)"
              v-bind="resolveNodeProps(node)"
            />
            <div v-else :class="ns.e('unknown')">未注册的大屏组件类型：{{ node.type }}</div>
          </ScreenPanel>
          <component
            :is="getScreenWidget(node.type)?.component"
            v-else-if="getScreenWidget(node.type)"
            v-bind="resolveNodeProps(node)"
          />
          <div v-else :class="ns.e('unknown')">未注册的大屏组件类型：{{ node.type }}</div>
        </div>
      </div>

      <ScreenGrid
        v-else
        :columns="props.schema.gridColumns ?? 24"
        :gap="props.schema.gridGap ?? 14"
        :row-template="props.schema.gridRowTemplate"
      >
        <div
          v-for="node in props.schema.nodes"
          :key="node.id"
          :class="ns.e('item')"
          :style="getGridItemStyle(node)"
          :data-widget-id="node.id"
          :data-widget-type="node.type"
        >
          <slot
            v-if="node.slot || $slots[`widget-${node.id}`]"
            :name="node.slot ?? `widget-${node.id}`"
            :node="node"
            :linkage="linkage"
            :theme="theme"
          />
          <ScreenPanel v-else-if="shouldWrapPanel(node)" :title="node.title">
            <component
              :is="getScreenWidget(node.type)?.component"
              v-if="getScreenWidget(node.type)"
              v-bind="resolveNodeProps(node)"
            />
            <div v-else :class="ns.e('unknown')">未注册的大屏组件类型：{{ node.type }}</div>
          </ScreenPanel>
          <component
            :is="getScreenWidget(node.type)?.component"
            v-else-if="getScreenWidget(node.type)"
            v-bind="resolveNodeProps(node)"
          />
          <div v-else :class="ns.e('unknown')">未注册的大屏组件类型：{{ node.type }}</div>
        </div>
      </ScreenGrid>
    </template>

    <template v-if="$slots.overlay" #overlay="slotScope">
      <slot name="overlay" v-bind="slotScope" />
    </template>
  </ScreenContainer>
</template>
