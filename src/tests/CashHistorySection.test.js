import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CashHistorySection from '@/components/cash/CashHistorySection.vue'
import { buildHistoryCards } from '@/utils/cashDisplay'

const orders = [
  { id: 'o1', order_number: 'ORD-1', status: 'served', total: 4920, due_amount: 4920, created_at: '2026-10-29T09:07:00Z', table: { number: '1' }, user: { name: 'Jean Serveur' } },
  { id: 'o2', order_number: 'ORD-2', status: 'in_progress', total: 30750, due_amount: 30750, created_at: '2026-10-30T05:15:00Z', table: { number: '3' }, user: { name: 'Jean Serveur' } },
]
const moov = {
  id: 'p1', is_group: false, total_amount: 20418, method: 'mobile_money', operator: 'moov_money', reference: 'TX-MOOV-994821',
  cashier: { name: 'Marie Caissière' }, created_at: '2026-10-29T12:45:00Z', table_number: '8', waiter_name: 'Jean Serveur',
  order_created_at: '2026-10-29T11:30:00Z', orders_count: 1, cash_session: null,
  orders: [{ order_id: 'o9', order_number: 'ORD-9', table_number: '8', amount: 20418 }],
}
const cash = {
  id: 'p2', is_group: false, total_amount: 9840, method: 'cash', operator: null, reference: null,
  cashier: { name: 'Marie Caissière' }, created_at: '2026-11-30T11:00:00Z', table_number: null, waiter_name: 'Jean',
  order_created_at: '2026-11-30T10:00:00Z', orders_count: 1,
  cash_session: { code: 'SC-20261130-001', register_name: 'Caisse Principale' },
  orders: [{ order_id: 'o8', order_number: 'ORD-8', table_number: null, amount: 9840 }],
}

const mountSection = (props = {}) =>
  mount(CashHistorySection, {
    props: { cards: buildHistoryCards({ orders, payments: [moov, cash] }), ...props },
  })

const cards = (wrapper) => wrapper.findAll('[data-test="history-card"]')

describe('CashHistorySection', () => {
  it('affiche les cartes impayées puis les règlements', () => {
    const list = cards(mountSection())

    expect(list).toHaveLength(4)
    expect(list[0].text()).toContain('#ORD-2')
    expect(list[0].text()).toContain('Impayé')
  })

  it('une commande servie s’encaisse, une commande non servie est grisée', async () => {
    const wrapper = mountSection()
    const list = cards(wrapper)

    expect(list[0].find('[data-test="collect-locked"]').text()).toContain('Pas encore servie')
    expect(list[0].find('[data-test="collect"]').exists()).toBe(false)

    await list[1].find('[data-test="collect"]').trigger('click')
    expect(wrapper.emitted('collect')[0][0]).toMatchObject({ orderId: 'o1', collectState: 'direct' })
  })

  it('le bouton Facture émet la carte', async () => {
    const wrapper = mountSection()

    await cards(wrapper)[2].find('[data-test="invoice"]').trigger('click')

    expect(wrapper.emitted('invoice')[0][0]).toMatchObject({ orderId: 'o9', isPaid: true })
  })

  it('une carte payée montre le moyen, la référence et la caissière', () => {
    const text = cards(mountSection())[2].text()

    expect(text).toContain('Payé')
    expect(text).toContain('Mobile Money (Moov Money)')
    expect(text).toContain('TX-MOOV-994821')
    expect(text).toContain('Marie Caissière')
    expect(text).toContain('13:45')
    expect(text).toContain('Règlement effectué')
  })

  it('un règlement en espèces indique la caisse créditée et « À emporter »', () => {
    const text = cards(mountSection())[3].text()

    expect(text).toContain('Caisse : Caisse Principale · SC-20261130-001')
    expect(text).toContain('À emporter')
  })

  it('filtre par onglet', async () => {
    const wrapper = mountSection()

    await wrapper.find('[data-test="tab-paid"]').trigger('click')
    expect(cards(wrapper)).toHaveLength(2)

    await wrapper.find('[data-test="tab-unpaid"]').trigger('click')
    expect(cards(wrapper)).toHaveLength(2)
  })

  it('filtre par canal, carte bancaire comprise', async () => {
    const wrapper = mountSection()

    expect(wrapper.find('[data-test="channel-card"]').exists()).toBe(true)

    await wrapper.find('[data-test="channel-moov_money"]').trigger('click')
    expect(cards(wrapper)).toHaveLength(1)
    expect(cards(wrapper)[0].text()).toContain('#ORD-9')

    await wrapper.find('[data-test="channel-card"]').trigger('click')
    expect(wrapper.text()).toContain('Aucun élément correspondant aux filtres sélectionnés.')
  })

  it('propose « Charger plus » seulement s’il reste des règlements', async () => {
    expect(mountSection().find('[data-test="load-more"]').exists()).toBe(false)

    const wrapper = mountSection({ hasMore: true })
    await wrapper.find('[data-test="load-more"]').trigger('click')

    expect(wrapper.emitted('load-more')).toHaveLength(1)
  })
})
