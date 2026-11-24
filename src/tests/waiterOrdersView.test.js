import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Orders from '@/views/Orders.vue'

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

const baseOrder = (id, status, items = []) => ({
  id,
  order_number: `ORD-${id}`,
  status,
  total: 5000,
  created_at: '2026-11-24T10:00:00Z',
  table: { id: 't1', number: '1' },
  items,
})

describe('Orders.vue — règles serveur d’annulation', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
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
})
