import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import Logs from '@/views/Logs.vue'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))

import api from '@/services/api'

const page = (overrides = {}) => ({
  data: [
    {
      id: 'l1', action: 'payment.processed', description: 'Commande #ORD-1 payée (Moov Money · 7 600 F CFA)',
      user_name: 'Awa Koffi', ip_address: '127.0.0.1', created_at: '2026-12-02T09:35:09+00:00',
      category: 'Paiements', badge: 'Paiement', is_operational: true,
    },
    {
      id: 'l2', action: 'menu.item_updated', description: 'Plat « Salade » modifié : épuisé',
      user_name: 'Awa Koffi', ip_address: '127.0.0.1', created_at: '2026-12-02T09:33:51+00:00',
      category: 'Menu', badge: 'Menu', is_operational: false,
    },
  ],
  current_page: 1,
  last_page: 1,
  total: 2,
  counts: {
    total: 23, operational: 19, audit: 4,
    categories: { Paiements: 5, Commandes: 13, Tables: 1, Menu: 2, 'Paramètres': 1, Connexions: 1, Utilisateurs: 0 },
  },
  ...overrides,
})

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)
const lastParams = () => api.get.mock.lastCall[1].params

const mountView = async (body = page()) => {
  api.get.mockResolvedValue({ data: body })
  const wrapper = mount(Logs)
  await flushPromises()
  return wrapper
}

describe('écran Journal d’activité', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('charge la première page sans filtre', async () => {
    await mountView()

    expect(api.get).toHaveBeenCalledTimes(1)
    expect(api.get).toHaveBeenCalledWith('/logs', { params: { page: 1 } })
  })

  it('affiche le total, les onglets et les cartes avec les compteurs du backend', async () => {
    const wrapper = await mountView()

    expect(find(wrapper, 'archive-badge').text()).toBe('Registre figé · 23 événements')
    expect(find(wrapper, 'scope-all').text()).toContain('(23)')
    expect(find(wrapper, 'scope-operational').text()).toContain('(19)')
    expect(find(wrapper, 'scope-audit').text()).toContain('(4)')
    expect(find(wrapper, 'card-Paiements').text()).toContain('5')
    expect(find(wrapper, 'card-Commandes').text()).toContain('13')
    expect(find(wrapper, 'card-Utilisateurs').text()).toContain('0')
  })

  it('affiche chaque événement avec ses badges, son utilisateur, son IP et son heure', async () => {
    const wrapper = await mountView()
    const rows = wrapper.findAll('[data-test="log-row"]')

    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('Commande #ORD-1 payée (Moov Money · 7 600 F CFA)')
    expect(rows[0].text()).toContain('Paiement')
    expect(rows[0].text()).toContain('Opérationnel (Flux + Audit)')
    expect(rows[0].text()).toContain('payment.processed')
    expect(rows[0].text()).toContain('Awa Koffi')
    expect(rows[0].text()).toContain('IP 127.0.0.1')
    expect(rows[0].text()).toContain('02/12/2026 à 10:35:09')
    expect(rows[1].text()).toContain('Audit / Config uniquement')
  })

  it('un onglet de portée recharge la première page', async () => {
    const wrapper = await mountView()

    await find(wrapper, 'scope-operational').trigger('click')
    await flushPromises()

    expect(lastParams()).toEqual({ page: 1, scope: 'operational' })
    expect(find(wrapper, 'scope-operational').classes()).toContain('active')
  })

  it('une carte filtre par catégorie, un second clic retire le filtre', async () => {
    const wrapper = await mountView()

    await find(wrapper, 'card-Menu').trigger('click')
    await flushPromises()
    expect(lastParams()).toEqual({ page: 1, category: 'Menu' })

    await find(wrapper, 'card-Menu').trigger('click')
    await flushPromises()
    expect(lastParams()).toEqual({ page: 1 })
  })

  it('la liste déroulante filtre aussi par catégorie', async () => {
    const wrapper = await mountView()

    await find(wrapper, 'category').setValue('Tables')
    await flushPromises()

    expect(lastParams()).toEqual({ page: 1, category: 'Tables' })
  })

  it('la période envoie les deux dates', async () => {
    const wrapper = await mountView()

    await find(wrapper, 'date-from').setValue('2026-12-01')
    await find(wrapper, 'date-from').trigger('change')
    await find(wrapper, 'date-to').setValue('2026-12-02')
    await find(wrapper, 'date-to').trigger('change')
    await flushPromises()

    expect(lastParams()).toEqual({ page: 1, date_from: '2026-12-01', date_to: '2026-12-02' })
  })

  it('la recherche attend la fin de la saisie avant d’appeler le backend', async () => {
    const wrapper = await mountView()
    vi.useFakeTimers()

    await find(wrapper, 'search').setValue('moov')
    expect(api.get).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(400)
    vi.useRealTimers()
    await flushPromises()

    expect(api.get).toHaveBeenCalledTimes(2)
    expect(lastParams()).toEqual({ page: 1, search: 'moov' })
  })

  it('ne se recharge jamais tout seul', async () => {
    await mountView()
    vi.useFakeTimers()

    vi.advanceTimersByTime(10 * 60 * 1000)

    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('« Actualiser l’archive » recharge la page et les filtres en cours', async () => {
    const wrapper = await mountView()

    await find(wrapper, 'scope-audit').trigger('click')
    await flushPromises()
    await find(wrapper, 'refresh').trigger('click')
    await flushPromises()

    expect(api.get).toHaveBeenCalledTimes(3)
    expect(lastParams()).toEqual({ page: 1, scope: 'audit' })
  })

  it('pagination : page suivante, puis retour', async () => {
    const wrapper = await mountView(page({ last_page: 3, total: 120 }))

    expect(find(wrapper, 'page-info').text()).toContain('Page 1 / 3')
    expect(find(wrapper, 'prev').attributes('disabled')).toBeDefined()

    await find(wrapper, 'next').trigger('click')
    await flushPromises()

    expect(lastParams()).toEqual({ page: 2 })
  })

  it('« Effacer les filtres » remet tout à zéro', async () => {
    const wrapper = await mountView()
    expect(find(wrapper, 'clear').exists()).toBe(false)

    await find(wrapper, 'scope-audit').trigger('click')
    await flushPromises()
    await find(wrapper, 'clear').trigger('click')
    await flushPromises()

    expect(lastParams()).toEqual({ page: 1 })
    expect(find(wrapper, 'clear').exists()).toBe(false)
  })

  it('une sélection vide le dit', async () => {
    const wrapper = await mountView(page({ data: [], total: 0 }))

    expect(find(wrapper, 'empty').text()).toBe('Aucun événement enregistré pour cette sélection.')
  })

  it('en cas d’échec : message et « Réessayer »', async () => {
    api.get.mockRejectedValue(new Error('500'))
    const wrapper = mount(Logs)
    await flushPromises()

    expect(find(wrapper, 'error').text()).toContain('Impossible de charger le journal.')

    api.get.mockResolvedValue({ data: page() })
    await find(wrapper, 'retry').trigger('click')
    await flushPromises()

    expect(find(wrapper, 'error').exists()).toBe(false)
    expect(wrapper.findAll('[data-test="log-row"]')).toHaveLength(2)
  })
})
