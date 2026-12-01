import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import 'primeicons/primeicons.css'
import './style.css'
import App from './App.vue'
import { createAppRouter } from './router'
import { useSessionStore } from './stores/session'
import { useAppLifecycleStore } from './app/lifecycle'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(VueQueryPlugin)
app.use(PrimeVue, {
  ripple: true,
  theme: {
    preset: Aura,
    options: {
      darkModeSelector: '.p-dark',
    },
  },
})

/**
 * Bootstrap order matters:
 * 1. read the persisted settings and point the API client at the saved backend,
 * 2. mount the app so the router can decide between setup, login and the shell,
 * 3. restore the session in the background — a slow or failed restore can only move the user
 *    to the login screen, never to a blank window.
 */
const lifecycle = useAppLifecycleStore(pinia)
const session = useSessionStore(pinia)

try {
  await lifecycle.boot()
} catch {
  lifecycle.setPhase('fatal_error')
}

session.setPreferredStore(lifecycle.settings.activeStoreId)

const router = createAppRouter()
app.use(router)
await router.isReady()
app.mount('#app')

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => lifecycle.markOffline(false))
  window.addEventListener('offline', () => lifecycle.markOffline(true))
}

if (lifecycle.isConfigured) {
  void session
    .restoreSession()
    .then((restored) => {
      lifecycle.setPhaseFromSession(restored, session.needsStoreSelection)
      if (restored && router.currentRoute.value.name === 'login') {
        void router.replace({ name: session.needsStoreSelection ? 'select-store' : 'dashboard' })
      }
    })
    .catch(() => {
      lifecycle.setPhaseFromSession(false, false)
    })
}
