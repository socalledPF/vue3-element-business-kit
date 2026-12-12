import { withInstall } from '@vebk/utils'
import ProDiffComp from './ProDiff.vue'

export const ProDiff = withInstall(ProDiffComp)
export default ProDiff
export { computeStructuredDiff } from './engine'
export * from './types'
