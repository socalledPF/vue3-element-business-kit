import type { ComputedRef, Directive, DirectiveBinding, EffectScope, Ref } from 'vue'
import { effectScope, ref, watchEffect } from 'vue'
import type { PermissionMode, VebkGlobalConfig } from '@vebk/hooks'
import { getDefaultGlobalConfig, VEBK_CONFIG_CONTEXT_KEY } from '@vebk/hooks'
import { withInstallDirective } from '@vebk/utils'

export type PermissionDirectiveValue =
  | string
  | string[]
  | {
      code: string | string[]
      mode?: PermissionMode
    }

interface PermissionElementState {
  scope: EffectScope
  bindingRef: Ref<DirectiveBinding<PermissionDirectiveValue>>
  originalDisplay: string
}

const stateMap = new WeakMap<HTMLElement, PermissionElementState>()

function resolveGlobalConfigFromBinding(binding: DirectiveBinding): VebkGlobalConfig {
  const instance = binding.instance as { $?: { provides?: Record<PropertyKey, unknown> } } | null
  const provided = instance?.$?.provides?.[VEBK_CONFIG_CONTEXT_KEY as unknown as PropertyKey] as
    | ComputedRef<VebkGlobalConfig>
    | undefined
  return provided?.value ?? getDefaultGlobalConfig()
}

function checkPermission(binding: DirectiveBinding<PermissionDirectiveValue>): boolean {
  const val = binding.value
  if (!val) return true

  let code: string | string[]
  let mode: PermissionMode = binding.modifiers.every ? 'every' : 'some'

  if (typeof val === 'string' || Array.isArray(val)) {
    code = val
  } else {
    code = val.code
    if (val.mode) mode = val.mode
  }

  if (!code || (Array.isArray(code) && code.length === 0)) return true

  const config = resolveGlobalConfigFromBinding(binding)
  const checker = config.permission?.hasPermission
  return checker ? checker(code, mode) : true
}

function applyVisibility(el: HTMLElement, allowed: boolean, originalDisplay: string) {
  if (!allowed) {
    el.style.display = 'none'
    el.setAttribute('aria-hidden', 'true')
    el.setAttribute('data-vebk-permission-hidden', 'true')
    if ('inert' in el) {
      ;(el as HTMLElement & { inert: boolean }).inert = true
    }
  } else {
    el.style.display = originalDisplay
    el.removeAttribute('aria-hidden')
    el.removeAttribute('data-vebk-permission-hidden')
    if ('inert' in el) {
      ;(el as HTMLElement & { inert: boolean }).inert = false
    }
  }
}

const permissionDirective: Directive<HTMLElement, PermissionDirectiveValue> = {
  mounted(el, binding) {
    const originalDisplay = el.style.display === 'none' ? '' : el.style.display
    const bindingRef = ref(binding) as Ref<DirectiveBinding<PermissionDirectiveValue>>
    const scope = effectScope(true)
    scope.run(() => {
      watchEffect(() => {
        const allowed = checkPermission(bindingRef.value)
        applyVisibility(el, allowed, originalDisplay)
      })
    })
    stateMap.set(el, { scope, bindingRef, originalDisplay })
  },
  updated(el, binding) {
    const state = stateMap.get(el)
    if (state) {
      state.bindingRef.value = binding
      const allowed = checkPermission(binding)
      applyVisibility(el, allowed, state.originalDisplay)
    }
  },
  unmounted(el) {
    const state = stateMap.get(el)
    if (state) {
      state.scope.stop()
      stateMap.delete(el)
    }
  },
  getSSRProps(binding) {
    const allowed = checkPermission(binding as DirectiveBinding<PermissionDirectiveValue>)
    if (!allowed) {
      return {
        style: { display: 'none' },
        'aria-hidden': 'true',
        'data-vebk-permission-hidden': 'true',
      }
    }
    return {}
  },
}

export const vPermission = withInstallDirective(permissionDirective, 'permission')
export default vPermission
