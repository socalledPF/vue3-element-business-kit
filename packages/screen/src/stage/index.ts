import { withInstall } from '@vebk/utils'
import ScreenCarouselComp from './ScreenCarousel.vue'
import ScreenTabStageComp from './ScreenTabStage.vue'

export const ScreenCarousel = withInstall(ScreenCarouselComp)
export const ScreenTabStage = withInstall(ScreenTabStageComp)

export * from './types'
