import { effectScope } from 'vue'
import { useTheme } from '@vebk/ui'

const themeScope = effectScope(true)
const sharedTheme = themeScope.run(() =>
  useTheme({
    initialPreset: 'enterprise-indigo',
    persistenceKey: 'vending-ops-theme',
  }),
)!

export function useThemeSingleton() {
  return sharedTheme
}
