import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import OrderCard from '@/components/orders/OrderCard.vue'

const base = {
  id: 'o1',
  order_number: 'ORD-1',
  created_at: '2026-12-04T09:00:00Z',
  guest_count: 2,
  total: 5000,
  table: { number: '3' },
  pending_collection_request_id: null,
  items: [{ id: 'i1', menu_item_id: 'm1', item_name: 'Yassa', quantity: 1, total_price: 5000, kitchen_status: 'ready', options: [] }],
}

const mountCard = (order, props = {}) =>
  mount(OrderCard, { props: { order, now: Date.parse('2026-12-04T09:10:00Z'), ...props } })

const ACTION = /Annuler|Confirmer|Demander|Retirer/
const actionButtons = (wrapper) =>
  wrapper
    .findAll('button')
    .map((button) => `${button.text()} ${button.attributes('aria-label') ?? ''}`)
    .filter((label) => ACTION.test(label))

describe('OrderCard : consultation seule', () => {
  it('une commande prête garde son bandeau mais perd le bouton de service', () => {
    const waiter = mountCard({ ...base, status: 'ready' })
    expect(waiter.text()).toContain('Confirmer le service')

    const cashier = mountCard({ ...base, status: 'ready' }, { readOnly: true })
    expect(cashier.text()).toContain('Commande prête au passe')
    expect(cashier.text()).not.toContain('Confirmer le service')
  })

  it('une commande servie perd le bouton d’encaissement mais montre une demande déjà transmise', () => {
    const waiter = mountCard({ ...base, status: 'served' })
    expect(waiter.text()).toContain('Demander l\'encaissement')

    const cashier = mountCard({ ...base, status: 'served' }, { readOnly: true })
    expect(cashier.text()).not.toContain('Demander l\'encaissement')

    const pending = mountCard({ ...base, status: 'served', pending_collection_request_id: 'r1' }, { readOnly: true })
    expect(pending.text()).toContain('Demande d\'encaissement transmise')
  })

  it('aucun bouton d’action, quel que soit le statut', () => {
    for (const status of ['open', 'in_progress', 'ready', 'served']) {
      const wrapper = mountCard({ ...base, status }, { readOnly: true, menuOutIds: new Set(['m1']) })

      expect(actionButtons(wrapper), status).toEqual([])
    }
  })
})
