import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CashHeader from '@/components/cash/CashHeader.vue'
import CashKpiCards from '@/components/cash/CashKpiCards.vue'
import CashDrawerSection from '@/components/cash/CashDrawerSection.vue'
import { drawerSummary, kpiCards, registerCard } from '@/utils/cashDisplay'

describe('CashHeader', () => {
  const mountHeader = (props = {}) =>
    mount(CashHeader, { props: { pendingCount: 1, openSessionsCount: 0, loading: false, ...props } })

  it('affiche le titre, le badge des demandes et le bouton du fond de caisse', () => {
    const wrapper = mountHeader()

    expect(wrapper.find('h1').text()).toBe('Caisse & Encaissements')
    expect(wrapper.find('[data-test="pending-badge"]').text()).toBe('1 demande(s) en attente')
    expect(wrapper.find('[data-test="drawer"]').text()).toContain('Fond de caisse (0 ouverte)')
  })

  it('émet les actions des boutons', async () => {
    const wrapper = mountHeader()

    await wrapper.find('[data-test="mobile-money"]').trigger('click')
    await wrapper.find('[data-test="z-report"]').trigger('click')
    await wrapper.find('[data-test="drawer"]').trigger('click')
    await wrapper.find('[data-test="refresh"]').trigger('click')

    expect(wrapper.emitted('open-mobile-money')).toHaveLength(1)
    expect(wrapper.emitted('open-z')).toHaveLength(1)
    expect(wrapper.emitted('open-drawer')).toHaveLength(1)
    expect(wrapper.emitted('refresh')).toHaveLength(1)
  })

  it('désactive Actualiser pendant un chargement', () => {
    expect(mountHeader({ loading: true }).find('[data-test="refresh"]').attributes('disabled')).toBeDefined()
  })

  it('désactive le fond de caisse tant qu’il n’est pas disponible', async () => {
    const wrapper = mountHeader({ drawerAvailable: false })
    const button = wrapper.find('[data-test="drawer"]')

    expect(button.attributes('disabled')).toBeDefined()
    await button.trigger('click')
    expect(wrapper.emitted('open-drawer')).toBeUndefined()
  })
})

describe('CashKpiCards', () => {
  it('affiche les trois cartes', () => {
    const wrapper = mount(CashKpiCards, {
      props: {
        cards: kpiCards({
          sales_today: 78228,
          orders_today_count: 4,
          collected_today: 20418,
          payments_count: 1,
          open_orders_amount: 57810,
          open_orders_count: 3,
        }),
      },
    })

    expect(wrapper.find('[data-test="kpi-sales"]').text()).toContain('78 228 F CFA')
    expect(wrapper.find('[data-test="kpi-collected"]').text()).toContain('20 418 F CFA')
    expect(wrapper.find('[data-test="kpi-pending"]').text()).toContain('57 810 F CFA')
    expect(wrapper.find('[data-test="kpi-pending"]').text()).toContain('3 commande(s) ouverte(s)')
  })

  it('affiche un tiret tant que les chiffres ne sont pas chargés', () => {
    const wrapper = mount(CashKpiCards, { props: { cards: kpiCards({}, false) } })

    expect(wrapper.find('[data-test="kpi-sales"]').text()).toContain('—')
  })
})

describe('CashDrawerSection', () => {
  const closed = { id: 'c2', name: 'Caisse Bar', location: 'Comptoir Bar', open_session: null, closed_sessions_count: 0 }
  const open = {
    id: 'c1',
    name: 'Caisse Principale',
    location: 'Accueil',
    closed_sessions_count: 0,
    open_session: { code: 'SC-1', opening_balance: 50000, expected_balance: 50000, movements_in: 0, movements_out: 0 },
  }

  const mountSection = (registers, requireOpen = true, props = {}) =>
    mount(CashDrawerSection, {
      props: {
        summary: drawerSummary(registers, requireOpen),
        registers: registers.map(registerCard),
        ...props,
      },
    })

  it('affiche le badge rouge quand aucune session n’est ouverte', () => {
    const wrapper = mountSection([closed])

    expect(wrapper.find('[data-test="drawer-badge"]').text()).toBe('Aucune session ouverte · Espèces bloquées')
    expect(wrapper.find('[data-test="drawer-subtitle"]').text()).toContain('fond initial')
  })

  it('affiche le badge vert et le solde d’une caisse ouverte', () => {
    const wrapper = mountSection([open, closed])

    expect(wrapper.find('[data-test="drawer-badge"]').text()).toBe('1 session(s) ouverte(s) · Espèces autorisées')
    const cards = wrapper.findAll('[data-test="register"]')
    expect(cards).toHaveLength(2)
    expect(cards[0].text()).toContain('Ouverte')
    expect(cards[0].text()).toContain('50 000 F CFA')
    expect(cards[1].text()).toContain('Comptoir Bar')
    expect(cards[1].text()).toContain('Ouvrir')
  })

  it('n’affiche pas de badge tant que l’état est inconnu', () => {
    expect(mountSection([closed], null).find('[data-test="drawer-badge"]').exists()).toBe(false)
  })

  it('émet la gestion et l’ouverture d’une caisse', async () => {
    const wrapper = mountSection([closed])

    await wrapper.find('[data-test="manage"]').trigger('click')
    await wrapper.find('[data-test="register"]').trigger('click')

    expect(wrapper.emitted('manage')).toHaveLength(1)
    expect(wrapper.emitted('open-register')[0]).toEqual(['c2'])
  })

  it('désactive les actions tant que la fenêtre n’existe pas', async () => {
    const wrapper = mountSection([closed], true, { manageDisabled: true })

    expect(wrapper.find('[data-test="manage"]').attributes('disabled')).toBeDefined()
    await wrapper.find('[data-test="register"]').trigger('click')
    expect(wrapper.emitted('open-register')).toBeUndefined()
  })

  it('le dit quand aucune caisse n’est configurée', () => {
    expect(mountSection([]).text()).toContain('Aucune caisse configurée')
  })
})
