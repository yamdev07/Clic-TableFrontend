import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Tables from '@/views/Tables.vue'
import { useAuthStore } from '@/stores/auth'
import { toast } from '@/composables/useNotif'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
    patch: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))

vi.mock('@/composables/useNotif', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import api from '@/services/api'

const tables = [
  { id: 't1', number: '1', capacity: 4, status: 'free', x_position: 50, y_position: 50, current_order: null },
  { id: 't2', number: '2', capacity: 4, status: 'free', x_position: 200, y_position: 50, current_order: null },
]

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)

describe('Plan des tables : modifier le numéro', () => {
  let wrapper

  const mountAs = async (role) => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role }
    wrapper = mount(Tables, {
      global: { plugins: [pinia], mocks: { $router: { push: vi.fn() } } },
    })
    await flushPromises()
    await wrapper.setData({ selectedTableId: 't1' })
  }

  const openAndType = async (value) => {
    await find(wrapper, 'rename-button').trigger('click')
    await find(wrapper, 'rename-input').setValue(value)
  }

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    api.get.mockResolvedValue({ data: tables })
    api.put.mockResolvedValue({ data: {} })
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('admin et gérant voient le bouton, serveur et caissière non', async () => {
    for (const role of ['admin', 'manager']) {
      await mountAs(role)
      expect(find(wrapper, 'rename-button').exists(), role).toBe(true)
      wrapper.unmount()
    }
    for (const role of ['waiter', 'cashier']) {
      await mountAs(role)
      expect(find(wrapper, 'rename-button').exists(), role).toBe(false)
      wrapper.unmount()
    }
  })

  it('envoie le nouveau numéro en texte', async () => {
    await mountAs('admin')
    await openAndType('12')
    await find(wrapper, 'rename-save').trigger('click')
    await flushPromises()

    expect(api.put).toHaveBeenCalledWith('/tables/t1', { number: '12' })
    expect(toast.success).toHaveBeenCalled()
    expect(find(wrapper, 'rename-input').exists()).toBe(false)
  })

   it('refuse un numéro invalide sans appeler le serveur', async () => {
    await mountAs('manager')
    await find(wrapper, 'rename-button').trigger('click')
    for (const bad of ['0', 'abc', '1000', '04']) {
      await find(wrapper, 'rename-input').setValue(bad)
      expect(find(wrapper, 'rename-save').attributes('disabled'), bad).toBeDefined()
      await find(wrapper, 'rename-save').trigger('click')
    }
    expect(api.put).not.toHaveBeenCalled()
  })
  it("n'appelle pas le serveur si le numéro n'a pas changé", async () => {
    await mountAs('admin')
    await openAndType('1')
    await find(wrapper, 'rename-save').trigger('click')
    await flushPromises()

    expect(api.put).not.toHaveBeenCalled()
  })

  it("reste en édition quand le serveur refuse (doublon)", async () => {
    api.put.mockRejectedValue({ response: { status: 422 } })
    await mountAs('admin')
    await openAndType('2')
    await find(wrapper, 'rename-save').trigger('click')
    await flushPromises()

    expect(find(wrapper, 'rename-input').exists()).toBe(true)
    expect(toast.success).not.toHaveBeenCalled()
  })

  it("annuler referme le champ sans appel", async () => {
    await mountAs('admin')
    await openAndType('7')
    await find(wrapper, 'rename-cancel').trigger('click')

    expect(find(wrapper, 'rename-input').exists()).toBe(false)
    expect(api.put).not.toHaveBeenCalled()
  })
})
