import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Orders from '@/views/Orders.vue'
import OrderAlerts from '@/components/orders/OrderAlerts.vue'
import { useAuthStore } from '@/stores/auth'

const service = vi.hoisted(() => ({
  fetchOrders: vi.fn(),
  fetchMenuOutOfStockIds: vi.fn(),
  fetchTables: vi.fn(),
  fetchPaymentNumbers: vi.fn(),
}))

vi.mock('@/services/waiterService', () => ({ waiterService: service }))
vi.mock('@/composables/useEcho', () => ({
  useEcho: () => ({ subscribeRestaurant: vi.fn().mockResolvedValue(null), disconnect: vi.fn() }),
}))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/composables/useNotif', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const servedOrder = {
  id: 'o1',
  order_number: 'ORD-1',
  status: 'served',
  created_at: new Date().toISOString(),
  guest_count: 2,
  total: 5000,
  table: { number: '3' },
  user: { name: 'Jean Serveur' },
  pending_collection_request_id: null,
  items: [{ id: 'i1', menu_item_id: 'm1', item_name: 'Yassa', quantity: 1, total_price: 5000, kitchen_status: 'served', options: [] }],
}

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)

describe('écran Commandes : rôle et actions', () => {
  let wrapper

  const mountAs = async (role) => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Test', role, restaurant_id: 'r1' }
    wrapper = mount(Orders, { global: { plugins: [pinia] } })
    await flushPromises()
  }

  beforeEach(() => {
    vi.resetAllMocks()
    service.fetchOrders.mockResolvedValue([servedOrder])
    service.fetchMenuOutOfStockIds.mockResolvedValue([])
    service.fetchTables.mockResolvedValue([])
    service.fetchPaymentNumbers.mockResolvedValue([])
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('le serveur peut créer une commande et demander l’encaissement', async () => {
    await mountAs('waiter')

    expect(find(wrapper, 'new-order').exists()).toBe(true)
    expect(find(wrapper, 'read-only-badge').exists()).toBe(false)
    expect(wrapper.text()).toContain('Demander l\'encaissement')
    expect(wrapper.findComponent(OrderAlerts).exists()).toBe(true)
  })

  it('le caissier consulte seulement : badge, pas de création ni d’alertes ni de boutons', async () => {
    await mountAs('cashier')

    expect(find(wrapper, 'read-only-badge').text()).toBe('Lecture seule')
    expect(find(wrapper, 'new-order').exists()).toBe(false)
    expect(wrapper.findComponent(OrderAlerts).exists()).toBe(false)
    expect(wrapper.text()).toContain('#ORD-1')
    expect(wrapper.text()).not.toContain('Demander l\'encaissement')
  })

  it('la vue liste n’offre aucune action au caissier', async () => {
    await mountAs('cashier')

    wrapper.vm.view = 'list'
    await flushPromises()

    expect(wrapper.find('.or-table').exists()).toBe(true)
    expect(wrapper.findAll('.or-row-btn')).toHaveLength(0)
  })

  it('la vue liste garde ses actions pour le serveur', async () => {
    await mountAs('waiter')

    wrapper.vm.view = 'list'
    await flushPromises()

    expect(wrapper.findAll('.or-row-btn').length).toBeGreaterThan(0)
  })
})
