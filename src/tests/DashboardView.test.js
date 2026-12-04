import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { RouterLinkStub, flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import Dashboard from '@/views/Dashboard.vue'
import { useAuthStore } from '@/stores/auth'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))

import api from '@/services/api'

const stats = { tables: 8, occupiedTables: 3, activeOrders: 2, todayRevenue: 20418, todayOrders: 1 }
const orders = [
  { id: 'o1', order_number: 'ORD-1', status: 'in_progress', total: 4920, created_at: '2026-12-02T09:35:09+00:00', table: { number: '3' } },
  { id: 'o2', order_number: 'ORD-2', status: 'paid', total: 7600, created_at: '2026-12-02T09:34:58+00:00', table: null },
]

const respond = ({ statsOk = true, ordersOk = true, list = orders } = {}) => {
  api.get.mockImplementation((url) => {
    if (url === '/stats') return statsOk ? Promise.resolve({ data: stats }) : Promise.reject(new Error('500'))
    if (url === '/orders') return ordersOk ? Promise.resolve({ data: { data: list } }) : Promise.reject(new Error('500'))
    return Promise.resolve({ data: {} })
  })
}

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)
const links = (wrapper) => wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))

describe('écran Tableau de bord', () => {
  let wrapper

  const mountAs = async (role = 'admin', { wait = true } = {}) => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa Koffi', role }
    wrapper = mount(Dashboard, { global: { plugins: [pinia], stubs: { 'router-link': RouterLinkStub } } })
    if (wait) await flushPromises()
    else await nextTick()
  }

  beforeEach(() => {
    vi.resetAllMocks()
    respond()
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('charge les statistiques et les dernières commandes une seule fois', async () => {
    await mountAs()

    expect(api.get).toHaveBeenCalledTimes(2)
    expect(api.get).toHaveBeenCalledWith('/stats')
    expect(api.get).toHaveBeenCalledWith('/orders', { params: { per_page: 10 } })
  })

  it('ne se recharge jamais tout seul', async () => {
    const interval = vi.spyOn(globalThis, 'setInterval')

    await mountAs()

    expect(interval).not.toHaveBeenCalled()
    expect(api.get).toHaveBeenCalledTimes(2)
    interval.mockRestore()
  })

  it('affiche des squelettes pendant le tout premier chargement seulement', async () => {
    api.get.mockImplementation(() => new Promise(() => {}))

    await mountAs('admin', { wait: false })

    expect(find(wrapper, 'skeleton').exists()).toBe(true)
    expect(find(wrapper, 'kpi-tables').exists()).toBe(false)
  })

  it('affiche les trois cartes avec les chiffres du backend', async () => {
    await mountAs()

    expect(find(wrapper, 'kpi-tables').text()).toContain('3')
    expect(find(wrapper, 'kpi-tables').text()).toContain('/8')
    expect(find(wrapper, 'kpi-tables').text()).toContain('38%')
    expect(find(wrapper, 'kpi-orders').text()).toContain('2')
    expect(find(wrapper, 'kpi-revenue').text()).toContain('20 418 F CFA')
    expect(find(wrapper, 'kpi-revenue').text()).toContain('1 commande ce jour')
  })

  it('salue la personne connectée, avec la date et l’heure de mise à jour', async () => {
    await mountAs()

    expect(find(wrapper, 'greeting').text()).toMatch(/^(Bonjour|Bonsoir), Awa$/)
    expect(find(wrapper, 'date').text()).toMatch(/^\p{Lu}\p{Ll}+ \d{1,2} \p{L}+ \d{4}$/u)
    expect(find(wrapper, 'updated').text()).toMatch(/^Mis à jour à \d{2}:\d{2}$/)
  })

  it('liste les commandes récentes, à emporter comprises', async () => {
    await mountAs()
    const rows = wrapper.findAll('[data-test="order-row"]')

    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('#ORD-1')
    expect(rows[0].text()).toContain('Table 3')
    expect(rows[0].text()).toContain('4 920 F CFA')
    expect(rows[0].text()).toContain('En préparation')
    expect(rows[1].text()).toContain('À emporter')
    expect(rows[1].text()).toContain('Payé')
    expect(wrapper.text()).not.toContain('undefined')
  })

  it('l’administrateur voit tous les accès rapides', async () => {
    await mountAs('admin')

    expect(links(wrapper)).toEqual(expect.arrayContaining(['/orders/new', '/payments', '/logs', '/users', '/settings']))
  })

  it('le gérant n’a ni le personnel ni la fiche du restaurant', async () => {
    await mountAs('manager')

    expect(links(wrapper)).toEqual(expect.arrayContaining(['/orders/new', '/payments', '/logs']))
    expect(links(wrapper)).not.toContain('/users')
    expect(links(wrapper)).not.toContain('/settings')
  })

  it('« Actualiser » recharge sur place, sans reprendre les squelettes', async () => {
    await mountAs()
    api.get.mockImplementation(() => new Promise(() => {}))

    await find(wrapper, 'refresh').trigger('click')

    expect(find(wrapper, 'skeleton').exists()).toBe(false)
    expect(find(wrapper, 'kpi-tables').exists()).toBe(true)
    expect(find(wrapper, 'refresh').attributes('disabled')).toBeDefined()
  })

  it('si les statistiques échouent : message et « Réessayer »', async () => {
    respond({ statsOk: false })
    await mountAs()

    expect(find(wrapper, 'error').text()).toContain('Impossible de charger le tableau de bord.')
    expect(find(wrapper, 'kpi-tables').exists()).toBe(false)

    respond()
    await find(wrapper, 'retry').trigger('click')
    await flushPromises()

    expect(find(wrapper, 'error').exists()).toBe(false)
    expect(find(wrapper, 'kpi-tables').exists()).toBe(true)
  })

  it('si seules les commandes échouent, les statistiques restent affichées', async () => {
    respond({ ordersOk: false })
    await mountAs()

    expect(find(wrapper, 'kpi-revenue').exists()).toBe(true)
    expect(find(wrapper, 'orders-error').text()).toBe('Impossible de charger les commandes récentes.')
  })

  it('sans commande récente : message et accès pour en prendre une', async () => {
    respond({ list: [] })
    await mountAs()

    expect(find(wrapper, 'empty-orders').text()).toContain('Aucune commande récente')
    expect(find(wrapper, 'empty-cta').exists()).toBe(true)
  })
})
