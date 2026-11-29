import { effectScope } from 'vue'
import { useTheme } from '@vebk/ui'

const themeScope = effectScope(true)
const sharedTheme = themeScope.run(() =>
  useTheme({
    initialPreset: 'enterprise-indigo',
    persistenceKey: 'cloudpulse-theme',
  }),
)!

export function useAppTheme() {
  return sharedTheme
}
