import type { ComputedRef, Directive, DirectiveBinding } from 'vue'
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

const placeholderMap = new WeakMap<HTMLElement, Comment>()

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

  if (Array.isArray(code) && code.length === 0) return true

  const config = resolveGlobalConfigFromBinding(binding)
  const checker = config.permission?.hasPermission
  return checker ? checker(code, mode) : true
}

function updateElementVisibility(
  el: HTMLElement,
  binding: DirectiveBinding<PermissionDirectiveValue>,
) {
  const allowed = checkPermission(binding)
  const existingPlaceholder = placeholderMap.get(el)

  if (!allowed) {
    if (!existingPlaceholder && el.parentNode) {
      const comment = document.createComment('v-permission')
      placeholderMap.set(el, comment)
      el.parentNode.replaceChild(comment, el)
    }
  } else if (existingPlaceholder) {
    if (existingPlaceholder.parentNode) {
      existingPlaceholder.parentNode.replaceChild(el, existingPlaceholder)
    }
    placeholderMap.delete(el)
  }
}

const permissionDirective: Directive<HTMLElement, PermissionDirectiveValue> = {
  mounted(el, binding) {
    updateElementVisibility(el, binding)
  },
  updated(el, binding) {
    updateElementVisibility(el, binding)
  },
  unmounted(el) {
    const placeholder = placeholderMap.get(el)
    if (placeholder?.parentNode) {
      placeholder.parentNode.removeChild(placeholder)
    }
    placeholderMap.delete(el)
  },
}

export const vPermission = withInstallDirective(permissionDirective, 'permission')
export default vPermission
