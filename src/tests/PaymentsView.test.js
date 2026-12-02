import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Payments from '@/views/Payments.vue'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}))

vi.mock('@/composables/useEcho', () => ({
  resetEcho: vi.fn(),
  useEcho: () => ({ subscribeRestaurant: vi.fn(), disconnect: vi.fn() }),
}))

import api from '@/services/api'

const register = {
  id: 'c1',
  name: 'Caisse Principale',
  code: 'CAISSE-01',
  location: 'Accueil',
  closed_sessions_count: 0,
  open_session: null,
}

const mockGet = () => {
  api.get.mockImplementation((url) => {
    if (url === '/collection-requests') return Promise.resolve({ data: { data: [] } })
    if (url === '/cash/summary') return Promise.resolve({ data: {} })
    if (url === '/orders') return Promise.resolve({ data: { data: [], last_page: 1 } })
    if (url === '/payments') {
      return Promise.resolve({ data: { data: [], meta: { current_page: 1, last_page: 1 } } })
    }
    if (url === '/cash/registers') return Promise.resolve({ data: { data: [register] } })
    return Promise.resolve({ data: [] })
  })
}

const missingProperties = (warn) =>
  warn.mock.calls.map((call) => String(call[0])).filter((message) => message.includes('not defined on instance'))

describe('écran Caisse (Payments.vue)', () => {
  let warn

  beforeEach(() => {
    vi.resetAllMocks()
    mockGet()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
  })

  const mountScreen = async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const wrapper = mount(Payments, { global: { plugins: [pinia] } })
    await flushPromises()
    return wrapper
  }

  it('s’affiche sans propriété manquante', async () => {
    const wrapper = await mountScreen()

    expect(wrapper.text()).toContain('Caisse & Encaissements')
    expect(wrapper.text()).toContain('Caisse Principale')
    expect(missingProperties(warn)).toEqual([])

    wrapper.unmount()
  })

  it('ouvre la fenêtre du fond de caisse sans propriété manquante', async () => {
    const wrapper = await mountScreen()

    await wrapper.find('[data-test="drawer"]').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Fond de Caisse & Sessions Physiques')
    expect(api.get).toHaveBeenCalledWith('/cash/registers/c1/sessions')
    expect(missingProperties(warn)).toEqual([])

    wrapper.unmount()
  })
})
