import { describe, it, expect } from 'vitest'
import {
  activityRows,
  bestSellerRows,
  changeInfo,
  clockLabel,
  dashboardCards,
  dateLabel,
  defaultSelectedIndex,
  firstName,
  greeting,
  recentOrderRows,
  salesBars,
  salesSummary,
  selectedDay,
  serviceInfo,
  shortAmount,
  trendInfo,
} from '@/utils/dashboardDisplay'

describe('changeInfo', () => {
  it('hausse, baisse et stabilité, avec la virgule française', () => {
    expect(changeInfo(14.2)).toEqual({ text: '+14,2 % vs hier', tone: 'success' })
    expect(changeInfo(-5.5)).toEqual({ text: '-5,5 % vs hier', tone: 'danger' })
    expect(changeInfo(0)).toEqual({ text: '0 % vs hier', tone: 'muted' })
  })

  it('null quand le backend n’a pas de comparaison', () => {
    expect(changeInfo(null)).toBeNull()
    expect(changeInfo(undefined)).toBeNull()
  })
})

describe('dashboardCards', () => {
  const data = {
    cards: {
      tables: { active: 3, free: 9, total: 12 },
      revenue: { today: 20418, change_pct: 14.2 },
      orders: { total: 4, paid: 1, in_progress: 3 },
      covers: { today: 8, change_pct: -5.5 },
    },
  }

  it('construit les quatre cartes avec les chiffres du backend', () => {
    expect(dashboardCards(data)).toEqual([
      { key: 'tables', title: 'Tables actives', value: '3', suffix: '/12', caption: '9 libres', tone: 'muted' },
      { key: 'revenue', title: 'Recettes du jour', value: '20 418 F CFA', caption: '+14,2 % vs hier', tone: 'success' },
      { key: 'orders', title: 'Commandes du jour', value: '4', caption: '1 payée · 3 en cours', tone: 'muted' },
      { key: 'covers', title: 'Couverts servis', value: '8', caption: '-5,5 % vs hier', tone: 'danger' },
    ])
  })

  it('sans comparaison, le dit au lieu d’inventer un pourcentage', () => {
    const cards = dashboardCards({ cards: { ...data.cards, revenue: { today: 500, change_pct: null } } })

    expect(cards[1].caption).toBe('Pas de comparaison avec hier')
    expect(cards[1].tone).toBe('muted')
  })

  it('n’invente rien sans données', () => {
    const cards = dashboardCards(null)

    expect(cards[0]).toMatchObject({ value: '0', suffix: '/0', caption: '0 libre' })
    expect(cards[1].value).toBe('0 F CFA')
    expect(cards[3].value).toBe('0')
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

describe('shortAmount', () => {
  it('abrège les milliers', () => {
    expect(shortAmount(800)).toBe('800')
    expect(shortAmount(1500)).toBe('1,5k')
    expect(shortAmount(45000)).toBe('45k')
  })
})

describe('salesBars', () => {
  const sales = { labels: ['Lun', 'Mar', 'Mer', 'Jeu'], values: [15000, 45000, 12000, null] }

  it('hauteurs relatives au meilleur jour, pic marqué', () => {
    const bars = salesBars(sales)

    expect(bars[0]).toMatchObject({ label: 'Lun', value: 15000, short: '15k', height: 33, peak: false, future: false })
    expect(bars[1]).toMatchObject({ value: 45000, short: '45k', height: 100, peak: true })
    expect(bars[2]).toMatchObject({ height: 27, peak: false })
  })

  it('un jour à venir (null) n’est jamais un zéro', () => {
    expect(salesBars(sales)[3]).toMatchObject({ label: 'Jeu', future: true, value: null, short: '', height: 0, peak: false })
  })

  it('une période sans recette : barres minimales, aucun pic', () => {
    const bars = salesBars({ labels: ['Lun', 'Mar'], values: [0, 0] })

    expect(bars.map((bar) => bar.height)).toEqual([3, 3])
    expect(bars.some((bar) => bar.peak)).toBe(false)
  })

  it('accepte l’absence de données', () => {
    expect(salesBars(null)).toEqual([])
  })

  it('un seul jour écoulé : pas de « meilleur jour »', () => {
    const bars = salesBars({ labels: ['Lun', 'Mar'], values: [12000, null] })

    expect(bars[0]).toMatchObject({ value: 12000, height: 100, peak: false })
  })
})

describe('defaultSelectedIndex', () => {
  it('le dernier jour qui a une valeur (aujourd’hui)', () => {
    expect(defaultSelectedIndex({ values: [1, 2, null, null] })).toBe(1)
    expect(defaultSelectedIndex({ values: [0, null] })).toBe(0)
  })

  it('0 sans valeur ni données', () => {
    expect(defaultSelectedIndex({ values: [null, null] })).toBe(0)
    expect(defaultSelectedIndex(null)).toBe(0)
  })
})

describe('selectedDay', () => {
  const sales = { labels: ['Lun', 'Mar', 'Mer'], values: [15000, 45000, null], average: 30000 }

  it('décrit un jour écoulé et le compare à la moyenne', () => {
    expect(selectedDay(sales, 1)).toEqual({
      label: 'Mar', fullLabel: 'Mardi', future: false, peak: true,
      value: '45 000 F CFA', comparison: 'above', comparisonLabel: 'Au-dessus de la moyenne',
    })
    expect(selectedDay(sales, 0)).toMatchObject({ comparison: 'below', comparisonLabel: 'Sous la moyenne' })
  })

  it('un jour à venir n’a ni valeur ni comparaison', () => {
    expect(selectedDay(sales, 2)).toMatchObject({ future: true, value: '', comparison: null, comparisonLabel: '' })
  })

  it('un seul jour écoulé : ni pic ni comparaison à la moyenne', () => {
    const one = { labels: ['Lun', 'Mar'], values: [12000, null], average: 12000 }

    expect(selectedDay(one, 0)).toMatchObject({ value: '12 000 F CFA', peak: false, comparison: null, comparisonLabel: '' })
  })

  it('le mois nomme le jour par son numéro', () => {
    expect(selectedDay({ labels: ['1', '2'], values: [100, 200], average: 150 }, 1, 'month').fullLabel).toBe('Jour 2')
  })

  it('un index hors période donne null', () => {
    expect(selectedDay(sales, 9)).toBeNull()
  })
})

describe('salesSummary et trendInfo', () => {
  const sales = { labels: ['Lun', 'Mar', 'Mer'], values: [15000, 45000, null], average: 30000, trend: 'up' }

  it('total des jours écoulés, moyenne et tendance du backend', () => {
    expect(salesSummary(sales)).toEqual({
      average: '30 000 F CFA',
      total: '60 000 F CFA',
      averageLabel: 'Moyenne hebdomadaire',
      days: 'sur 2 jours écoulés',
      trend: { label: 'En hausse', tone: 'success' },
    })
  })

  it('libellés du mois et d’un seul jour écoulé', () => {
    const summary = salesSummary({ ...sales, values: [15000, null, null] }, 'month')

    expect(summary.averageLabel).toBe('Moyenne mensuelle')
    expect(summary.days).toBe('sur 1 jour écoulé')
  })

  it('les quatre états de tendance', () => {
    expect(trendInfo('down')).toEqual({ label: 'En baisse', tone: 'danger' })
    expect(trendInfo('stable')).toEqual({ label: 'Stable', tone: 'muted' })
    expect(trendInfo(null)).toEqual({ label: 'Comparaison indisponible', tone: 'muted' })
  })
})

describe('serviceInfo', () => {
  it('durée moyenne et part des plats prêts en moins de 15 minutes', () => {
       expect(serviceInfo({ avg_wait_minutes: 18, ready_under_15_pct: 88 })).toEqual({
      empty: false, value: '18 min', fast: '88 %', percent: 100,
    })
    expect(serviceInfo({ avg_wait_minutes: 9, ready_under_15_pct: 88.5 })).toMatchObject({ fast: '88,5 %', percent: 60 })
  })

  it('moins d’une minute en moyenne : « < 1 min », arc vide', () => {
    expect(serviceInfo({ avg_wait_minutes: 0, ready_under_15_pct: 100 })).toEqual({
      empty: false, value: '< 1 min', fast: '100 %', percent: 0,
    })
  })

  it('aucun plat prêt aujourd’hui : état vide, pas de zéro inventé', () => {
    expect(serviceInfo({ avg_wait_minutes: null, ready_under_15_pct: null })).toMatchObject({ empty: true, value: '' })
    expect(serviceInfo(null).empty).toBe(true)
  })
})

describe('bestSellerRows', () => {
  it('classe les plats, barre relative au meilleur', () => {
    const rows = bestSellerRows([
      { menu_item_id: 'm1', name: 'Yassa', quantity: 10, revenue: 50000 },
      { menu_item_id: 'm2', name: 'Frites', quantity: 1, revenue: 2000 },
    ])

    expect(rows[0]).toEqual({ id: 'm1', rank: 1, name: 'Yassa', quantity: '10 vendus', revenue: '50 000 F CFA', percent: 100 })
    expect(rows[1]).toMatchObject({ rank: 2, quantity: '1 vendu', percent: 10 })
  })

  it('accepte l’absence de données', () => {
    expect(bestSellerRows(null)).toEqual([])
  })
})

describe('activityRows', () => {
  const entries = [
    { id: 'a1', action: 'order.sent_to_kitchen', description: 'Commande #ORD-1 envoyée en cuisine', user_name: 'Awa Koffi', entity_type: 'order', created_at: '2026-12-02T09:35:09+00:00' },
    { id: 'a2', action: 'menu.item_created', description: '', user_name: null, entity_type: 'menu', created_at: '2026-12-02T09:35:09+00:00' },
  ]

  it('icône, ton et badge selon l’action', () => {
    expect(activityRows(entries)[0]).toEqual({
      id: 'a1', title: 'Commande #ORD-1 envoyée en cuisine', user: 'Awa Koffi',
      badge: 'Cuisine', icon: 'kitchen', tone: 'gold', time: '02/12/2026 à 10:35',
    })
  })

  it('une action inconnue garde son nom, sans utilisateur : Système', () => {
    expect(activityRows(entries)[1]).toMatchObject({
      title: 'menu.item_created', user: 'Système', badge: 'Activité', icon: 'other', tone: 'soft',
    })
  })

  it('limite à dix entrées et accepte l’absence de données', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...entries[0], id: `a${i}` }))

    expect(activityRows(many)).toHaveLength(10)
    expect(activityRows(null)).toEqual([])
  })
})

describe('recentOrderRows', () => {
  const orders = [
    { id: 'o1', order_number: 'ORD-1', table_number: '3', server_name: 'Jean Serveur', total: 4920, status: 'in_progress', created_at: '2026-12-02T09:35:09+00:00' },
    { id: 'o2', order_number: 'ORD-2', table_number: null, server_name: null, total: 7600, status: 'paid', created_at: '2026-12-02T09:34:58+00:00' },
  ]

  it('décrit chaque commande, table ou à emporter', () => {
    const rows = recentOrderRows(orders)

    expect(rows[0]).toEqual({
      id: 'o1', number: '#ORD-1', place: 'Table 3', takeaway: false, server: 'Jean Serveur',
      total: '4 920 F CFA', status: 'En préparation', tone: 'brand', time: '02/12/2026 à 10:35',
    })
    expect(rows[1]).toMatchObject({ place: 'À emporter', takeaway: true, server: '–', status: 'Payé', tone: 'success' })
  })

  it('un statut inconnu garde son nom brut', () => {
    expect(recentOrderRows([{ ...orders[0], status: 'bizarre' }])[0]).toMatchObject({ status: 'bizarre', tone: 'soft' })
  })

  it('limite à cinq lignes et accepte l’absence de données', () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ ...orders[0], id: `o${i}` }))

    expect(recentOrderRows(many)).toHaveLength(5)
    expect(recentOrderRows(null)).toEqual([])
  })
})
