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

const on = { tax_enabled: true, tax_rate: 18, service_charge_enabled: true, service_charge_rate: 5 }
const off = { ...on, tax_enabled: false, service_charge_enabled: false }

const mockApi = (billing) => {
  api.get.mockImplementation((url) => {
    if (url === '/tables') return Promise.resolve({ data: [{ id: 't1', number: '1', capacity: 4, status: 'free' }] })
    if (url === '/menu') {
      return Promise.resolve({
        data: [{ name: 'Entrées', slug: 'entrees', menu_items: [{ id: 'm1', name: 'Beignets', price: 4000, is_available: true, description: '' }] }],
      })
    }
    if (url === '/restaurant/billing') return billing ? Promise.resolve({ data: billing }) : Promise.reject(new Error('500'))
    return Promise.resolve({ data: [] })
  })
}

const norm = (wrapper, name) => wrapper.find(`[data-test="${name}"]`).text().replace(/[\s\u202f\u00a0]+/g, ' ')

const mountWithOneDish = async (billing, { takeaway = false } = {}) => {
  mockApi(billing)
  const pinia = createPinia()
  setActivePinia(pinia)
  const wrapper = mount(NewOrder, { global: { plugins: [pinia] } })
  await flushPromises()
  if (takeaway) await wrapper.find('select.field-select').setValue('À emporter')
  await wrapper.find('.plus-btn').trigger('click')
  return wrapper
}

describe('écran de prise de commande : TVA et frais de service', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('applique la TVA et le service quand le restaurant les a activés', async () => {
    const wrapper = await mountWithOneDish(on)

    expect(norm(wrapper, 'tot-subtotal')).toContain('4 000 FCFA')
    expect(norm(wrapper, 'tot-tax')).toContain('TVA (18 %)')
    expect(norm(wrapper, 'tot-tax')).toContain('720 FCFA')
    expect(norm(wrapper, 'tot-service')).toContain('200 FCFA')
    expect(norm(wrapper, 'tot-total')).toBe('4 920 FCFA')
  })

  it('n’ajoute rien quand ils sont désactivés', async () => {
    const wrapper = await mountWithOneDish(off)

    expect(wrapper.find('[data-test="tot-tax"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="tot-service"]').exists()).toBe(false)
    expect(norm(wrapper, 'tot-total')).toBe('4 000 FCFA')
  })

  it('la même règle pour une commande à emporter', async () => {
    const disabled = await mountWithOneDish(off, { takeaway: true })
    expect(norm(disabled, 'tot-total')).toBe('4 000 FCFA')

    const enabled = await mountWithOneDish(on, { takeaway: true })
    expect(norm(enabled, 'tot-total')).toBe('4 920 FCFA')
  })

  it('si les réglages ne se chargent pas, n’invente aucun taux', async () => {
    const wrapper = await mountWithOneDish(null)

    expect(norm(wrapper, 'tot-total')).toBe('4 000 FCFA')
    expect(wrapper.text()).toContain('Total (hors taxes)')
    expect(wrapper.text()).toContain('calculés à l’envoi de la commande')
  })

  it('ne contient plus de taux écrits en dur', async () => {
    const wrapper = await mountWithOneDish(off)

    expect(wrapper.text()).not.toContain('TVA (18%) + Service (5%)')
  })
})
