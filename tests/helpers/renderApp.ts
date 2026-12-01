import { createPinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, type Router } from 'vue-router'
import type { Plugin } from 'vue'
import App from '@/App.vue'
import { useAppLifecycleStore } from '@/app/lifecycle'
import { createAppRouter } from '@/router'
import { seedSession } from './session'

export interface RenderResult {
  wrapper: VueWrapper
  router: Router
}

export interface RenderOptions {
  /**
   * Seeds an authenticated session with the given permissions (default: the fixture set). The
   * sidebar is permission-filtered, so shell-level specs must seed one to see the modules.
   */
  session?: boolean | readonly string[]
  /** Persisted backend URL, so specs can exercise the configured/verified states. */
  apiBaseUrl?: string
}

export async function renderApp(initialPath = '/', options: RenderOptions = {}): Promise<RenderResult> {
  // Component tests mount a single page with a seeded session. The start-up journey itself is
  // covered by tests/unit/routerGuard.spec.ts and tests/component/setupWizard.spec.ts.
  const router = createAppRouter(createMemoryHistory(), { enforceAuth: false })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  await router.push(initialPath)
  await router.isReady()

  const pinia = createPinia()
  if (options.apiBaseUrl !== undefined) {
    const lifecycle = useAppLifecycleStore(pinia)
    lifecycle.settings = { ...lifecycle.settings, apiBaseUrl: options.apiBaseUrl }
  }
  if (options.session !== undefined && options.session !== false) {
    seedSession(pinia, Array.isArray(options.session) ? options.session : undefined)
  }

  const plugins: Array<Plugin | [Plugin, ...unknown[]]> = [
    pinia,
    router,
    [VueQueryPlugin, { queryClient }],
    [PrimeVue, { ripple: false, theme: { preset: Aura } }],
  ]

  const wrapper = mount(App, {
    global: { plugins },
    attachTo: document.body,
  })

  await flushPromises()
  return { wrapper, router }
}

export async function navigateTo(router: Router, name: string): Promise<void> {
  await router.push({ name })
  await flushPromises()
}
