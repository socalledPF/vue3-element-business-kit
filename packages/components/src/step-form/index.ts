import { withInstall } from '@vebk/utils'
import ProStepFormComp from './ProStepForm.vue'
import ProTabFormComp from './ProTabForm.vue'

export const ProStepForm = withInstall(ProStepFormComp)
export const ProTabForm = withInstall(ProTabFormComp)
export default ProStepForm
export * from './types'
