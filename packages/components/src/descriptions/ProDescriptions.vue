<script setup lang="ts">
import { computed, defineComponent } from 'vue'
import type { VNodeChild } from 'vue'
import { ElDescriptions, ElDescriptionsItem } from 'element-plus'
import { useGlobalConfig, useNamespace } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import { getByPath } from '@vebk/utils'
import ProValueDisplay from '../shared/ProValueDisplay.vue'
import { renderWithHostScope, resolveHostScope } from '../shared/render-scope'
import type { ProDescriptionItem, ProDescriptionsProps } from './types'

defineOptions({
  name: 'ProDescriptions',
})

const RenderVNode = defineComponent({
  name: 'ProDescRenderVNode',
  props: {
    render: {
      type: Function,
      required: true,
    },
  },
  setup(props) {
    return () => (props.render as () => VNodeChild)()
  },
})

const props = withDefaults(defineProps<ProDescriptionsProps>(), {
  data: () => ({}),
  items: () => [],
  column: 3,
  border: true,
  direction: 'horizontal',
  card: false,
})

const ns = useNamespace('pro-descriptions')
const globalConfig = useGlobalConfig()
const hostScope = resolveHostScope()

function renderCustomItem(item: ProDescriptionItem<Recordable>): VNodeChild {
  if (!item.render) return null
  return renderWithHostScope(
    () =>
      item.render!({
        value: getItemValue(item),
        data: props.data ?? {},
        item,
      }),
    hostScope,
  )
}

const visibleItems = computed(() =>
  props.items.filter((item) => {
    const hidden =
      typeof item.hidden === 'function' ? item.hidden(props.data ?? {}) : Boolean(item.hidden)
    return !hidden
  }),
)

function getItemValue(item: ProDescriptionItem<Recordable>): any {
  const raw = getByPath(props.data, item.prop)
  if (item.formatter) {
    return item.formatter(raw, props.data ?? {})
  }
  return raw
}
</script>

<template>
  <div :class="[ns.b(), props.card ? ns.e('card') : '']">
    <div v-if="props.title || $slots.title || $slots.extra" :class="ns.e('header')">
      <div :class="ns.e('title')">
        <slot name="title">{{ props.title }}</slot>
      </div>
      <div v-if="$slots.extra">
        <slot name="extra" />
      </div>
    </div>

    <ElDescriptions
      :column="props.column"
      :border="props.border"
      :size="props.size"
      :direction="props.direction"
      :label-width="props.labelWidth"
    >
      <ElDescriptionsItem
        v-for="item in visibleItems"
        :key="item.prop"
        :label="item.label"
        :span="item.span"
        :width="item.width"
        :min-width="item.minWidth"
        :align="item.align"
        :label-align="item.labelAlign"
      >
        <div :class="ns.e('value')">
          <slot
            v-if="item.slot || $slots[`item-${item.prop}`]"
            :name="item.slot ?? `item-${item.prop}`"
            :value="getItemValue(item)"
            :data="props.data"
            :item="item"
          />

          <RenderVNode
            v-else-if="item.render"
            :render="() => renderCustomItem(item)"
          />

          <ProValueDisplay
            v-else
            :value="getItemValue(item)"
            :value-type="item.valueType === 'custom' ? 'text' : (item.valueType ?? 'text')"
            :dict-type="item.dictType"
            :dict-options="item.dictOptions"
            :dict-mode="item.dictMode"
            :date-format="item.dateFormat"
            :money-options="item.moneyOptions"
            :percent-options="item.percentOptions"
            :tag-type="item.tagType"
            :copyable="item.copyable"
            :desensitize="item.desensitize"
            :desensitize-toggleable="item.desensitizeToggleable"
            :empty-text="item.emptyText ?? props.emptyText ?? globalConfig.emptyText"
            :on-link-click="
              item.onLinkClick ? () => item.onLinkClick!(getItemValue(item), props.data ?? {}) : undefined
            "
          />
        </div>
      </ElDescriptionsItem>
    </ElDescriptions>
  </div>
</template>
