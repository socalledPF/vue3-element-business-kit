import { withInstall } from '@vebk/utils'
import ScreenChartCardComp from './ScreenChartCard.vue'
import ScreenContainerComp from './ScreenContainer.vue'
import ScreenDecorationComp from './ScreenDecoration.vue'
import ScreenGridComp from './ScreenGrid.vue'
import ScreenHeaderComp from './ScreenHeader.vue'
import ScreenMapStageComp from './ScreenMapStage.vue'
import ScreenMetricCardComp from './ScreenMetricCard.vue'
import ScreenNumberFlipComp from './ScreenNumberFlip.vue'
import ScreenPanelComp from './ScreenPanel.vue'
import ScreenRankBarComp from './ScreenRankBar.vue'
import ScreenScrollBoardComp from './ScreenScrollBoard.vue'
import ScreenVideoWallComp from './ScreenVideoWall.vue'

export const ScreenContainer = withInstall(ScreenContainerComp)
export const ScreenHeader = withInstall(ScreenHeaderComp)
export const ScreenGrid = withInstall(ScreenGridComp)
export const ScreenPanel = withInstall(ScreenPanelComp)
export const ScreenNumberFlip = withInstall(ScreenNumberFlipComp)
export const ScreenMetricCard = withInstall(ScreenMetricCardComp)
export const ScreenScrollBoard = withInstall(ScreenScrollBoardComp)
export const ScreenRankBar = withInstall(ScreenRankBarComp)
export const ScreenChartCard = withInstall(ScreenChartCardComp)
export const ScreenMapStage = withInstall(ScreenMapStageComp)
export const ScreenVideoWall = withInstall(ScreenVideoWallComp)
export const ScreenDecoration = withInstall(ScreenDecorationComp)

export * from './types'
