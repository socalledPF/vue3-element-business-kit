import { withInstall } from '@vebk/utils'
import ProFormComp from './ProForm.vue'
import ProFormField from './ProFormField.vue'

export const ProForm = withInstall(ProFormComp)
/**
 * @deprecated Prefer `ProForm`. Kept as a compatibility alias through v1.x (will not be removed before v2.0).
 */
export const SchemaForm = ProForm
export { ProFormField }
export default ProForm
export * from './types'
