<script setup lang="ts">
import { computed, ref, useSlots } from 'vue'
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
const slots = useSlots()
const containerRef = ref<InstanceType<typeof ScreenContainer>>()

const layoutMode = computed(() => props.schema.layoutMode ?? 'grid')

function componentAcceptsProp(comp: unknown, propName: string): boolean {
  const def = comp as { props?: Record<string, unknown> | string[] } | undefined
  if (!def?.props) return false
  if (Array.isArray(def.props)) return def.props.includes(propName)
  return Object.prototype.hasOwnProperty.call(def.props, propName)
}

function resolveNodeSlot(node: ScreenNodeSchema): string | null {
  if (node.slot && slots[node.slot]) return node.slot
  const widgetSlot = `widget-${node.id}`
  if (slots[widgetSlot]) return widgetSlot
  return null
}

function resolveNodeProps(node: ScreenNodeSchema): Recordable {
  const def = getScreenWidget(node.type)
  const comp = def?.component
  const merged: Recordable = {
    ...(def?.meta.defaultProps ?? {}),
    ...(node.props ?? {}),
  }
  if (node.title && merged.title === undefined && componentAcceptsProp(comp, 'title')) {
    merged.title = node.title
  }
  if (
    node.dataSourceKey &&
    props.dataSources?.[node.dataSourceKey] &&
    !merged.dataSource &&
    (node.type === 'chart-card' || componentAcceptsProp(comp, 'dataSource'))
  ) {
    merged.dataSource = props.dataSources[node.dataSourceKey]
  }
  if (
    props.echarts &&
    !merged.echarts &&
    (node.type === 'chart-card' || componentAcceptsProp(comp, 'echarts'))
  ) {
    merged.echarts = props.echarts
  }
  if (!merged.sourceId && componentAcceptsProp(comp, 'sourceId')) {
    merged.sourceId = node.id
  }
  const inheritedPanelVariant = node.panelVariant ?? props.schema.panelVariant
  if (node.type === 'chart-card' && merged.variant === undefined && inheritedPanelVariant) {
    merged.variant = inheritedPanelVariant
  }
  if (
    merged.animated === undefined &&
    props.schema.animated !== undefined &&
    (node.type === 'chart-card' ||
      node.type === 'decoration' ||
      componentAcceptsProp(comp, 'animated'))
  ) {
    merged.animated = props.schema.animated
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

const layoutContainerProps = computed(() =>
  layoutMode.value === 'canvas'
    ? { class: ns.e('canvas') }
    : {
        columns: props.schema.gridColumns ?? 24,
        gap: props.schema.gridGap ?? 14,
        rowTemplate: props.schema.gridRowTemplate,
      },
)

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
    :theme-tokens="props.schema.themeTokens"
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
        :animated="props.schema.animated ?? false"
        @fullscreen="toggleFullscreen"
      >
        <template v-if="$slots['header-left']" #left>
          <slot name="header-left" :scale="scale" :theme="theme" :linkage="linkage" />
        </template>
        <template v-if="$slots['header-right']" #right>
          <slot name="header-right" :scale="scale" :theme="theme" :linkage="linkage" />
        </template>
      </ScreenHeader>

      <component
        :is="layoutMode === 'canvas' ? 'div' : ScreenGrid"
        v-bind="layoutContainerProps"
      >
        <div
          v-for="node in props.schema.nodes"
          :key="node.id"
          :class="ns.e('item')"
          :style="layoutMode === 'canvas' ? getCanvasItemStyle(node) : getGridItemStyle(node)"
          :data-widget-id="node.id"
          :data-widget-type="node.type"
        >
          <slot
            v-if="resolveNodeSlot(node)"
            :name="resolveNodeSlot(node)!"
            :node="node"
            :linkage="linkage"
            :theme="theme"
          />
          <ScreenPanel
            v-else-if="shouldWrapPanel(node)"
            :title="node.title"
            :variant="node.panelVariant ?? props.schema.panelVariant ?? 'tech'"
            :animated="props.schema.animated ?? false"
          >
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
      </component>
    </template>

    <template v-if="$slots.overlay" #overlay="slotScope">
      <slot name="overlay" v-bind="slotScope" />
    </template>
  </ScreenContainer>
</template>
