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

const week = {
  period: 'week',
  cards: {
    tables: { active: 3, free: 9, total: 12 },
    revenue: { today: 20418, change_pct: 14.2 },
    orders: { total: 4, paid: 1, in_progress: 3 },
    covers: { today: 8, change_pct: null },
  },
  sales: {
    labels: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
    values: [15000, 20000, 12000, null, null, null, null],
    average: 15667,
    trend: 'up',
  },
  service: { avg_wait_minutes: 18, ready_under_15_pct: 88 },
  best_sellers: [
    { menu_item_id: 'm1', name: 'Yassa au poulet', quantity: 10, revenue: 50000, image: null },
    { menu_item_id: 'm2', name: 'Frites de patate douce', quantity: 4, revenue: 8000, image: null },
  ],
  activity: [
    { id: 'a1', action: 'order.sent_to_kitchen', description: 'Commande #ORD-1 envoyée en cuisine', user_name: 'Awa Koffi', entity_type: 'order', created_at: '2026-12-02T09:35:09+00:00' },
  ],
  recent_orders: [
    { id: 'o1', order_number: 'ORD-1', table_number: '3', server_name: 'Jean Serveur', total: 4920, status: 'in_progress', created_at: '2026-12-02T09:35:09+00:00' },
    { id: 'o2', order_number: 'ORD-2', table_number: null, server_name: null, total: 7600, status: 'paid', created_at: '2026-12-02T09:34:58+00:00' },
  ],
}

const month = {
  ...week,
  period: 'month',
  sales: { labels: ['1', '2', '3'], values: [18000, 22000, null], average: 20000, trend: 'down' },
}

const respond = ({ failMonth = false, failAll = false, overrides = {} } = {}) => {
  api.get.mockImplementation((url, config) => {
    if (url !== '/dashboard') return Promise.resolve({ data: {} })
    const period = config?.params?.period ?? 'week'
    if (failAll || (failMonth && period === 'month')) return Promise.reject(new Error('500'))
    return Promise.resolve({ data: { ...(period === 'month' ? month : week), ...overrides } })
  })
}

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)
const findAll = (wrapper, name) => wrapper.findAll(`[data-test="${name}"]`)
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

  it('charge le tableau de bord de la semaine, une seule fois', async () => {
    await mountAs()

    expect(api.get).toHaveBeenCalledTimes(1)
    expect(api.get).toHaveBeenCalledWith('/dashboard', { params: { period: 'week' } })
  })

  it('ne se recharge jamais tout seul', async () => {
    const interval = vi.spyOn(globalThis, 'setInterval')

    await mountAs()

    expect(interval).not.toHaveBeenCalled()
    expect(api.get).toHaveBeenCalledTimes(1)
    interval.mockRestore()
  })

  it('affiche des squelettes pendant le tout premier chargement seulement', async () => {
    api.get.mockImplementation(() => new Promise(() => {}))

    await mountAs('admin', { wait: false })

    expect(find(wrapper, 'skeleton').exists()).toBe(true)
    expect(find(wrapper, 'kpi-tables').exists()).toBe(false)
  })

  it('affiche les quatre cartes avec les chiffres du backend', async () => {
    await mountAs()

    expect(find(wrapper, 'kpi-tables').text()).toContain('3')
    expect(find(wrapper, 'kpi-tables').text()).toContain('/12')
    expect(find(wrapper, 'kpi-tables').text()).toContain('9 libres')
    expect(find(wrapper, 'kpi-revenue').text()).toContain('20 418 F CFA')
    expect(find(wrapper, 'kpi-revenue').text()).toContain('+14,2 % vs hier')
    expect(find(wrapper, 'kpi-orders').text()).toContain('1 payée · 3 en cours')
    expect(find(wrapper, 'kpi-covers').text()).toContain('8')
    expect(find(wrapper, 'kpi-covers').text()).toContain('Pas de comparaison avec hier')
  })

  it('salue la personne connectée, avec la date et l’heure de mise à jour', async () => {
    await mountAs()

    expect(find(wrapper, 'greeting').text()).toMatch(/^(Bonjour|Bonsoir), Awa$/)
    expect(find(wrapper, 'date').text()).toMatch(/^\p{Lu}\p{Ll}+ \d{1,2} \p{L}+ \d{4}$/u)
    expect(find(wrapper, 'updated').text()).toMatch(/^Mis à jour à \d{2}:\d{2}$/)
  })

  it('graphique : une barre par jour, aujourd’hui sélectionné, jours futurs « à venir »', async () => {
    await mountAs()

    expect(wrapper.findAll('[data-test^="bar-"]')).toHaveLength(7)
    expect(find(wrapper, 'bar-2').classes()).toContain('is-selected')
    expect(find(wrapper, 'day-detail').text()).toContain('Mercredi')
    expect(find(wrapper, 'day-detail').text()).toContain('12 000 F CFA')
    expect(find(wrapper, 'bar-3').classes()).toContain('is-future')
  })

  it('un jour à venir n’affiche aucun montant', async () => {
    await mountAs()

    await find(wrapper, 'bar-3').trigger('click')

    expect(find(wrapper, 'bar-3').classes()).toContain('is-selected')
    expect(find(wrapper, 'day-detail').text()).toContain('Jeudi')
    expect(find(wrapper, 'day-detail').text()).toContain('À venir')
    expect(find(wrapper, 'day-detail').text()).not.toContain('F CFA')
  })

  it('résumé : moyenne du backend, total des jours écoulés, tendance', async () => {
    await mountAs()
    const text = find(wrapper, 'sales-summary').text()

    expect(text).toContain('Moyenne hebdomadaire')
    expect(text).toContain('15 667 F CFA')
    expect(text).toContain('sur 3 jours écoulés')
    expect(text).toContain('47 000 F CFA')
    expect(find(wrapper, 'trend').text()).toContain('En hausse')
  })

  it('l’onglet Mois recharge avec la période demandée', async () => {
    await mountAs()

    await find(wrapper, 'period-month').trigger('click')
    await flushPromises()

    expect(api.get).toHaveBeenLastCalledWith('/dashboard', { params: { period: 'month' } })
    expect(find(wrapper, 'skeleton').exists()).toBe(false)
    expect(find(wrapper, 'period-month').classes()).toContain('is-active')
    expect(wrapper.findAll('[data-test^="bar-"]')).toHaveLength(3)
    expect(find(wrapper, 'sales-summary').text()).toContain('Moyenne mensuelle')
    expect(find(wrapper, 'trend').text()).toContain('En baisse')
  })

  it('si le changement de période échoue, la période affichée reste la précédente', async () => {
    respond({ failMonth: true })
    await mountAs()

    await find(wrapper, 'period-month').trigger('click')
    await flushPromises()

    expect(find(wrapper, 'period-week').classes()).toContain('is-active')
    expect(find(wrapper, 'period-month').classes()).not.toContain('is-active')
    expect(wrapper.findAll('[data-test^="bar-"]')).toHaveLength(7)
    expect(find(wrapper, 'error').exists()).toBe(false)
  })

  it('temps de préparation : minutes et part des plats prêts en moins de 15 min', async () => {
    await mountAs()

    expect(find(wrapper, 'service-minutes').text()).toBe('18 min')
    expect(find(wrapper, 'service-fast').text()).toBe('88 %')
  })

  it('aucun plat préparé aujourd’hui : message, pas de zéro inventé', async () => {
    respond({ overrides: { service: { avg_wait_minutes: null, ready_under_15_pct: null } } })
    await mountAs()

    expect(find(wrapper, 'empty-service').text()).toContain('Aucun plat préparé aujourd’hui')
    expect(find(wrapper, 'service-minutes').exists()).toBe(false)
  })
  it('moins d’une minute de préparation : « < 1 min »', async () => {
    respond({ overrides: { service: { avg_wait_minutes: 0, ready_under_15_pct: 100 } } })
    await mountAs()

    expect(find(wrapper, 'service-minutes').text()).toBe('< 1 min')
    expect(find(wrapper, 'service-fast').text()).toBe('100 %')
  })

  it('meilleures ventes : rang, nom, quantité et chiffre d’affaires', async () => {
    await mountAs()
    const rows = findAll(wrapper, 'best-row')

    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('#1')
    expect(rows[0].text()).toContain('Yassa au poulet')
    expect(rows[0].text()).toContain('10 vendus')
    expect(rows[0].text()).toContain('50 000 F CFA')
    expect(rows[1].text()).toContain('4 vendus')
  })

  it('flux d’activité : description, badge, utilisateur et heure', async () => {
    await mountAs()
    const rows = findAll(wrapper, 'activity-row')

    expect(rows).toHaveLength(1)
    expect(rows[0].text()).toContain('Commande #ORD-1 envoyée en cuisine')
    expect(rows[0].text()).toContain('Cuisine')
    expect(rows[0].text()).toContain('Awa Koffi')
    expect(rows[0].text()).toContain('02/12/2026 à 10:35')
  })

  it('liste les commandes récentes, à emporter comprises', async () => {
    await mountAs()
    const rows = findAll(wrapper, 'order-row')

    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('#ORD-1')
    expect(rows[0].text()).toContain('Table 3')
    expect(rows[0].text()).toContain('Jean Serveur')
    expect(rows[0].text()).toContain('4 920 F CFA')
    expect(rows[0].text()).toContain('En préparation')
    expect(rows[1].text()).toContain('À emporter')
    expect(rows[1].text()).toContain('Payé')
    expect(wrapper.text()).not.toContain('undefined')
  })

  it('états vides : meilleures ventes, activité et commandes', async () => {
    respond({ overrides: { best_sellers: [], activity: [], recent_orders: [] } })
    await mountAs()

    expect(find(wrapper, 'empty-best').exists()).toBe(true)
    expect(find(wrapper, 'empty-activity').exists()).toBe(true)
    expect(find(wrapper, 'empty-orders').text()).toContain('Aucune commande récente')
    expect(find(wrapper, 'empty-cta').exists()).toBe(true)
  })

  it('l’administrateur et le gérant ont les accès de la maquette', async () => {
    await mountAs('admin')
    expect(links(wrapper)).toEqual(expect.arrayContaining(['/orders', '/orders/new', '/menu', '/logs']))
    wrapper.unmount()

    await mountAs('manager')
    expect(links(wrapper)).toEqual(expect.arrayContaining(['/orders', '/orders/new', '/menu', '/logs']))
  })

  it('« Actualiser » recharge sur place, sans reprendre les squelettes', async () => {
    await mountAs()
    api.get.mockImplementation(() => new Promise(() => {}))

    await find(wrapper, 'refresh').trigger('click')

    expect(find(wrapper, 'skeleton').exists()).toBe(false)
    expect(find(wrapper, 'kpi-tables').exists()).toBe(true)
    expect(find(wrapper, 'refresh').attributes('disabled')).toBeDefined()
  })

  it('si le tableau de bord échoue : message et « Réessayer »', async () => {
    respond({ failAll: true })
    await mountAs()

    expect(find(wrapper, 'error').text()).toContain('Impossible de charger le tableau de bord.')
    expect(find(wrapper, 'kpi-tables').exists()).toBe(false)

    respond()
    await find(wrapper, 'retry').trigger('click')
    await flushPromises()

    expect(find(wrapper, 'error').exists()).toBe(false)
    expect(find(wrapper, 'kpi-tables').exists()).toBe(true)
  })
})
