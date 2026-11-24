import { describe, it, expect, vi, beforeEach} from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Orders from '@/views/Orders.vue'
import { waiterService } from '@/services/waiterService'
import { useAuthStore } from '@/stores/auth'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    patch: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}))

vi.mock('@/composables/useNotif', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}))
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  useRoute: () => ({
    params: {},
    query: {},
  }),
}))

const baseOrder = (id, status, items = []) => ({
  id,
  order_number: `ORD-${id}`,
  status,
  total: 5000,
  created_at: '2026-11-24T10:00:00Z',
  table: { id: 't1', number: '1' },
  items,
})
function mountOrders(options = {}) {
  const mountOptions = {
    ...options,
    global: {
      stubs: { Transition: false },
    },
  }

  if (options.global?.stubs) {
    mountOptions.global.stubs = {
      ...mountOptions.global.stubs,
      ...options.global.stubs,
    }
  }

  return mount(Orders, mountOptions)
}

describe('Orders.vue — règles serveur d’annulation', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })
  it('affiche l’en-tête Commandes de salle, les KPIs et l’appel au passe quand une commande est prête', async () => {
    const wrapper = mount(Orders, {
      global: {
        stubs: { Transition: false },
      },
    })

    wrapper.vm.orders = [
      baseOrder('ready-1', 'ready', [
        { id: 'i-r1', item_name: 'Poisson braisé', quantity: 1, unit_price: 6000, kitchen_status: 'ready' },
      ]),
    ]
    wrapper.vm.loading = false
    await wrapper.vm.$nextTick()

    const text = wrapper.text()
    expect(text).toContain('Commandes de salle')
    expect(text).toContain('Commandes en attente')
    expect(text).toContain('En cours de préparation')
    expect(text).toContain('Prêtes à servir au passe')
    expect(text).toContain('Commandes du jour')
    expect(text).toContain('Appel cuisine au passe')
    expect(text).toContain('Confirmer le service')
  })
  it('abonne et désabonne les événements temps réel serveur au cycle de vie du composant', () => {
    const unsubscribeMock = vi.fn()
    const subscribeSpy = vi
      .spyOn(waiterService, 'subscribeWaiterRealtimeEvents')
      .mockReturnValue(unsubscribeMock)

    const authStore = useAuthStore()
    authStore.user = { id: 'u1', role: 'waiter', restaurant_id: 'rest-42' }

    const wrapper = mount(Orders, {
      global: {
        stubs: { Transition: false },
      },
    })

    expect(subscribeSpy).toHaveBeenCalledWith('rest-42', expect.any(Function))

    wrapper.unmount()
    expect(unsubscribeMock).toHaveBeenCalled()
    subscribeSpy.mockRestore()
  })

  it('affiche "Annuler la commande" dans la modale détail si aucun plat n’a démarré', async () => {
    const wrapper = mount(Orders, {
      global: {
        stubs: { Transition: false },
      },
    })

    wrapper.vm.orders = [
      baseOrder('1', 'open', [{ id: 'i1', item_name: 'Yassa', quantity: 1, unit_price: 5000, kitchen_status: 'pending' }]),
    ]
    wrapper.vm.loading = false
    wrapper.vm.openDetail(wrapper.vm.orders[0])
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Annuler la commande')
  })

  it('masque "Annuler la commande" si un plat non en rupture est en préparation', async () => {
    const wrapper = mount(Orders, {
      global: {
        stubs: { Transition: false },
      },
    })

    wrapper.vm.orders = [
      baseOrder('2', 'in_progress', [
        { id: 'i2', item_name: 'Thiéboudienne', quantity: 1, unit_price: 5000, kitchen_status: 'preparing', out_of_stock_at: null },
      ]),
    ]
    wrapper.vm.loading = false
    wrapper.vm.openDetail(wrapper.vm.orders[0])
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).not.toContain('Annuler la commande')
  })
  it('affiche l’action de retrait uniquement sur un article en rupture avant démarrage de la préparation', async () => {
    const wrapper = mount(Orders, {
      global: {
        stubs: { Transition: false },
      },
    })

    wrapper.vm.orders = [
      baseOrder('3', 'open', [
        {
          id: 'i-rupture',
          item_name: 'Poisson braisé',
          quantity: 1,
          unit_price: 5000,
          kitchen_status: 'pending',
          out_of_stock_at: '2026-11-24T10:05:00Z',
        },
      ]),
    ]
    wrapper.vm.loading = false
    wrapper.vm.openDetail(wrapper.vm.orders[0])
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Retirer (rupture)')
  })
  it('affiche les colonnes de la vue liste et l’action Demander encaissement pour une commande servie', async () => {
    const wrapper = mountOrders()

    wrapper.vm.orders = [
      {
        ...baseOrder('srv-1', 'served', [
          { id: 'i-s1', item_name: 'Beignets de Poisson', quantity: 1, unit_price: 4920, kitchen_status: 'served' },
        ]),
        user: { name: 'Jean Serveur' },
      },
    ]
    wrapper.vm.view = 'list'
    wrapper.vm.loading = false
    await wrapper.vm.$nextTick()

    const text = wrapper.text()
    expect(text).toContain('N° TICKET')
    expect(text).toContain('TABLE / SERVICE')
    expect(text).toContain('SERVEUR')
    expect(text).toContain('Demander encaissement')
  })
  it('affiche les libellés exacts de la maquette pour les cartes prêtes et annulées', async () => {
    const wrapper = mountOrders()

    wrapper.vm.orders = [
      baseOrder('rdy-1', 'ready', [
        { id: 'i-1', item_name: 'Thiéboudienne', quantity: 1, unit_price: 6500, kitchen_status: 'ready' },
      ]),
      baseOrder('can-1', 'cancelled', [
        { id: 'i-2', item_name: 'Yassa Poulet', quantity: 1, unit_price: 5500, kitchen_status: 'pending' },
      ]),
    ]
    wrapper.vm.loading = false
    await wrapper.vm.$nextTick()

    const text = wrapper.text()
    expect(text).toContain('Appel cuisine à')
    expect(text).toContain('Plat prêt : Confirmer le service')
    expect(text).toContain('Commande annulée')
  })
})
