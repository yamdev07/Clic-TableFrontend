import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import AlertsPanel from '@/components/stock/AlertsPanel.vue'
import Stock from '@/views/Stock.vue'
import { useAuthStore } from '@/stores/auth'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))

vi.mock('@/composables/useNotif', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import api from '@/services/api'

const stamp = '2026-12-21T10:30:00+01:00'
const make = (overrides) => ({
  unit: 'kg',
  remaining_quantity: 1,
  min_threshold: 3,
  preparations_left: null,
  is_read: false,
  resolved_at: null,
  created_at: stamp,
  updated_at: stamp,
  ...overrides,
})

const initialAlerts = () => [
  make({ id: 'a1', stock_ingredient_id: 'i3', ingredient_name: 'Thon', status: 'out', remaining_quantity: 0, message: 'Rupture de stock – Thon : 0 kg disponible en cuisine. Ravitaillement urgent requis.' }),
  make({ id: 'a2', stock_ingredient_id: 'i2', ingredient_name: 'Huile', unit: 'L', status: 'low', remaining_quantity: 3, min_threshold: 5, message: 'Alerte stock bas – Huile : il reste 3 L en cuisine. Pensez à planifier le ravitaillement.' }),
  make({ id: 'a3', stock_ingredient_id: 'i4', ingredient_name: 'Bissap', status: 'low', remaining_quantity: 1.5, min_threshold: 2, is_read: true, message: 'Alerte stock bas – Bissap : il reste 1,5 kg en cuisine. Pensez à planifier le ravitaillement.' }),
  make({ id: 'a4', stock_ingredient_id: 'i1', ingredient_name: 'Riz', status: 'low', is_read: true, resolved_at: '2026-12-21T11:00:00+01:00', message: 'Alerte stock bas – Riz : il reste 1 kg en cuisine.' }),
]

const ingredients = [
  { id: 'i1', name: 'Riz', unit: 'kg', quantity: 10, min_threshold: 4, preferred_supplier: null, status: 'ok', category: null, recipes_count: 0, preparations_min: null, preparations_max: null },
  { id: 'i3', name: 'Thon', unit: 'kg', quantity: 0, min_threshold: 3, preferred_supplier: null, status: 'out', category: null, recipes_count: 0, preparations_min: null, preparations_max: null },
]

describe('onglet Centre de notifications', () => {
  let wrapper
  let alerts
  let alertsFail

  const find = (name) => wrapper.find(`[data-test="${name}"]`)
  const rows = () => wrapper.findAll('[data-test="alert-row"]')

  const counts = () => ({
    active: alerts.filter((alert) => !alert.resolved_at).length,
    unread: alerts.filter((alert) => !alert.resolved_at && !alert.is_read).length,
    resolved: alerts.filter((alert) => alert.resolved_at).length,
  })

  const mountPanel = async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    wrapper = mount(AlertsPanel, { global: { plugins: [pinia] } })
    await flushPromises()
  }

  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    alerts = initialAlerts()
    alertsFail = false

    // Le « serveur » filtre et compte comme le ferait GET /stock/alerts
    api.get.mockImplementation((url, config = {}) => {
      if (url === '/stock/ingredients') return Promise.resolve({ data: { data: ingredients } })
      if (url === '/stock/movements') {
        return Promise.resolve({ data: { data: [], meta: { current_page: 1, last_page: 1, per_page: 30, total: 0 } } })
      }
      if (url === '/stock/alerts') {
        if (alertsFail) return Promise.reject(new Error('réseau'))
        const status = config.params?.status ?? 'active'
        const list = alerts.filter((alert) =>
          status === 'resolved' ? alert.resolved_at : status === 'unread' ? !alert.resolved_at && !alert.is_read : !alert.resolved_at,
        )
        return Promise.resolve({ data: { data: list, counts: counts() } })
      }
      return Promise.reject(new Error(`url inattendue : ${url}`))
    })
    api.patch.mockImplementation((url) => {
      const id = url.split('/').at(-2)
      alerts = alerts.map((alert) => (alert.id === id ? { ...alert, is_read: true } : alert))
      return Promise.resolve({ data: { success: true } })
    })
    api.post.mockImplementation(() => {
      alerts = alerts.map((alert) => (alert.resolved_at ? alert : { ...alert, is_read: true }))
      return Promise.resolve({ data: { updated: 2 } })
    })
  })

  afterEach(() => {
    wrapper?.unmount()
    vi.restoreAllMocks()
  })

  it('liste les alertes actives avec leur message, leur état et leur stock', async () => {
    await mountPanel()

    expect(rows()).toHaveLength(3)
    expect(rows()[0].text()).toContain('Rupture critique')
    expect(rows()[0].text()).toContain('Rupture de stock – Thon')
    expect(rows()[0].text()).toContain('Stock constaté : 0 kg · Seuil minimum : 3 kg')
    expect(rows()[1].text()).toContain('Stock bas')
    expect(rows()[1].text()).toContain('Stock constaté : 3 L · Seuil minimum : 5 L')
    expect(rows()[0].text()).toContain('21/12/2026')
  })

  it('affiche les compteurs et signale les alertes nouvelles', async () => {
    await mountPanel()

    expect(find('alert-filter-active').text()).toBe('Actives (3)')
    expect(find('alert-filter-unread').text()).toBe('Non lues (2)')
    expect(find('alert-filter-resolved').text()).toBe('Résolues (1)')
    expect(rows()[0].find('[data-test="alert-new"]').exists()).toBe(true)
    expect(rows()[2].find('[data-test="alert-new"]').exists()).toBe(false)
  })

  it('filtre les alertes non lues puis les résolues', async () => {
    await mountPanel()

    await find('alert-filter-unread').trigger('click')
    await flushPromises()

    expect(rows()).toHaveLength(2)

    await find('alert-filter-resolved').trigger('click')
    await flushPromises()

    expect(rows()).toHaveLength(1)
    expect(rows()[0].text()).toContain('Ravitaillement effectué')
    expect(rows()[0].text()).toContain('Levée :')
    expect(find('alert-restock-a4').exists()).toBe(false)
    expect(find('alert-read-a4').exists()).toBe(false)
  })

  it('marque une alerte lue : elle n’est plus nouvelle et le compteur baisse', async () => {
    await mountPanel()

    await find('alert-read-a1').trigger('click')
    await flushPromises()

    expect(api.patch).toHaveBeenCalledWith('/stock/alerts/a1/read')
    expect(rows()[0].find('[data-test="alert-new"]').exists()).toBe(false)
    expect(find('alert-read-a1').exists()).toBe(false)
    expect(find('alert-filter-unread').text()).toBe('Non lues (1)')
  })

  it('marque toutes les alertes lues', async () => {
    await mountPanel()

    await find('alerts-read-all').trigger('click')
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith('/stock/alerts/read-all')
    expect(find('alert-filter-unread').text()).toBe('Non lues (0)')
    expect(find('alerts-read-all').exists()).toBe(false)
  })

  it('« Ravitailler » transmet l’ingrédient, et marque lue une alerte nouvelle seulement', async () => {
    await mountPanel()

    await find('alert-restock-a1').trigger('click')
    await flushPromises()

    expect(wrapper.emitted('restock')).toEqual([[{ id: 'i3' }]])
    expect(api.patch).toHaveBeenCalledWith('/stock/alerts/a1/read')

    api.patch.mockClear()
    await find('alert-restock-a3').trigger('click')
    await flushPromises()

    expect(wrapper.emitted('restock')).toHaveLength(2)
    expect(wrapper.emitted('restock')[1]).toEqual([{ id: 'i4' }])
    expect(api.patch).not.toHaveBeenCalled()
  })

  it('liste vide : message adapté au filtre', async () => {
    alerts = []
    await mountPanel()

    expect(find('alerts-empty').text()).toContain('Aucune alerte de stock active')

    await find('alert-filter-resolved').trigger('click')
    await flushPromises()

    expect(find('alerts-empty').text()).toContain('Aucune alerte résolue')
  })

  it('alertes inaccessibles : message d’erreur', async () => {
    alertsFail = true
    await mountPanel()

    expect(find('alerts-error').exists()).toBe(true)
    expect(rows()).toHaveLength(0)
  })

  it('s’ouvre depuis l’onglet de l’écran Stock, avec le nombre de non lues, et mène au ravitaillement', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role: 'admin' }
    wrapper = mount(Stock, { global: { plugins: [pinia] } })
    await flushPromises()

    expect(find('tab-notifications-badge').exists()).toBe(false)

    await find('tab-notifications').trigger('click')
    await flushPromises()

    expect(find('alerts-panel').exists()).toBe(true)
    expect(find('tab-notifications-badge').text()).toBe('2 non lues')

    await find('alert-restock-a1').trigger('click')
    await flushPromises()

    expect(find('movements-panel').exists()).toBe(true)
    expect(find('restock-ingredient').element.value).toBe('i3')
  })
})
