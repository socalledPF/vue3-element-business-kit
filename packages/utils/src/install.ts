import type { App, AppContext, Directive, Plugin } from 'vue'

export type SFCWithInstall<T> = T & Plugin

export type SFCInstallWithContext<T> = SFCWithInstall<T> & {
  _context: AppContext | null
}

let installedAppContext: AppContext | null = null

export function setInstalledAppContext(context: AppContext | null): void {
  installedAppContext = context
}

export function getInstalledAppContext(): AppContext | null {
  return installedAppContext
}

export function withInstall<T extends Record<string, any>, E extends Record<string, any> = Record<string, never>>(
  main: T,
  extra?: E,
): SFCWithInstall<T> & E {
  ;(main as SFCWithInstall<T>).install = (app: App): void => {
    setInstalledAppContext(app._context)
    for (const comp of [main, ...Object.values(extra ?? {})]) {
      const name = comp?.name || comp?.__name
      if (name) {
        app.component(name, comp)
      }
    }
  }

  if (extra) {
    for (const [key, comp] of Object.entries(extra)) {
      ;(main as Record<string, any>)[key] = comp
    }
  }

  return main as SFCWithInstall<T> & E
}

export function withInstallFunction<T>(fn: T, name: string): SFCInstallWithContext<T> {
  ;(fn as SFCInstallWithContext<T>).install = (app: App) => {
    setInstalledAppContext(app._context)
    ;(fn as SFCInstallWithContext<T>)._context = app._context
    app.config.globalProperties[name] = fn
  }
  return fn as SFCInstallWithContext<T>
}

export function withInstallDirective<T extends Directive>(directive: T, name: string): SFCWithInstall<T> {
  ;(directive as SFCWithInstall<T>).install = (app: App) => {
    setInstalledAppContext(app._context)
    app.directive(name, directive)
  }
  return directive as SFCWithInstall<T>
}

export function makeInstaller(
  components: Plugin[] = [],
  directives: Record<string, Directive> = {},
): Plugin {
  const installedApps = new WeakSet<App>()

  const install = (app: App, _options?: Record<string, any>) => {
    setInstalledAppContext(app._context)
    if (installedApps.has(app)) return
    installedApps.add(app)

    components.forEach((c) => app.use(c))
    Object.entries(directives).forEach(([name, directive]) => {
      app.directive(name, directive)
    })
  }

  return {
    install,
  }
}
