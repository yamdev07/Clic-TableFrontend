import { describe, it, expect } from 'vitest'
import {
  CHANNEL_FILTERS,
  buildHistoryCards,
  buildPendingQueue,
  channelOf,
  filterHistoryCards,
  formatDateTime,
  formatMoney,
  formatSignedMoney,
  methodLabel,
  operatorLabel,
  placeLabel,
} from '@/utils/cashDisplay'

describe('formatMoney', () => {
  it('formate avec des espaces ordinaires', () => {
    expect(formatMoney(78228)).toBe('78 228 F CFA')
    expect(formatMoney('20418')).toBe('20 418 F CFA')
    expect(formatMoney(1234567)).toBe('1 234 567 F CFA')
    expect(formatMoney(0)).toBe('0 F CFA')
  })

  it("renvoie '' quand le montant est absent ou invalide", () => {
    expect(formatMoney(null)).toBe('')
    expect(formatMoney(undefined)).toBe('')
    expect(formatMoney('')).toBe('')
    expect(formatMoney('abc')).toBe('')
  })
})

describe('formatSignedMoney', () => {
  it('ajoute le signe', () => {
    expect(formatSignedMoney(1000)).toBe('+1 000 F CFA')
    expect(formatSignedMoney(-840)).toBe('-840 F CFA')
    expect(formatSignedMoney(0)).toBe('0 F CFA')
  })

  it("renvoie '' si absent", () => {
    expect(formatSignedMoney(null)).toBe('')
  })
})

describe('operatorLabel et methodLabel', () => {
  it('donne le nom de l’opérateur', () => {
    expect(operatorLabel('moov_money')).toBe('Moov Money')
    expect(operatorLabel('mtn_momo')).toBe('MTN MoMo')
    expect(operatorLabel('celtiis_cash')).toBe('Celtiis Cash')
    expect(operatorLabel(null)).toBe('')
  })

  it('donne le libellé du moyen de paiement, carte bancaire comprise', () => {
    expect(methodLabel('cash')).toBe('Espèces')
    expect(methodLabel('card')).toBe('Carte bancaire')
    expect(methodLabel('mobile_money', 'moov_money')).toBe('Mobile Money (Moov Money)')
    expect(methodLabel('mobile_money', null)).toBe('Mobile Money')
    expect(methodLabel('cheque')).toBe('')
    expect(methodLabel(undefined)).toBe('')
  })
})

describe('channelOf', () => {
  it('range un règlement dans son canal', () => {
    expect(channelOf('cash')).toBe('cash')
    expect(channelOf('card')).toBe('card')
    expect(channelOf('mobile_money', 'celtiis_cash')).toBe('celtiis_cash')
    expect(channelOf('mobile_money', null)).toBe('mobile_money')
    expect(channelOf('cheque')).toBeNull()
  })

  it('propose les canaux de la maquette plus la carte', () => {
    expect(CHANNEL_FILTERS.map((c) => c.key)).toEqual([
      'all', 'cash', 'card', 'mtn_momo', 'moov_money', 'celtiis_cash',
    ])
  })
})

describe('placeLabel', () => {
  it('affiche la table ou « À emporter »', () => {
    expect(placeLabel({ number: '3' })).toBe('Table 3')
    expect(placeLabel({ number: 3 })).toBe('Table 3')
    expect(placeLabel(null)).toBe('À emporter')
    expect(placeLabel({ number: '' })).toBe('À emporter')
    expect(placeLabel({ number: null })).toBe('À emporter')
  })
})

describe('formatDateTime', () => {
  it('affiche la date et l’heure du restaurant (Porto-Novo)', () => {
    expect(formatDateTime('2026-10-29T09:07:00Z')).toBe('29/10/2026 à 10:07')
  })

  it("renvoie '' si la date est absente ou invalide", () => {
    expect(formatDateTime('')).toBe('')
    expect(formatDateTime(null)).toBe('')
    expect(formatDateTime('pas une date')).toBe('')
  })
})

describe('buildPendingQueue', () => {
  const orders = [
    { id: 'o1', order_number: 'A', status: 'served', due_amount: 4920, pending_collection_request_id: null, table: { number: '1' }, user: { name: 'Jean Serveur' } },
    { id: 'o2', status: 'served', due_amount: 3000, pending_collection_request_id: 'r9' },
    { id: 'o3', status: 'in_progress', due_amount: 100 },
    { id: 'o4', status: 'served', due_amount: 0 },
  ]
  const request = {
    id: 'r1',
    orders: [{ id: 'o5', order_number: 'B' }],
    table: { id: 't', number: '2' },
    requester: { name: 'Marie' },
    total_amount: 6000,
    method: 'mobile_money',
    operator: 'moov_money',
    phone_number: '+22997001122',
  }

  it('met les demandes avant les commandes servies en attente du choix serveur', () => {
    const queue = buildPendingQueue([request], orders)

    expect(queue).toHaveLength(2)
    expect(queue[0]).toMatchObject({
      kind: 'request', id: 'r1', amount: 6000, method: 'mobile_money',
      operator: 'moov_money', phoneNumber: '+22997001122', serverName: 'Marie',
    })
    expect(queue[1]).toMatchObject({
      kind: 'awaiting_server', id: 'o1', amount: 4920, serverName: 'Jean Serveur', method: null,
    })
  })

  it('n’attend pas le choix du serveur pour une commande déjà dans une demande', () => {
    const covered = { ...request, orders: [{ id: 'o1' }] }
    const queue = buildPendingQueue([covered], orders)

    expect(queue.map((i) => i.kind)).toEqual(['request'])
  })

  it('ignore les commandes non servies, soldées ou déjà liées à une demande', () => {
    const queue = buildPendingQueue([], orders)

    expect(queue.map((i) => i.id)).toEqual(['o1'])
  })
})

describe('buildHistoryCards et filterHistoryCards', () => {
  const orders = [
    { id: 'o1', order_number: 'ORD-1', status: 'served', total: 4920, due_amount: 4920, created_at: '2026-10-29T09:07:00Z', table: { number: '1' }, user: { name: 'Jean Serveur' } },
    { id: 'o2', order_number: 'ORD-2', status: 'in_progress', total: 30750, due_amount: 30750, created_at: '2026-10-30T05:15:00Z', table: { number: '3' }, user: { name: 'Jean Serveur' } },
    { id: 'o3', order_number: 'ORD-3', status: 'open', confirmed_at: '2026-10-30T05:28:00Z', total: 22140, due_amount: 22140, created_at: '2026-10-30T05:28:00Z', table: null, user: { name: 'Marie Caissière' } },
    { id: 'o4', order_number: 'ORD-4', status: 'open', confirmed_at: null, total: 100, due_amount: 100, created_at: '2026-10-30T06:00:00Z' },
    { id: 'o5', order_number: 'ORD-5', status: 'paid', total: 100, due_amount: 0, created_at: '2026-10-30T06:00:00Z' },
    { id: 'o6', order_number: 'ORD-6', status: 'served', total: 100, due_amount: 0, created_at: '2026-10-30T06:00:00Z' },
  ]
  const moovRow = {
    id: 'p1', is_group: false, total_amount: 20418, method: 'mobile_money', operator: 'moov_money',
    reference: 'TX-MOOV-994821', cashier: { id: 'c1', name: 'Marie Caissière' },
    created_at: '2026-10-29T12:45:00Z', table_number: '8', waiter_name: 'Jean Serveur',
    order_created_at: '2026-10-29T11:30:00Z', orders_count: 1, cash_session: null,
    orders: [{ order_id: 'o9', order_number: 'ORD-20261029-9ZA4XC', table_number: '8', amount: 20418 }],
  }
  const cashRow = {
    id: 'p2', is_group: false, total_amount: 9840, method: 'cash', operator: null, reference: null,
    cashier: { id: 'c1', name: 'Marie Caissière' }, created_at: '2026-11-30T11:00:00Z',
    table_number: null, waiter_name: 'Jean Serveur', order_created_at: '2026-11-30T10:00:00Z',
    orders_count: 1, cash_session: { code: 'SC-20261130-001', register_name: 'Caisse Principale' },
    orders: [{ order_id: 'o8', order_number: 'ORD-8', table_number: null, amount: 9840 }],
  }

  it('met les impayés (les plus récents d’abord) avant les règlements', () => {
    const cards = buildHistoryCards({ orders, payments: [moovRow] })

    expect(cards.map((c) => c.key)).toEqual(['unpaid-o3', 'unpaid-o2', 'unpaid-o1', 'paid-p1'])
  })

  it('décrit une carte impayée avec son état d’encaissement', () => {
    const request = { id: 'r1', method: 'cash', operator: null, orders: [{ id: 'o1' }] }
    const cards = buildHistoryCards({ orders, requests: [request] })
    const byKey = Object.fromEntries(cards.map((c) => [c.key, c]))

    expect(byKey['unpaid-o1']).toMatchObject({
      isPaid: false, orderNumber: '#ORD-1', tableLabel: 'Table 1', serverName: 'Jean Serveur',
      dateLabel: '29/10/2026 à 10:07', amount: 4920, dueAmount: 4920,
      collectState: 'request', channel: 'cash', methodLabel: 'Espèces',
    })
    expect(byKey['unpaid-o1'].requestItem.id).toBe('r1')
    expect(byKey['unpaid-o2'].collectState).toBe('not_served')
    expect(byKey['unpaid-o3'].collectState).toBe('not_served')
    expect(byKey['unpaid-o3'].tableLabel).toBe('À emporter')
  })

  it('sans demande, une commande servie s’encaisse en direct', () => {
    const cards = buildHistoryCards({ orders })

    expect(cards.find((c) => c.key === 'unpaid-o1').collectState).toBe('direct')
  })

  it('ne montre ni brouillon, ni commande payée, ni commande soldée', () => {
    const keys = buildHistoryCards({ orders }).map((c) => c.key)

    expect(keys).not.toContain('unpaid-o4')
    expect(keys).not.toContain('unpaid-o5')
    expect(keys).not.toContain('unpaid-o6')
  })

  it('décrit une carte payée avec les champs du règlement', () => {
    const card = buildHistoryCards({ payments: [moovRow] })[0]

    expect(card).toMatchObject({
      isPaid: true, orderId: 'o9', orderNumber: '#ORD-20261029-9ZA4XC', tableLabel: 'Table 8',
      serverName: 'Jean Serveur', dateLabel: '29/10/2026 à 12:30', paidAtLabel: '13:45',
      amount: 20418, channel: 'moov_money', methodLabel: 'Mobile Money (Moov Money)',
      reference: 'TX-MOOV-994821', cashierName: 'Marie Caissière', registerLabel: null,
    })
  })

  it('indique la caisse créditée pour un règlement en espèces', () => {
    const card = buildHistoryCards({ payments: [cashRow] })[0]

    expect(card.channel).toBe('cash')
    expect(card.tableLabel).toBe('À emporter')
    expect(card.registerLabel).toBe('Caisse Principale · SC-20261130-001')
  })

  it('filtre par onglet et par canal', () => {
    const request = { id: 'r1', method: 'cash', operator: null, orders: [{ id: 'o1' }] }
    const cards = buildHistoryCards({ orders, payments: [moovRow, cashRow], requests: [request] })

    expect(filterHistoryCards(cards, 'all', 'all')).toHaveLength(cards.length)
    expect(filterHistoryCards(cards, 'unpaid', 'all').every((c) => !c.isPaid)).toBe(true)
    expect(filterHistoryCards(cards, 'paid', 'all').every((c) => c.isPaid)).toBe(true)
    expect(filterHistoryCards(cards, 'all', 'moov_money').map((c) => c.key)).toEqual(['paid-p1'])
    expect(filterHistoryCards(cards, 'all', 'cash').map((c) => c.key).sort()).toEqual(['paid-p2', 'unpaid-o1'])
    expect(filterHistoryCards(cards, 'paid', 'cash').map((c) => c.key)).toEqual(['paid-p2'])
  })
})
