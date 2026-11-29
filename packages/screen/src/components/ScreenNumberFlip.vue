<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useNamespace } from '@vebk/hooks'
import type { ScreenNumberFlipProps } from './types'

defineOptions({
  name: 'ScreenNumberFlip',
})

const props = withDefaults(defineProps<ScreenNumberFlipProps>(), {
  value: 0,
  duration: 500,
  decimals: 0,
  separator: ',',
  tileMode: false,
})

const ns = useNamespace('screen-number-flip')
const displayNum = ref(Number.isFinite(Number(props.value)) ? Number(props.value) : 0)
let rafId: number | null = null

function cancelAnimation() {
  if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(rafId)
    rafId = null
  }
}

const safeDecimals = computed(() => {
  const num = Number(props.decimals)
  if (!Number.isFinite(num)) return 0
  return Math.min(20, Math.max(0, Math.floor(num)))
})

watch(
  () => props.value,
  (nextVal) => {
    const raw = Number(nextVal)
    const target = Number.isFinite(raw) ? (Object.is(raw, -0) ? 0 : raw) : 0
    cancelAnimation()

    const duration = Number(props.duration)
    if (
      !Number.isFinite(duration) ||
      duration <= 0 ||
      typeof requestAnimationFrame === 'undefined' ||
      typeof performance === 'undefined'
    ) {
      displayNum.value = target
      return
    }

    const startVal = Number.isFinite(displayNum.value) ? displayNum.value : 0
    const diff = target - startVal
    if (diff === 0) return
    const startTime = performance.now()

    const step = (now: number) => {
      const progress = Math.max(0, Math.min(1, (now - startTime) / duration))
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3)
      displayNum.value = startVal + diff * eased
      if (progress < 1) {
        rafId = requestAnimationFrame(step)
      } else {
        displayNum.value = target
        rafId = null
      }
    }

    rafId = requestAnimationFrame(step)
  },
)

onBeforeUnmount(() => {
  cancelAnimation()
})

const formattedChars = computed(() => {
  const val = Number.isFinite(displayNum.value) ? displayNum.value : 0
  let fixed = val.toFixed(safeDecimals.value)
  if (fixed.startsWith('-') && Number(fixed) === 0) {
    fixed = fixed.slice(1)
  }
  const [intPart, decPart] = fixed.split('.')
  const grouped =
    props.separator && /^-?\d+$/.test(intPart)
      ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, props.separator)
      : intPart
  const full = decPart !== undefined ? `${grouped}.${decPart}` : grouped
  return full.split('')
})
</script>

<template>
  <span :class="[ns.b(), ns.is('tile', props.tileMode)]">
    <span v-if="props.prefix" :class="ns.e('affix')">{{ props.prefix }}</span>
    <template v-if="props.tileMode">
      <span
        v-for="(ch, idx) in formattedChars"
        :key="idx"
        :class="[ns.e('tile'), ns.is('sep', ch === props.separator || ch === '.')]"
      >
        {{ ch }}
      </span>
    </template>
    <span v-else :class="ns.e('digits')">{{ formattedChars.join('') }}</span>
    <span v-if="props.suffix" :class="ns.e('affix')">{{ props.suffix }}</span>
  </span>
</template>
