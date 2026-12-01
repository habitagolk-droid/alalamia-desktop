import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { ar } from '@/locales/ar'
import { setNetworkOnline } from '@/composables/useNetworkState'
import { renderApp } from '../helpers/renderApp'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  setNetworkOnline(true)
})

describe('offline banner', () => {
  it('announces lost connectivity in the shell and clears it when the link returns', async () => {
    const rendered = await renderApp('/')
    wrapper = rendered.wrapper

    expect(wrapper.find('[data-testid="offline-banner"]').exists()).toBe(false)

    setNetworkOnline(false)
    await flushPromises()
    const banner = wrapper.get('[data-testid="offline-banner"]')
    expect(banner.text()).toBe(ar['network.offline'])
    expect(banner.attributes('role')).toBe('status')

    setNetworkOnline(true)
    await flushPromises()
    expect(wrapper.find('[data-testid="offline-banner"]').exists()).toBe(false)
  })
})
