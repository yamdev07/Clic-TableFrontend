import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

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
import Menu from '@/views/Menu.vue'
import SupplementsModal from '@/components/menu/SupplementsModal.vue'
import { useAuthStore } from '@/stores/auth'

const makeMenu = () => [
  {
    id: 'c1',
    name: 'Entrées',
    menu_items: [
      {
        id: 'p1',
        name: 'Beignets de Poisson',
        category_id: 'c1',
        price: 4000,
        is_available: true,
        out_of_stock_at: null,
      },
    ],
  },
]

const makeSupplements = () => [
  { id: 's1', name: 'Portion Alloco croustillant', price_delta: 1000, is_available: true },
  { id: 's2', name: 'Sauce verte pimentée', price_delta: 500, is_available: true },
]

const mounted = []

function mockApi() {
  api.get.mockImplementation((url) =>
    Promise.resolve({ data: url === '/supplements' ? { data: makeSupplements() } : makeMenu() }),
  )
}

async function mountMenu(role = 'manager') {
  mockApi()
  const auth = useAuthStore()
  auth.user = { role, name: 'Awa Koffi' }
  const wrapper = mount(Menu)
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

const buttonByText = (wrapper, text) =>
  wrapper.findAll('button').find((button) => button.text() === text)

async function openModal(wrapper) {
  await buttonByText(wrapper, 'Suppléments & Extras').trigger('click')
  await flushPromises()
  return wrapper.findComponent(SupplementsModal)
}

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
  localStorage.clear()
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.restoreAllMocks()
})

describe('Menu : suppléments et extras', () => {
  it("le bouton est réservé au gérant et à l'administrateur", async () => {
    for (const role of ['admin', 'manager']) {
      const wrapper = await mountMenu(role)
      expect(buttonByText(wrapper, 'Suppléments & Extras'), `rôle ${role}`).toBeTruthy()
      wrapper.unmount()
      mounted.pop()
    }
    for (const role of ['kitchen', 'waiter', 'cashier']) {
      const wrapper = await mountMenu(role)
      expect(buttonByText(wrapper, 'Suppléments & Extras'), `rôle ${role}`).toBeUndefined()
      wrapper.unmount()
      mounted.pop()
    }
  })

  it('ouvre la fenêtre et charge les suppléments', async () => {
    const wrapper = await mountMenu()
    expect(wrapper.findComponent(SupplementsModal).exists()).toBe(false)

    const modal = await openModal(wrapper)

    expect(api.get).toHaveBeenCalledWith('/supplements')
    expect(modal.exists()).toBe(true)
    expect(modal.props('supplements').map((s) => s.id)).toEqual(['s1', 's2'])
  })

  it('ajoute un supplément puis recharge la liste', async () => {
    const wrapper = await mountMenu()
    const modal = await openModal(wrapper)
    api.post.mockResolvedValueOnce({ data: { id: 's3' } })
    api.get.mockClear()

    modal.vm.$emit('add', { name: 'Œuf au plat', price_delta: 500 })
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith('/supplements', { name: 'Œuf au plat', price_delta: 500 })
    expect(api.get).toHaveBeenCalledWith('/supplements')
  })

  it('supprime un supplément après confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const wrapper = await mountMenu()
    const modal = await openModal(wrapper)
    api.delete.mockResolvedValueOnce({})

    modal.vm.$emit('delete', makeSupplements()[0])
    await flushPromises()

    expect(confirm).toHaveBeenCalledTimes(1)
    expect(confirm.mock.calls[0][0]).toContain('Portion Alloco croustillant')
    expect(api.delete).toHaveBeenCalledWith('/supplements/s1')
  })

  it('ne supprime rien si la confirmation est refusée', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const wrapper = await mountMenu()
    const modal = await openModal(wrapper)

    modal.vm.$emit('delete', makeSupplements()[0])
    await flushPromises()

    expect(api.delete).not.toHaveBeenCalled()
  })

  it('ferme la fenêtre', async () => {
    const wrapper = await mountMenu()
    const modal = await openModal(wrapper)

    modal.vm.$emit('close')
    await flushPromises()

    expect(wrapper.findComponent(SupplementsModal).exists()).toBe(false)
  })
})
