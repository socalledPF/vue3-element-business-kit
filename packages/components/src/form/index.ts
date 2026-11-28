import { withInstall } from '@vebk/utils'
import ProFormComp from './ProForm.vue'
import ProFormField from './ProFormField.vue'

export const ProForm = withInstall(ProFormComp)
export const SchemaForm = ProForm
export { ProFormField }
export default ProForm
export * from './types'
