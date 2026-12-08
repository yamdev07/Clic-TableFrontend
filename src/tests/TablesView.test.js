import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Tables from '@/views/Tables.vue'
import { useAuthStore } from '@/stores/auth'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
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
  { id: 't2', number: '2', capacity: 4, status: 'dirty', x_position: 200, y_position: 50, current_order: null },
]

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)

describe('écran Plan des tables : droits selon le rôle', () => {
  let wrapper
  let push

  const mountAs = async (role) => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role }
    push = vi.fn()
    wrapper = mount(Tables, {
      global: { plugins: [pinia], mocks: { $router: { push } } },
    })
    await flushPromises()
  }

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    api.get.mockResolvedValue({ data: tables })
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('admin et gérant voient les boutons de déplacement et de configuration', async () => {
    for (const role of ['admin', 'manager']) {
      await mountAs(role)
      expect(find(wrapper, 'move-button').exists(), role).toBe(true)
      expect(find(wrapper, 'config-button').exists(), role).toBe(true)
      expect(find(wrapper, 'readonly-note').exists(), role).toBe(false)
      wrapper.unmount()
    }
  })

  it('le serveur ne voit ni le déplacement ni la configuration', async () => {
    await mountAs('waiter')
    expect(find(wrapper, 'move-button').exists()).toBe(false)
    expect(find(wrapper, 'config-button').exists()).toBe(false)
    expect(find(wrapper, 'readonly-note').exists()).toBe(false)
  })

  it('le caissier voit le plan et le message de consultation seule', async () => {
    await mountAs('cashier')
    expect(wrapper.findAll('[data-test="table-item"]')).toHaveLength(2)
    expect(find(wrapper, 'readonly-note').exists()).toBe(true)
    expect(find(wrapper, 'move-button').exists()).toBe(false)
    expect(find(wrapper, 'config-button').exists()).toBe(false)
  })

  it("le détail d'une table n'offre au caissier que « Fermer »", async () => {
    await mountAs('cashier')
    await wrapper.findAll('[data-test="table-item"]')[0].trigger('click')
    expect(wrapper.text()).toContain('Table 1')
    expect(wrapper.text()).not.toContain('Nouvelle commande')
    expect(wrapper.text()).toContain('Fermer')

    await wrapper.findAll('[data-test="table-item"]')[1].trigger('click')
    expect(wrapper.text()).not.toContain('Marquer propre')
  })

  it('le serveur garde les actions du détail', async () => {
    await mountAs('waiter')
    await wrapper.findAll('[data-test="table-item"]')[0].trigger('click')
    expect(wrapper.text()).toContain('Nouvelle commande')
  })

  it('le double-clic ne mène nulle part pour le caissier', async () => {
    await mountAs('cashier')
    await wrapper.findAll('[data-test="table-item"]')[0].trigger('dblclick')
    expect(push).not.toHaveBeenCalled()
  })

  it('le glisser-déposer est bloqué dans le code pour le caissier', async () => {
    await mountAs('cashier')
    await wrapper.setData({ dragMode: true })
    await wrapper.findAll('[data-test="table-item"]')[0].trigger('mousedown', { clientX: 60, clientY: 60 })
    expect(wrapper.vm.draggingTable).toBeNull()
  })
    it('le glisser du comptoir empêche la sélection par défaut du navigateur', async () => {
    await mountAs('admin')
    await wrapper.setData({ dragMode: true })
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: 60, clientY: 560 })
    wrapper.find('.comptoir').element.dispatchEvent(event)
    expect(wrapper.vm.draggingComptoir).toBe(true)
    expect(event.defaultPrevented).toBe(true)
  })
})
