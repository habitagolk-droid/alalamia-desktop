import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { renderApp } from '../helpers/renderApp'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

describe('no live traffic', () => {
  it('renders and walks every module without touching the network', async () => {
    const rendered = await renderApp('/')
    wrapper = rendered.wrapper

    for (const path of ['/orders', '/products', '/customers', '/conversations', '/marketing', '/reports', '/settings', '/']) {
      await rendered.router.push(path)
      await flushPromises()
    }

    expect(vi.mocked(globalThis.fetch)).not.toHaveBeenCalled()
  })
})
