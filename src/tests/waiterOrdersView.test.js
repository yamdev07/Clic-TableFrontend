import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const echo = vi.hoisted(() => ({ subscribeRestaurant: vi.fn(), disconnect: vi.fn() }))
const nav = vi.hoisted(() => ({ push: vi.fn() }))

vi.mock('@/composables/useEcho', () => ({
  useEcho: () => ({ subscribeRestaurant: echo.subscribeRestaurant, disconnect: echo.disconnect }),
}))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: nav.push }) }))
vi.mock('@/composables/useNotif', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}))

import api from '@/services/api'
import Orders from '@/views/Orders.vue'
import OrderCard from '@/components/orders/OrderCard.vue'
import CancelOrderModal from '@/components/orders/CancelOrderModal.vue'
import CollectionRequestModal from '@/components/orders/CollectionRequestModal.vue'
import { useAuthStore } from '@/stores/auth'

const iso = () => new Date().toISOString()

const item = (id, extra = {}) => ({
  id,
  menu_item_id: `m-${id}`,
  item_name: `Plat ${id}`,
  quantity: 1,
  unit_price: 1000,
  total_price: 1000,
  kitchen_status: 'pending',
  out_of_stock_at: null,
  ...extra,
})

const order = (id, status, tableNumber, extra = {}) => ({
  id,
  order_number: `ORD-${id}`,
  status,
  type: 'dine_in',
  table: { id: `t${tableNumber}`, number: String(tableNumber) },
  user: { name: 'Jean Serveur' },
  confirmed_at: iso(),
  created_at: iso(),
  total: 5000,
  pending_collection_request_id: null,
  items: [item(`${id}1`), item(`${id}2`)],
  ...extra,
})

const makeOrders = () => [
  order('A', 'open', 3),
  order('B', 'in_progress', 4, { items: [item('B1', { kitchen_status: 'cooking' })] }),
  order('C', 'ready', 5),
  order('D', 'served', 6),
  order('E', 'cancelled', 7),
]

const menuWithOutOfStock = (menuItemId) => [
  { id: 'c1', name: 'Entrées', menu_items: [{ id: menuItemId, out_of_stock_at: '2026-11-25T08:00:00Z' }] },
]

function mockApi({ orders = makeOrders(), menu = [], tables = [], paymentNumbers = [] } = {}) {
  api.get.mockImplementation((url) => {
    if (url === '/orders') return Promise.resolve({ data: { data: orders, last_page: 1 } })
    if (url === '/menu') return Promise.resolve({ data: menu })
    if (url === '/tables') return Promise.resolve({ data: tables })
    if (url === '/payment-numbers') return Promise.resolve({ data: paymentNumbers })
    return Promise.resolve({ data: [] })
  })
  api.post.mockResolvedValue({})
  api.patch.mockResolvedValue({})
  api.delete.mockResolvedValue({})
}

const mounted = []

async function mountOrders(options = {}) {
  mockApi(options)
  echo.subscribeRestaurant.mockResolvedValue(null)
  const auth = useAuthStore()
  auth.user = { role: 'waiter', name: 'Jean Serveur', restaurant_id: 'r1' }
  const wrapper = mount(Orders)
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

const cards = (wrapper) => wrapper.findAllComponents(OrderCard)
const cardOf = (wrapper, id) => cards(wrapper).find((card) => card.props('order').id === id)
const buttonByText = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text)

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.useRealTimers()
})

describe('Commandes du serveur : chargement et affichage', () => {
  it('charge les commandes et le menu au démarrage', async () => {
    const wrapper = await mountOrders()

    expect(api.get).toHaveBeenCalledWith('/orders', { params: { page: 1 } })
    expect(api.get).toHaveBeenCalledWith('/menu')
    expect(cards(wrapper)).toHaveLength(5)
  })

  it('affiche le titre et les chiffres calculés sur les commandes', async () => {
    const wrapper = await mountOrders()

    expect(wrapper.find('h1').text()).toBe('Commandes de salle')
    expect(wrapper.findAll('.or-kpi-value').map((el) => el.text())).toEqual(['01', '01', '01'])
    expect(wrapper.find('.or-kpi-total').text()).toBe('5')
    expect(wrapper.text()).toContain('5 enregistrées')
  })

  it('filtre par statut', async () => {
    const wrapper = await mountOrders()
    expect(buttonByText(wrapper, 'Toutes (5)').attributes('aria-pressed')).toBe('true')

    await buttonByText(wrapper, 'En préparation (1)').trigger('click')
    expect(cards(wrapper).map((card) => card.props('order').id)).toEqual(['B'])
  })

  it('cherche par numéro, table ou plat', async () => {
    const wrapper = await mountOrders()
    await wrapper.find('input[type="search"]').setValue('table 5')
    expect(cards(wrapper).map((card) => card.props('order').id)).toEqual(['C'])
  })

  it('passe en vue liste', async () => {
    const wrapper = await mountOrders()
    await wrapper.find('button[aria-label="Vue liste"]').trigger('click')

    expect(cards(wrapper)).toHaveLength(0)
    expect(wrapper.find('table').exists()).toBe(true)
    expect(wrapper.text()).toContain('N° TICKET')
    expect(wrapper.text()).toContain('Jean Serveur')
  })
})

describe('Commandes du serveur : actions', () => {
  it('confirme le service d\'une commande prête', async () => {
    const wrapper = await mountOrders()
    await buttonByText(cardOf(wrapper, 'C'), 'Plat prêt : Confirmer le service').trigger('click')
    await flushPromises()

    expect(api.patch).toHaveBeenCalledWith('/orders/C/status', { status: 'served' })
  })

  it("annule une commande après confirmation dans la fenêtre", async () => {
    const wrapper = await mountOrders()
    await buttonByText(cardOf(wrapper, 'A'), 'Annuler la commande').trigger('click')

    const modal = wrapper.findComponent(CancelOrderModal)
    expect(modal.exists()).toBe(true)
    expect(modal.props('order').id).toBe('A')

    modal.vm.$emit('confirm')
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith('/orders/A/cancel')
    expect(wrapper.findComponent(CancelOrderModal).exists()).toBe(false)
  })

  it('conserver la commande ne l\'annule pas', async () => {
    const wrapper = await mountOrders()
    await buttonByText(cardOf(wrapper, 'A'), 'Annuler la commande').trigger('click')

    wrapper.findComponent(CancelOrderModal).vm.$emit('cancel')
    await flushPromises()

    expect(wrapper.findComponent(CancelOrderModal).exists()).toBe(false)
    expect(api.post).not.toHaveBeenCalled()
  })

  it('plat en rupture dans le menu : bannière et retrait du plat', async () => {
    const wrapper = await mountOrders({ menu: menuWithOutOfStock('m-A1') })

    expect(wrapper.text()).toContain('Plat indisponible sur #ORD-A')
    await buttonByText(wrapper, 'Retirer Plat A1').trigger('click')
    await flushPromises()

    expect(api.delete).toHaveBeenCalledWith('/orders/A/items/A1')
  })

  it('tous les plats en rupture : bannière d\'annulation', async () => {
    const orders = [order('A', 'open', 3, { items: [item('A1')] })]
    const wrapper = await mountOrders({ orders, menu: menuWithOutOfStock('m-A1') })

    expect(wrapper.text()).toContain('Tous les plats en rupture sur #ORD-A')
  })

  it('crée une nouvelle commande sur la table choisie', async () => {
    const tables = [
      { id: 't1', number: '1', capacity: 4, status: 'free' },
      { id: 't2', number: '2', capacity: 2, status: 'occupied' },
    ]
    const wrapper = await mountOrders({ tables })
    await buttonByText(wrapper, 'Nouvelle commande').trigger('click')
    await flushPromises()

    expect(api.get).toHaveBeenCalledWith('/tables')
    expect(buttonByText(wrapper, 'Démarrer la commande').element.disabled).toBe(true)

    await wrapper.findAll('.or-table-btn')[0].trigger('click')
    await buttonByText(wrapper, 'Démarrer la commande').trigger('click')

    expect(nav.push).toHaveBeenCalledWith('/orders/new/t1')
  })

  it("demande l'encaissement d'une commande servie", async () => {
    const wrapper = await mountOrders({ paymentNumbers: [{ id: 'n1', operator: 'mtn_momo' }] })
    expect(wrapper.findComponent(CollectionRequestModal).props('order')).toBeNull()

    await buttonByText(cardOf(wrapper, 'D'), "Demander l'encaissement").trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(CollectionRequestModal)
    expect(modal.props('order').id).toBe('D')
    expect(api.get).toHaveBeenCalledWith('/payment-numbers')
    expect(modal.props('paymentNumbers')).toEqual([{ id: 'n1', operator: 'mtn_momo' }])

    const payload = { order_ids: ['D'], method: 'cash', operator: null }
    modal.vm.$emit('submit', payload)
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith('/collection-requests', payload)
    expect(wrapper.findComponent(CollectionRequestModal).props('order')).toBeNull()
  })
})

describe('Commandes du serveur : temps réel et rechargement', () => {
  it('s\'abonne au canal du restaurant et recharge à chaque événement', async () => {
    const wrapper = await mountOrders()

    expect(echo.subscribeRestaurant).toHaveBeenCalledWith(
      'r1',
      expect.objectContaining({
        'order.status.changed': expect.any(Function),
        'waiter.call.requested': expect.any(Function),
        'order.item.out_of_stock': expect.any(Function),
        'menu.item.out_of_stock': expect.any(Function),
        'order.received': expect.any(Function),
      }),
    )

    api.get.mockClear()
    echo.subscribeRestaurant.mock.calls[0][1]['menu.item.out_of_stock']()
    await flushPromises()

    expect(api.get).toHaveBeenCalledWith('/orders', { params: { page: 1 } })
    expect(api.get).toHaveBeenCalledWith('/menu')
    expect(cards(wrapper)).toHaveLength(5)
  })

  it('retire les écouteurs en quittant l\'écran', async () => {
    const wrapper = await mountOrders()
    echo.disconnect.mockClear()

    wrapper.unmount()
    mounted.pop()

    expect(echo.disconnect).toHaveBeenCalled()
  })

  it("recharge toutes les 30 secondes et s'arrête quand on quitte l'écran", async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const wrapper = await mountOrders()
    api.get.mockClear()

    vi.advanceTimersByTime(30000)
    await flushPromises()
    expect(api.get).toHaveBeenCalledWith('/orders', { params: { page: 1 } })

    wrapper.unmount()
    mounted.pop()
    api.get.mockClear()
    vi.advanceTimersByTime(60000)
    await flushPromises()
    expect(api.get).not.toHaveBeenCalled()
  })
})
