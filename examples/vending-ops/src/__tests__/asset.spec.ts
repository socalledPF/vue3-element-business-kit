import { afterEach, describe, expect, it, vi } from 'vitest'
import { getApiBase, resolveAssetUrl, toBackendAssetPath } from '@/utils/asset'

describe('asset URL utilities', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('resolves and converts relative backend paths in dev (/dev-api)', () => {
    vi.stubEnv('VITE_API_BASE', '/dev-api')

    expect(getApiBase()).toBe('/dev-api')
    expect(resolveAssetUrl('/profile/upload/2026/04/shelf.svg')).toBe(
      '/dev-api/profile/upload/2026/04/shelf.svg',
    )
    expect(resolveAssetUrl('profile/avatar/u1.png')).toBe('/dev-api/profile/avatar/u1.png')
    expect(resolveAssetUrl('/dev-api/profile/upload/2026/04/shelf.svg')).toBe(
      '/dev-api/profile/upload/2026/04/shelf.svg',
    )

    expect(toBackendAssetPath('/dev-api/profile/upload/2026/04/shelf.svg')).toBe(
      '/profile/upload/2026/04/shelf.svg',
    )
    expect(toBackendAssetPath('/profile/upload/2026/04/shelf.svg')).toBe(
      '/profile/upload/2026/04/shelf.svg',
    )
  })

  it('resolves and converts asset paths in prod (https://vending.382382.best/api)', () => {
    vi.stubEnv('VITE_API_BASE', 'https://vending.382382.best/api/')

    expect(getApiBase()).toBe('https://vending.382382.best/api')
    expect(resolveAssetUrl('/profile/upload/2026/04/photo.jpg')).toBe(
      'https://vending.382382.best/api/profile/upload/2026/04/photo.jpg',
    )
    expect(resolveAssetUrl('profile/inspector/i1.png')).toBe(
      'https://vending.382382.best/api/profile/inspector/i1.png',
    )

    expect(
      toBackendAssetPath('https://vending.382382.best/api/profile/upload/2026/04/photo.jpg'),
    ).toBe('/profile/upload/2026/04/photo.jpg')
    expect(
      toBackendAssetPath('https://cdn.example.com/static/profile/upload/2026/04/photo.jpg'),
    ).toBe('/profile/upload/2026/04/photo.jpg')
  })

  it('preserves absolute HTTP(S), data:, and blob: URIs without prefixing', () => {
    vi.stubEnv('VITE_API_BASE', '/dev-api')

    const httpsUrl = 'https://vending.382382.best/api/profile/upload/demo.svg'
    const httpUrl = 'http://127.0.0.1:8080/profile/avatar/1.png'
    const dataUri = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    const blobUri = 'blob:http://localhost:5175/1234-5678'

    expect(resolveAssetUrl(httpsUrl)).toBe(httpsUrl)
    expect(resolveAssetUrl(`  ${httpUrl}  `)).toBe(httpUrl)
    expect(resolveAssetUrl(dataUri)).toBe(dataUri)
    expect(resolveAssetUrl(blobUri)).toBe(blobUri)
  })

  it('returns empty string for empty or nullish inputs', () => {
    vi.stubEnv('VITE_API_BASE', '/dev-api')

    expect(resolveAssetUrl(undefined)).toBe('')
    expect(resolveAssetUrl(null)).toBe('')
    expect(resolveAssetUrl('')).toBe('')
    expect(resolveAssetUrl('   ')).toBe('')

    expect(toBackendAssetPath(undefined)).toBe('')
    expect(toBackendAssetPath(null)).toBe('')
    expect(toBackendAssetPath('')).toBe('')
    expect(toBackendAssetPath('   ')).toBe('')
  })
})
