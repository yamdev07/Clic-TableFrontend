import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

// Faux temps réel : on récupère les écouteurs que l'écran enregistre
const echo = vi.hoisted(() => ({
  subscribeKitchen: vi.fn(),
  disconnect: vi.fn(),
}))

vi.mock('@/composables/useEcho', () => ({
  useEcho: () => ({
    subscribeKitchen: echo.subscribeKitchen,
    disconnect: echo.disconnect,
  }),
}))

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}))

import api from '@/services/api'
import Kitchen from '@/views/Kitchen.vue'
import { useAuthStore } from '@/stores/auth'

const makeOrder = (id, stage, extra = {}) => ({
  id,
  order_number: `ORD-${id}`,
  status: 'in_progress',
  type: 'dine_in',
  table: { number: '8' },
  guest_count: null,
  confirmed_at: null,
  kitchen_stage: stage,
  estimated_prep_time: 12,
  items: [
    {
      id: `i-${id}`,
      item_name: 'Frites Maison',
      quantity: 1,
      kitchen_status: 'pending',
      out_of_stock: false,
      menu_out_of_stock: false,
      special_instructions: null,
      started_at: null,
      ready_at: null,
      options: [],
    },
  ],
  ...extra,
})

const kitchenUser = { id: 'u1', role: 'kitchen', restaurant_id: 'r1', restaurant: { name: 'Chez Awa' } }

function mountKitchen(user = kitchenUser) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.user = user
  const wrapper = mount(Kitchen, { global: { plugins: [pinia], stubs: { 'router-link': true } } })
  return { wrapper, auth }
}

describe('Kitchen.vue : temps réel', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    api.get.mockResolvedValue({ data: [] })
    echo.subscribeKitchen.mockResolvedValue({}) // un canal, donc l'abonnement a réussi
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("s'abonne au canal de la cuisine avec les trois événements du backend", async () => {
    mountKitchen()
    await flushPromises()

    expect(echo.subscribeKitchen).toHaveBeenCalledTimes(1)
    const [restaurantId, listeners] = echo.subscribeKitchen.mock.calls[0]
    expect(restaurantId).toBe('r1')
    expect(Object.keys(listeners).sort()).toEqual([
      'kitchen.order.updated',
      'order.cancelled',
      'order.received',
    ])
  })

  it("un événement reçu met l'écran à jour, et une annulation retire la carte", async () => {
    const { wrapper } = mountKitchen()
    await flushPromises()
    const listeners = echo.subscribeKitchen.mock.calls[0][1]

    listeners['kitchen.order.updated'](makeOrder('a', 'pending', { order_number: 'ORD-NOUVELLE' }))
    await flushPromises()
    expect(wrapper.text()).toContain('ORD-NOUVELLE')

    listeners['order.cancelled']({ id: 'a', order_number: 'ORD-NOUVELLE', table: null })
    await flushPromises()
    expect(wrapper.text()).not.toContain('ORD-NOUVELLE')
  })

  it('order.received recharge la liste depuis le backend', async () => {
    mountKitchen()
    await flushPromises()
    const listeners = echo.subscribeKitchen.mock.calls[0][1]

    api.get.mockClear()
    api.get.mockResolvedValueOnce({ data: [makeOrder('n', 'pending')] })
    await listeners['order.received']({ id: 'n' })

    expect(api.get).toHaveBeenCalledWith('/kitchen/pending')
  })

  it("attend que le restaurant de l'utilisateur soit connu avant de s'abonner", async () => {
    const { auth } = mountKitchen({ id: 'u1', role: 'kitchen', restaurant_id: null })
    await flushPromises()
    expect(echo.subscribeKitchen).not.toHaveBeenCalled()

    auth.user = kitchenUser
    await flushPromises()

    expect(echo.subscribeKitchen).toHaveBeenCalledTimes(1)
    expect(echo.subscribeKitchen.mock.calls[0][0]).toBe('r1')
  })

  it("se désabonne en quittant l'écran", async () => {
    const { wrapper } = mountKitchen()
    await flushPromises()
    echo.disconnect.mockClear()

    wrapper.unmount()

    expect(echo.disconnect).toHaveBeenCalledTimes(1)
  })

  it("se resynchronise une fois après l'abonnement : des événements ont pu partir avant", async () => {
    mountKitchen()
    await flushPromises()

    expect(api.get).toHaveBeenCalledTimes(2) // chargement initial + resynchronisation
  })

  it("temps réel indisponible : un seul chargement, le rechargement de secours prend le relais", async () => {
    echo.subscribeKitchen.mockResolvedValue(null)
    mountKitchen()
    await flushPromises()

    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('recharge de secours toutes les 15 secondes, et arrête en quittant', async () => {
    vi.useFakeTimers()
    const { wrapper } = mountKitchen()
    await vi.advanceTimersByTimeAsync(0)
    const initial = api.get.mock.calls.length

    await vi.advanceTimersByTimeAsync(15000)
    expect(api.get.mock.calls.length).toBe(initial + 1)

    wrapper.unmount()
    await vi.advanceTimersByTimeAsync(60000)
    expect(api.get.mock.calls.length).toBe(initial + 1)
  })
})
