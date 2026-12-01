import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import SetupWizardPage from '@/modules/setup/SetupWizardPage.vue'
import { useAppLifecycleStore } from '@/app/lifecycle'
import { createAppRouter } from '@/router'
import { BROWSER_SETTINGS_KEY } from '@/config/runtimeSettings'
import { ar } from '@/locales/ar'

const VALID_URL = 'https://api.alalamia.invalid/api'

let wrapper: VueWrapper | undefined
let pinia: Pinia

function jsonResponse(status: number, body: unknown): Response {
  return {
    status,
    headers: { get: (): string => 'application/json' },
    json: async (): Promise<unknown> => body,
  } as unknown as Response
}

async function mountWizard(fetchImpl: () => Promise<Response>): Promise<void> {
  vi.stubGlobal('fetch', vi.fn(fetchImpl))
  pinia = createPinia()
  setActivePinia(pinia)
  await useAppLifecycleStore().boot()

  const router = createAppRouter(createMemoryHistory(), { enforceAuth: false })
  await router.push('/setup')
  await router.isReady()

  wrapper = mount(SetupWizardPage, {
    global: { plugins: [pinia, router, [PrimeVue, { ripple: false, theme: { preset: Aura } }]] },
  })
  await flushPromises()
}

async function typeUrlAndTest(url: string): Promise<void> {
  await wrapper?.get('[data-testid="setup-base-url"]').setValue(url)
  await wrapper?.get('[data-testid="setup-test"]').trigger('click')
  await flushPromises()
}

beforeEach(() => {
  localStorage.clear()
  document.body.innerHTML = ''
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('first-run setup wizard', () => {
  it('opens on the welcome step and explains what the app needs', async () => {
    await mountWizard(async () => jsonResponse(401, { message: 'Unauthenticated.' }))

    expect(wrapper?.find('[data-testid="setup-wizard"]').exists()).toBe(true)
    expect(wrapper?.find('[data-testid="setup-welcome"]').exists()).toBe(true)
    expect(wrapper?.get('[data-testid="setup-step-welcome"]').attributes('data-active')).toBe('true')
    expect(wrapper?.text()).toContain(ar['setup.welcome.headline'])
  })

  it('refuses an insecure backend address with a specific reason', async () => {
    await mountWizard(async () => jsonResponse(401, { message: 'Unauthenticated.' }))
    await wrapper?.get('[data-testid="setup-start"]').trigger('click')
    await flushPromises()

    await wrapper?.get('[data-testid="setup-base-url"]').setValue('http://erp.alalamia.sa/api')
    await wrapper?.get('[data-testid="setup-test"]').trigger('click')
    await flushPromises()

    expect(wrapper?.get('[data-testid="setup-url-problem"]').text()).toBe(ar['setup.connection.problem.insecure'])
    expect(wrapper?.get('[data-testid="setup-to-checks"]').attributes('disabled')).toBeDefined()
  })

  it('verifies the backend for real and only then allows the readiness step', async () => {
    await mountWizard(async () => jsonResponse(401, { message: 'Unauthenticated.' }))
    await wrapper?.get('[data-testid="setup-start"]').trigger('click')
    await flushPromises()

    await typeUrlAndTest(VALID_URL)

    const probeResult = wrapper?.get('[data-testid="setup-probe-result"]')
    expect(probeResult?.text()).toContain(ar['setup.probe.unauthorized'])
    expect(probeResult?.text()).toContain('v1')
    expect(wrapper?.get('[data-testid="setup-to-checks"]').attributes('disabled')).toBeUndefined()

    await wrapper?.get('[data-testid="setup-to-checks"]').trigger('click')
    await flushPromises()

    expect(wrapper?.find('[data-testid="setup-checks"]').exists()).toBe(true)
    expect(wrapper?.get('[data-testid="setup-check-api"]').attributes('data-status')).toBe('pass')
    expect(wrapper?.get('[data-testid="setup-check-auth"]').attributes('data-status')).toBe('pass')
    expect(wrapper?.get('[data-testid="setup-check-settings"]').attributes('data-status')).toBe('pass')
    expect(wrapper?.get('[data-testid="setup-check-secureStore"]').attributes('data-status')).toBe('warn')
    expect(wrapper?.find('[data-testid="setup-blocked"]').exists()).toBe(false)
  })

  it('blocks the wizard when the host answers but is not a platform-core API', async () => {
    await mountWizard(async () => jsonResponse(404, { message: 'Not Found' }))
    await wrapper?.get('[data-testid="setup-start"]').trigger('click')
    await flushPromises()

    await typeUrlAndTest('https://shop.alalamia.sa/api')

    expect(wrapper?.get('[data-testid="setup-probe-result"]').text()).toContain(ar['setup.probe.not-platform-core'])
    expect(wrapper?.get('[data-testid="setup-to-checks"]').attributes('disabled')).toBeDefined()
  })

  it('saves the verified connection and hands the user to the login screen', async () => {
    await mountWizard(async () => jsonResponse(401, { message: 'Unauthenticated.' }))
    await wrapper?.get('[data-testid="setup-start"]').trigger('click')
    await flushPromises()
    await typeUrlAndTest(VALID_URL)
    await wrapper?.get('[data-testid="setup-to-checks"]').trigger('click')
    await flushPromises()

    await wrapper?.get('[data-testid="setup-commit"]').trigger('click')
    await flushPromises()

    expect(wrapper?.find('[data-testid="setup-finish"]').exists()).toBe(true)
    expect(wrapper?.get('[data-testid="setup-saved-host"]').text()).toBe(VALID_URL)
    expect(wrapper?.get('[data-testid="setup-session-mode"]').text()).toBe(ar['setup.finish.session.memory'])
    expect(localStorage.getItem(BROWSER_SETTINGS_KEY)).toContain(VALID_URL)

    await wrapper?.get('[data-testid="setup-go-login"]').trigger('click')
    await flushPromises()
    expect(useAppLifecycleStore().phase).toBe('ready_for_login')
  })

  it('reports a network failure without a fabricated success', async () => {
    await mountWizard(async () => {
      throw new Error('getaddrinfo ENOTFOUND')
    })
    await wrapper?.get('[data-testid="setup-start"]').trigger('click')
    await flushPromises()

    await typeUrlAndTest(VALID_URL)

    expect(wrapper?.get('[data-testid="setup-probe-result"]').text()).toContain(ar['setup.probe.unreachable'])
    expect(wrapper?.get('[data-testid="setup-to-checks"]').attributes('disabled')).toBeDefined()
  })
})
