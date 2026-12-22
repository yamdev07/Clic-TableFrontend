import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { RouterLinkStub, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Sidebar from '@/components/Sidebar.vue'
import { useAuthStore } from '@/stores/auth'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

import api from '@/services/api'

describe('menu latéral : badge des alertes de stock', () => {
  let wrapper
  let unread

  const mountSidebar = async (role) => {
    localStorage.setItem('token', 'tok')
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Test User', role }
    wrapper = mount(Sidebar, { global: { plugins: [pinia], stubs: { 'router-link': RouterLinkStub } } })
    await flushPromises()
  }

  const badge = () => wrapper.find('[data-test="stock-alert-badge"]')
  const alertCalls = () => api.get.mock.calls.filter(([url]) => url === '/stock/alerts')

  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    unread = 3
    api.get.mockImplementation((url) =>
      Promise.resolve(
        url === '/stock/alerts'
          ? { data: { data: [], counts: { active: unread, unread, resolved: 0 } } }
          : { data: {} },
      ),
    )
  })

  afterEach(() => {
    wrapper?.unmount()
    vi.useRealTimers()
  })

  it('l’administrateur et le gérant voient le nombre d’alertes non lues', async () => {
    for (const role of ['admin', 'manager']) {
      await mountSidebar(role)

      expect(badge().text(), role).toBe('3')
      expect(alertCalls().at(-1)[1]).toEqual({ params: { status: 'unread' } })

      wrapper.unmount()
    }
  })

  it('aucun badge quand toutes les alertes sont lues', async () => {
    unread = 0
    await mountSidebar('admin')

    expect(badge().exists()).toBe(false)
  })

  it('les autres rôles ne demandent pas les alertes et n’ont pas de badge', async () => {
    for (const role of ['waiter', 'kitchen', 'cashier']) {
      await mountSidebar(role)

      expect(badge().exists(), role).toBe(false)
      expect(alertCalls(), role).toHaveLength(0)

      wrapper.unmount()
    }
  })

  it('le nombre se met à jour toutes les 30 secondes', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    await mountSidebar('admin')
    expect(badge().text()).toBe('3')

    unread = 5
    vi.advanceTimersByTime(30000)
    await flushPromises()

    expect(badge().text()).toBe('5')
  })
})
