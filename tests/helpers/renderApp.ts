import { createPinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, type Router } from 'vue-router'
import type { Plugin } from 'vue'
import App from '@/App.vue'
import { createAppRouter } from '@/router'

export interface RenderResult {
  wrapper: VueWrapper
  router: Router
}

export async function renderApp(initialPath = '/'): Promise<RenderResult> {
  const router = createAppRouter(createMemoryHistory())
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  await router.push(initialPath)
  await router.isReady()

  const plugins: Array<Plugin | [Plugin, ...unknown[]]> = [
    createPinia(),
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
