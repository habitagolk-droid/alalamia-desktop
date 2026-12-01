import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import { ApiError } from '@/api/errors'
import { createAppRouter } from '@/router'
import { setSessionGateway, type SessionGateway } from '@/auth/sessionService'
import { useSessionStore } from '@/stores/session'
import { ar } from '@/locales/ar'

let wrapper: VueWrapper | undefined

beforeEach(() => {
  document.body.innerHTML = ''
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  setSessionGateway(null)
})

function gateway(overrides: Partial<SessionGateway>): SessionGateway {
  return {
    signIn: vi.fn(async () => ({
      grants: {
        user: { id: '01user', name: 'Local Agent', email: null, username: null },
        channel: 'business',
        permissions: ['conversations.read'],
        roles: [],
        tenants: [],
        stores: [],
      },
      accessExpiresAt: null,
      persisted: true,
    })),
    restore: vi.fn(async () => null),
    signOut: vi.fn(async () => undefined),
    clearStoredRefreshToken: vi.fn(async () => undefined),
    ...overrides,
  }
}

async function mountLogin(
  path = '/login',
  hasBaseUrl = true,
): Promise<{ pinia: Pinia; router: ReturnType<typeof createAppRouter> }> {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createAppRouter(createMemoryHistory(), { enforceAuth: true })
  await router.push(path)
  await router.isReady()

  const LoginPage = (await import('@/modules/auth/LoginPage.vue')).default
  wrapper = mount(LoginPage, {
    props: { configured: hasBaseUrl },
    global: { plugins: [pinia, router, [PrimeVue, { ripple: false, theme: { preset: Aura } }]] },
  })
  await flushPromises()
  return { pinia, router }
}

describe('login page', () => {
  it('submits the credentials through the session gateway and leaves the form', async () => {
    const signIn = vi.fn(gateway({}).signIn)
    setSessionGateway(gateway({ signIn }))

    const { pinia } = await mountLogin()
    await wrapper?.get('[data-testid="login-email"]').setValue('agent@example.invalid')

    const passwordInput = wrapper?.find('input[type="password"]')
    expect(passwordInput?.exists()).toBe(true)
    await passwordInput?.setValue('secret-value')

    await wrapper?.get('form').trigger('submit')
    await flushPromises()

    expect(signIn).toHaveBeenCalledWith('agent@example.invalid', 'secret-value')
    expect(useSessionStore(pinia).status).toBe('authenticated')
  })

  it('shows the credentials error and keeps the session anonymous on 401', async () => {
    const signIn = vi.fn(async () => {
      throw new ApiError({ kind: 'http', status: 401, message: 'Invalid or expired credentials.' })
    })
    setSessionGateway(gateway({ signIn }))

    const { pinia } = await mountLogin()
    await wrapper?.get('[data-testid="login-email"]').setValue('agent@example.invalid')
    await wrapper?.find('input[type="password"]')?.setValue('wrong')
    await wrapper?.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper?.get('[data-testid="login-error"]').text()).toBe(ar['auth.error.credentials'])
    expect(useSessionStore(pinia).isAuthenticated).toBe(false)
  })

  it('reports throttling separately from bad credentials', async () => {
    setSessionGateway(
      gateway({
        signIn: vi.fn(async () => {
          throw new ApiError({ kind: 'http', status: 429, message: 'Too Many Attempts.' })
        }),
      }),
    )

    await mountLogin()
    await wrapper?.find('input[type="password"]')?.setValue('x')
    await wrapper?.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper?.get('[data-testid="login-error"]').text()).toBe(ar['auth.error.throttled'])
  })

  it('enables sign-in when no override is passed and the build has a base URL', async () => {
    vi.stubEnv('VITE_ALALAMIA_API_BASE_URL', 'https://api.alalamia.invalid')
    vi.resetModules()

    const pinia = createPinia()
    setActivePinia(pinia)
    const router = createAppRouter(createMemoryHistory(), { enforceAuth: true })
    await router.push('/login')
    await router.isReady()

    const LoginPage = (await import('@/modules/auth/LoginPage.vue')).default
    wrapper = mount(LoginPage, {
      global: { plugins: [pinia, router, [PrimeVue, { ripple: false, theme: { preset: Aura } }]] },
    })
    await flushPromises()

    expect(wrapper.find('[data-testid="login-unconfigured"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="login-submit"]').attributes('disabled')).toBeUndefined()

    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('disables sign-in when the build has no backend base URL', async () => {
    setSessionGateway(gateway({}))
    await mountLogin('/login', false)

    expect(wrapper?.find('[data-testid="login-unconfigured"]').exists()).toBe(true)
    expect(wrapper?.get('[data-testid="login-submit"]').attributes('disabled')).toBeDefined()
  })
})
