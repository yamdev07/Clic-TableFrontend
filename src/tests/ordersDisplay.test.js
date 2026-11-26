import { describe, it, expect } from 'vitest'
import {
  canRemoveItem,
  canShowCancel,
  countByStatus,
  deriveAlerts,
  displayStatus,
  estimatedMinutes,
  formatDateTime,
  getTimer,
  hasStartedItem,
  isTakeaway,
  itemStatusLabel,
  matchesSearch,
  placeLabel,
  sortOrders,
  summarizeItems,
  todayStats,
} from '@/utils/ordersDisplay'

const STRUCK = '2026-11-25T10:01:00.000000Z'
const NOW = Date.parse('2026-11-25T10:05:00Z') // 11:05 à Porto-Novo

const item = (id, extra = {}) => ({
  id,
  menu_item_id: `m-${id}`,
  item_name: `Plat ${id}`,
  quantity: 1,
  total_price: 1000,
  kitchen_status: 'pending',
  out_of_stock_at: null,
  ...extra,
})

const order = (id, status, extra = {}) => ({
  id,
  order_number: `ORD-${id}`,
  status,
  type: 'dine_in',
  table: { number: '3' },
  confirmed_at: '2026-11-25T10:00:00.000000Z',
  created_at: '2026-11-25T09:59:00.000000Z',
  total: 5000,
  pending_collection_request_id: null,
  items: [item(`${id}a`)],
  ...extra,
})

describe('displayStatus', () => {
  it('une commande open pas encore envoyée en cuisine est un brouillon', () => {
    expect(displayStatus(order('1', 'open', { confirmed_at: null }))).toBe('draft')
  })

  it('une commande open envoyée et les autres statuts gardent leur statut', () => {
    expect(displayStatus(order('1', 'open'))).toBe('open')
    for (const status of ['in_progress', 'ready', 'served', 'paid', 'cancelled']) {
      expect(displayStatus(order('1', status))).toBe(status)
    }
  })
})

describe('lieu, plats commencés et statut des plats', () => {
  it('placeLabel et isTakeaway', () => {
    expect(placeLabel(order('1', 'open'))).toBe('Table 3')
    const takeaway = order('2', 'open', { type: 'takeaway', table: null })
    expect(isTakeaway(takeaway)).toBe(true)
    expect(placeLabel(takeaway)).toBe('À emporter')
  })

  it('hasStartedItem ignore les plats barrés', () => {
    expect(hasStartedItem(order('1', 'open'))).toBe(false)
    expect(hasStartedItem(order('2', 'in_progress', { items: [item('a', { kitchen_status: 'cooking' })] }))).toBe(true)
    expect(
      hasStartedItem(
        order('3', 'in_progress', { items: [item('a', { kitchen_status: 'served', out_of_stock_at: STRUCK })] }),
      ),
    ).toBe(false)
  })

  it('itemStatusLabel', () => {
    expect(itemStatusLabel(item('a'))).toBe('En attente')
    expect(itemStatusLabel(item('a', { kitchen_status: 'cooking' }))).toBe('En cuisson')
    expect(itemStatusLabel(item('a', { kitchen_status: 'ready' }))).toBe('Prêt')
    expect(itemStatusLabel(item('a', { kitchen_status: 'served', out_of_stock_at: STRUCK }))).toBe('Rupture')
  })
})

describe('canShowCancel', () => {
  it('une commande en attente peut être annulée, brouillon compris', () => {
    expect(canShowCancel(order('1', 'open'))).toBe(true)
    expect(canShowCancel(order('2', 'open', { confirmed_at: null }))).toBe(true)
  })

  it("une commande lancée ne peut l'être que si tous ses plats sont barrés", () => {
    const cooking = order('1', 'in_progress', { items: [item('a', { kitchen_status: 'cooking' })] })
    const allStruck = order('2', 'in_progress', {
      items: [item('a', { out_of_stock_at: STRUCK, kitchen_status: 'served' }), item('b', { out_of_stock_at: STRUCK })],
    })
    const mixed = order('3', 'in_progress', { items: [item('a'), item('b', { out_of_stock_at: STRUCK })] })
    expect(canShowCancel(cooking)).toBe(false)
    expect(canShowCancel(allStruck)).toBe(true)
    expect(canShowCancel(mixed)).toBe(false)
    expect(canShowCancel(order('4', 'in_progress', { items: [] }))).toBe(false)
  })

  it('jamais pour une commande prête, servie, payée ou annulée', () => {
    for (const status of ['ready', 'served', 'paid', 'cancelled']) {
      expect(canShowCancel(order('1', status))).toBe(false)
    }
    expect(canShowCancel(null)).toBe(false)
  })
})

describe('canRemoveItem', () => {
  it('autorise le retrait d\'un plat indisponible sur une commande en attente', () => {
    const open = order('1', 'open', { items: [item('a'), item('b', { out_of_stock_at: STRUCK })] })
    expect(canRemoveItem(open, open.items[1], new Set())).toBe(true)
    expect(canRemoveItem(open, open.items[0], new Set(['m-a']))).toBe(true)
  })

  it('refuse un plat disponible, une demande d\'encaissement en attente ou une commande lancée', () => {
    const open = order('1', 'open')
    expect(canRemoveItem(open, open.items[0], new Set())).toBe(false)
    const pending = order('2', 'open', { pending_collection_request_id: 'cr1' })
    expect(canRemoveItem(pending, pending.items[0], new Set(['m-2a']))).toBe(false)
    const launched = order('3', 'in_progress', { items: [item('a', { out_of_stock_at: STRUCK })] })
    expect(canRemoveItem(launched, launched.items[0], new Set())).toBe(false)
  })
})

describe('deriveAlerts', () => {
  it('une commande prête donne l\'alerte « au passe »', () => {
    const alerts = deriveAlerts([order('1', 'ready'), order('2', 'served')], new Set())
    expect(alerts.ready.map((entry) => entry.order.id)).toEqual(['1'])
  })

  it('plat en rupture dans le menu sur une commande envoyée : alerte bloquante', () => {
    const o = order('1', 'open', { items: [item('a'), item('b')] })
    const alerts = deriveAlerts([o], new Set(['m-a']))
    expect(alerts.blocking).toHaveLength(1)
    expect(alerts.blocking[0].items.map((i) => i.id)).toEqual(['a'])
    expect(alerts.allOut).toHaveLength(0)
  })

  it('tous les plats indisponibles : alerte « tous les plats en rupture »', () => {
    const open = order('1', 'open', { items: [item('a')] })
    const launched = order('2', 'in_progress', { items: [item('a', { out_of_stock_at: STRUCK }), item('b', { out_of_stock_at: STRUCK })] })
    const alerts = deriveAlerts([open, launched], new Set(['m-a']))
    expect(alerts.allOut.map((entry) => entry.order.id)).toEqual(['1', '2'])
    expect(alerts.blocking).toHaveLength(0)
  })

  it('commande lancée avec un plat barré parmi d\'autres : information de rupture', () => {
    const o = order('1', 'in_progress', {
      items: [item('a', { kitchen_status: 'cooking' }), item('b', { out_of_stock_at: STRUCK })],
    })
    const alerts = deriveAlerts([o], new Set())
    expect(alerts.info).toHaveLength(1)
    expect(alerts.info[0].items.map((i) => i.id)).toEqual(['b'])
  })

  it('ignore les brouillons et les plats en rupture du menu sur une commande lancée', () => {
    const draft = order('1', 'open', { confirmed_at: null, items: [item('a')] })
    const launched = order('2', 'in_progress', { items: [item('b', { kitchen_status: 'cooking' })] })
    const alerts = deriveAlerts([draft, launched], new Set(['m-a', 'm-b']))
    expect(alerts).toEqual({ ready: [], blocking: [], allOut: [], info: [] })
  })
})

describe('getTimer', () => {
  it('pas de chrono pour un brouillon', () => {
    expect(getTimer(order('1', 'open', { confirmed_at: null }), NOW)).toBeNull()
  })

  it('commande envoyée : temps écoulé depuis l\'envoi et part de la durée estimée', () => {
    const t = getTimer(order('1', 'open', { estimated_prep_time: 15 }), NOW)
    expect(t).toEqual({ tone: 'waiting', label: 'Attente', value: '05:00', progress: 300 / 900 })
  })

  it('en retard quand la durée estimée est dépassée', () => {
    const t = getTimer(order('1', 'in_progress', { estimated_prep_time: 3 }), NOW)
    expect(t).toEqual({ tone: 'late', label: 'Retard', value: '05:00', progress: 1 })
  })

  it('sans durée estimée du backend : jamais de retard', () => {
    const t = getTimer(order('1', 'in_progress'), NOW)
    expect(t).toEqual({ tone: 'cooking', label: 'Cuisson', value: '05:00', progress: 1 })
  })

  it('états finaux : anneau plein sans chiffre inventé', () => {
    expect(getTimer(order('1', 'ready'), NOW)).toEqual({ tone: 'green', label: 'Prêt', value: '', progress: 1 })
    expect(getTimer(order('1', 'served'), NOW).tone).toBe('green')
    expect(getTimer(order('1', 'paid'), NOW).label).toBe('Payé ✓')
    expect(getTimer(order('1', 'cancelled'), NOW)).toEqual({ tone: 'grey', label: 'Annulé', value: '', progress: 1 })
  })
})

describe('compteurs, recherche, tri et formats', () => {
  it('countByStatus ne compte pas les brouillons dans « en attente »', () => {
    const counts = countByStatus([
      order('1', 'open'),
      order('2', 'open', { confirmed_at: null }),
      order('3', 'ready'),
      order('4', 'cancelled'),
    ])
    expect(counts).toEqual({ all: 4, open: 1, in_progress: 0, ready: 1, served: 0, paid: 0, cancelled: 1 })
  })

  it('todayStats compte le jour dans le fuseau du restaurant', () => {
    const stats = todayStats(
      [
        order('1', 'served', { created_at: '2026-11-25T09:00:00Z' }),
        order('2', 'open', { created_at: '2026-11-24T23:30:00Z' }), // 00:30 le 25 à Porto-Novo
        order('3', 'paid', { created_at: '2026-11-24T10:00:00Z' }), // la veille
      ],
      NOW,
    )
    expect(stats).toEqual({ total: 2, done: 1, percent: 50 })
  })

  it('todayStats sans commande', () => {
    expect(todayStats([], NOW)).toEqual({ total: 0, done: 0, percent: 0 })
  })

  it('matchesSearch : numéro, table, serveur et plat, sans tenir compte des accents', () => {
    const o = order('1', 'open', { user: { name: 'Jean Serveur' }, items: [item('a', { item_name: 'Thiéboudienne' })] })
    expect(matchesSearch(o, '')).toBe(true)
    expect(matchesSearch(o, 'ord-1')).toBe(true)
    expect(matchesSearch(o, 'table 3')).toBe(true)
    expect(matchesSearch(o, 'JEAN')).toBe(true)
    expect(matchesSearch(o, 'thieboudienne')).toBe(true)
    expect(matchesSearch(o, 'zzz')).toBe(false)
  })

  it('summarizeItems', () => {
    expect(summarizeItems([{ quantity: 2, item_name: 'A' }, { quantity: 1, item_name: 'B' }])).toBe('2x A, 1x B')
    expect(summarizeItems([])).toBe('0 article')
  })

  it('sortOrders par total et par date', () => {
    const list = [
      order('1', 'open', { total: 3000, created_at: '2026-11-25T09:00:00Z' }),
      order('2', 'open', { total: 1000, created_at: '2026-11-25T11:00:00Z' }),
      order('3', 'open', { total: 2000, created_at: '2026-11-25T10:00:00Z' }),
    ]
    expect(sortOrders(list, 'total', -1).map((o) => o.id)).toEqual(['1', '3', '2'])
    expect(sortOrders(list, 'total', 1).map((o) => o.id)).toEqual(['2', '3', '1'])
    expect(sortOrders(list, 'created_at', -1).map((o) => o.id)).toEqual(['2', '3', '1'])
  })

  it('formatDateTime dans le fuseau du restaurant', () => {
    expect(formatDateTime('2026-11-25T10:07:00.000000Z')).toBe('25/11/2026 à 11:07')
    expect(formatDateTime(null)).toBe('')
  })

  it('estimatedMinutes : 0 si le backend ne la renvoie pas', () => {
    expect(estimatedMinutes({ estimated_prep_time: 12 })).toBe(12)
    expect(estimatedMinutes({ estimated_prep_time: 14.6 })).toBe(15)
    expect(estimatedMinutes({ estimated_prep_time: 0 })).toBe(0)
    expect(estimatedMinutes({})).toBe(0)
  })
})
