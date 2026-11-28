import { beforeEach, vi } from 'vitest'

// jsdom does not implement matchMedia; the shell uses it only for responsive collapsing.
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string): MediaQueryList =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as unknown as MediaQueryList,
  })
}

// jsdom implements neither scrolling nor layout; the router calls scrollTo on navigation.
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'scrollTo', { writable: true, configurable: true, value: () => {} })
}

/**
 * Any attempt to reach the network during the test suite fails loudly.
 * Tests that need HTTP behaviour use the isolated mock transport instead.
 */
beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new Error('Real network access is blocked in tests'))),
  )
})
