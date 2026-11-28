import { withInstall } from '@vebk/utils'
import ProPageLayoutComp from './ProPageLayout.vue'
import ProSplitLayoutComp from './ProSplitLayout.vue'

export const ProPageLayout = withInstall(ProPageLayoutComp)
export const ProSplitLayout = withInstall(ProSplitLayoutComp)
export default ProPageLayout
export * from './types'
