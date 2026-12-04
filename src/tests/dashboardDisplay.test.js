import { describe, it, expect } from 'vitest'
import {
  clockLabel,
  dashboardCards,
  dateLabel,
  firstName,
  greeting,
  occupancyPercent,
  occupancyTone,
  quickActions,
  recentOrderRows,
} from '@/utils/dashboardDisplay'

describe('occupancyPercent', () => {
  it('arrondit le taux d’occupation', () => {
    expect(occupancyPercent({ tables: 8, occupiedTables: 3 })).toBe(38)
    expect(occupancyPercent({ tables: 4, occupiedTables: 1 })).toBe(25)
  })

  it('zéro sans table ou sans données', () => {
    expect(occupancyPercent({ tables: 0, occupiedTables: 0 })).toBe(0)
    expect(occupancyPercent(null)).toBe(0)
  })

  it('ne dépasse jamais 100 %', () => {
    expect(occupancyPercent({ tables: 4, occupiedTables: 9 })).toBe(100)
  })
})

describe('occupancyTone', () => {
  it('rouge au-delà de 70 %, vert sinon (règle de l’ancien tableau de bord)', () => {
    expect(occupancyTone(70)).toBe('success')
    expect(occupancyTone(71)).toBe('danger')
    expect(occupancyTone(0)).toBe('success')
  })
})

describe('dashboardCards', () => {
  const stats = { tables: 8, occupiedTables: 3, activeOrders: 2, todayRevenue: 20418, todayOrders: 1 }

  it('construit les trois cartes avec les chiffres du backend', () => {
    expect(dashboardCards(stats)).toEqual([
      { key: 'tables', title: 'Tables occupées', value: '3', suffix: '/8', caption: '5 libres', percent: 38, tone: 'success' },
      { key: 'orders', title: 'Commandes actives', value: '2', caption: 'en cours de préparation' },
      { key: 'revenue', title: 'Chiffre d’affaires du jour', value: '20 418 F CFA', caption: '1 commande ce jour' },
    ])
  })

  it('accorde les libellés (singulier, aucune commande, pluriel)', () => {
    const cards = dashboardCards({ tables: 4, occupiedTables: 3, activeOrders: 0, todayRevenue: 0, todayOrders: 0 })

    expect(cards[0].caption).toBe('1 libre')
    expect(cards[1].caption).toBe('Aucune commande en cours')
    expect(cards[2].caption).toBe('0 commande ce jour')
    expect(dashboardCards({ ...stats, todayOrders: 12 })[2].caption).toBe('12 commandes ce jour')
  })

  it('n’invente rien sans statistiques', () => {
    const cards = dashboardCards(null)

    expect(cards[0]).toMatchObject({ value: '0', suffix: '/0', percent: 0 })
    expect(cards[2].value).toBe('0 F CFA')
  })
})

describe('greeting, dateLabel et clockLabel', () => {
  it('bonjour avant 18 h, bonsoir ensuite (heure du restaurant)', () => {
    expect(greeting(Date.parse('2026-12-04T09:00:00Z'))).toBe('Bonjour')
    expect(greeting(Date.parse('2026-12-04T16:59:00Z'))).toBe('Bonjour')
    expect(greeting(Date.parse('2026-12-04T17:30:00Z'))).toBe('Bonsoir')
  })

  it('la date suit le jour du restaurant, avec une majuscule', () => {
    expect(dateLabel(Date.parse('2026-12-04T09:00:00Z'))).toBe('Vendredi 4 décembre 2026')
    expect(dateLabel(Date.parse('2026-12-04T23:30:00Z'))).toBe('Samedi 5 décembre 2026')
  })

  it('l’heure de mise à jour est celle du restaurant', () => {
    expect(clockLabel(Date.parse('2026-12-04T09:05:00Z'))).toBe('10:05')
  })
})

describe('firstName', () => {
  it('garde le premier mot, sans planter', () => {
    expect(firstName('Awa Koffi')).toBe('Awa')
    expect(firstName('  Marie  Claire ')).toBe('Marie')
    expect(firstName('')).toBe('')
    expect(firstName(null)).toBe('')
  })
})

describe('recentOrderRows', () => {
  const orders = [
    { id: 'o1', order_number: 'ORD-1', status: 'in_progress', total: 4920, created_at: '2026-12-02T09:35:09+00:00', table: { number: '3' } },
    { id: 'o2', order_number: 'ORD-2', status: 'paid', total: 7600, created_at: '2026-12-02T09:34:58+00:00', table: null },
  ]

  it('décrit chaque commande, table ou à emporter', () => {
    const rows = recentOrderRows(orders)

    expect(rows[0]).toEqual({
      id: 'o1', number: '#ORD-1', place: 'Table 3', takeaway: false,
      total: '4 920 F CFA', status: 'En préparation', tone: 'brand', time: '02/12/2026 à 10:35',
    })
    expect(rows[1]).toMatchObject({ place: 'À emporter', takeaway: true, status: 'Payé', tone: 'success' })
  })

  it('un statut inconnu garde son nom brut', () => {
    expect(recentOrderRows([{ ...orders[0], status: 'bizarre' }])[0]).toMatchObject({ status: 'bizarre', tone: 'soft' })
  })

  it('limite à dix lignes et accepte l’absence de données', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...orders[0], id: `o${i}` }))

    expect(recentOrderRows(many)).toHaveLength(10)
    expect(recentOrderRows(null)).toEqual([])
  })
})

describe('quickActions', () => {
  const only = (allowed) => (name) => allowed.includes(name)

  it('l’administrateur voit les neuf accès, dans l’ordre', () => {
    const actions = quickActions(() => true)

    expect(actions.map((action) => action.key)).toEqual([
      'NewOrderSelect', 'Tables', 'Orders', 'Kitchen', 'Menu', 'Payments', 'Logs', 'Users', 'RestaurantSettings',
    ])
    expect(actions[0]).toMatchObject({ to: '/orders/new', label: 'Prendre une commande', icon: 'plus' })
  })

  it('le gérant n’a ni le personnel ni la fiche du restaurant', () => {
    const actions = quickActions(only(['Tables', 'Menu', 'Orders', 'NewOrderSelect', 'Kitchen', 'Payments', 'Logs']))

    expect(actions.map((action) => action.key)).toEqual(['NewOrderSelect', 'Tables', 'Orders', 'Kitchen', 'Menu', 'Payments', 'Logs'])
  })

  it('aucun droit : aucun accès', () => {
    expect(quickActions(() => false)).toEqual([])
  })
})
