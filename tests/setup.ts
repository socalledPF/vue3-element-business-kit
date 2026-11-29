import { afterEach, vi } from 'vitest'
import { enableAutoUnmount } from '@vue/test-utils'

enableAutoUnmount(afterEach)

if (typeof window !== 'undefined') {
  if (!window.ResizeObserver) {
    window.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }

  if (!window.matchMedia) {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
  }

  window.scrollTo = vi.fn()

  // Work around happy-dom v17 HTMLFormElement Proxy bug where form.nextSibling returns null
  // despite a trailing sibling existing in parentNode.childNodes (breaks Vue removeFragment on unmount).
  if (typeof HTMLFormElement !== 'undefined' && typeof Node !== 'undefined') {
    const probeParent = document.createElement('div')
    const probeForm = document.createElement('form')
    const probeTail = document.createTextNode('')
    probeParent.appendChild(probeForm)
    probeParent.appendChild(probeTail)
    if (probeForm.nextSibling !== probeTail) {
      const nativeGetter = Object.getOwnPropertyDescriptor(Node.prototype, 'nextSibling')?.get
      Object.defineProperty(HTMLFormElement.prototype, 'nextSibling', {
        configurable: true,
        get() {
          const nativeNext = nativeGetter?.call(this) ?? null
          if (nativeNext) return nativeNext
          const parent = this.parentNode
          if (!parent) return null
          const nodes = parent.childNodes
          for (let i = 0; i < nodes.length - 1; i++) {
            const candidate = nodes[i] as any
            if (
              candidate === this ||
              (candidate?.nodeType === 1 &&
                candidate?.tagName === 'FORM' &&
                candidate.attributes === (this as any).attributes)
            ) {
              return nodes[i + 1] ?? null
            }
          }
          return null
        },
      })
    }
  }

  afterEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    document.documentElement.classList.remove('dark')
    document.documentElement.removeAttribute('style')
  })
}
