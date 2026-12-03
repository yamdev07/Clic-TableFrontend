import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import NewOrder from '@/views/NewOrder.vue'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))
vi.mock('vue-router', () => ({
  useRoute: () => ({ params: {} }),
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('@/composables/useNotif', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/stores/menu', async () => {
  const { ref } = await import('vue')
  return { useMenuStore: () => ({ supplements: ref([]), loadSupplements: vi.fn().mockResolvedValue(true) }) }
})

import api from '@/services/api'

const billing = { tax_enabled: false, tax_rate: 18, service_charge_enabled: false, service_charge_rate: 5 }

const norm = (text) => text.replace(/[\s\u202f\u00a0]+/g, ' ').trim()
const itemBodies = () => api.post.mock.calls.filter((call) => call[0] === '/orders/o1/items').map((call) => call[1])
const ticketLines = (wrapper) => wrapper.findAll('.ticket-line')

const mountReadyToOrder = async () => {
  api.get.mockImplementation((url) => {
    if (url === '/tables') return Promise.resolve({ data: [{ id: 't1', number: '1', capacity: 4, status: 'free' }] })
    if (url === '/menu') {
      return Promise.resolve({
        data: [
          { name: 'Plats Principaux', slug: 'plats-principaux', menu_items: [{ id: 'm1', name: 'Yassa', price: 5500, is_available: true, description: '' }] },
          { name: 'Boissons', slug: 'boissons', menu_items: [{ id: 'm2', name: 'Bissap', price: 1500, is_available: true, description: '' }] },
        ],
      })
    }
    if (url === '/restaurant/billing') return Promise.resolve({ data: billing })
    return Promise.resolve({ data: [] })
  })
  api.post.mockImplementation((url) => Promise.resolve({ data: url === '/orders' ? { id: 'o1' } : {} }))

  const pinia = createPinia()
  setActivePinia(pinia)
  const wrapper = mount(NewOrder, { global: { plugins: [pinia] } })
  await flushPromises()

  await wrapper.findAll('.dish-card')[0].find('.plus-btn').trigger('click')
  await flushPromises()
  return wrapper
}

const pickDrink = (wrapper) =>
  wrapper.findAll('.option-row').find((row) => row.text().includes('Bissap')).trigger('click')

const submit = async (wrapper) => {
  await wrapper.findAll('.guest-num-btn')[1].trigger('click')
  await wrapper.find('.submit-pos-btn').trigger('click')
  await flushPromises()
}

describe('prise de commande : la boisson', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('la boisson choisie devient une deuxième ligne du ticket', async () => {
    const wrapper = await mountReadyToOrder()
    await pickDrink(wrapper)
    await wrapper.find('.confirm-modal-btn').trigger('click')

    const lines = ticketLines(wrapper)
    expect(lines).toHaveLength(2)
    expect(lines[0].text()).toContain('Yassa')
    expect(lines[0].text()).not.toContain('Boisson')
    expect(lines[1].text()).toContain('Bissap')
    expect(norm(wrapper.find('[data-test="tot-total"]').text())).toBe('7 000 FCFA')
  })

  it('la boisson suit la quantité du plat', async () => {
    const wrapper = await mountReadyToOrder()
    await pickDrink(wrapper)
    await wrapper.findAll('.modal-qty-stepper button')[1].trigger('click')

    expect(norm(wrapper.find('.modal-total-box strong').text())).toBe('14 000 FCFA')

    await wrapper.find('.confirm-modal-btn').trigger('click')
    expect(ticketLines(wrapper)[1].find('.qty-val').text()).toBe('2')
    expect(norm(wrapper.find('[data-test="tot-total"]').text())).toBe('14 000 FCFA')
  })

  it('envoie le plat puis la boisson comme deux articles de la commande', async () => {
    const wrapper = await mountReadyToOrder()
    await pickDrink(wrapper)
    await wrapper.find('.confirm-modal-btn').trigger('click')
    await submit(wrapper)

    const bodies = itemBodies()
    expect(bodies).toHaveLength(2)
    expect(bodies[0]).toMatchObject({ menu_item_id: 'm1', quantity: 1 })
    expect(bodies[1]).toEqual({ menu_item_id: 'm2', quantity: 1, options: [], supplements: [], special_instructions: null })
    expect(api.post).toHaveBeenCalledWith('/orders/o1/send-to-kitchen')
  })

  it('sans boisson, une seule ligne et un seul article', async () => {
    const wrapper = await mountReadyToOrder()
    await wrapper.find('.confirm-modal-btn').trigger('click')

    expect(ticketLines(wrapper)).toHaveLength(1)
    await submit(wrapper)
    expect(itemBodies()).toHaveLength(1)
  })
})
