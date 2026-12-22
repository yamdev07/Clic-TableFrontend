import { describe, it, expect } from 'vitest'
import { LOG_CATEGORIES, categoryCards, categoryOptions, logRow } from '@/utils/activityLog'

describe('journal : catégorie Stock', () => {
  it('la catégorie Stock se place entre Menu et Paramètres, comme côté serveur', () => {
    expect(LOG_CATEGORIES.map((category) => category.key)).toEqual([
      'Paiements', 'Commandes', 'Tables', 'Menu', 'Stock', 'Paramètres', 'Connexions', 'Utilisateurs',
    ])
  })

  it('elle apparaît dans le filtre et dans les cartes', () => {
    expect(categoryOptions().find((option) => option.value === 'Stock')).toEqual({ value: 'Stock', label: 'Stock & Recettes' })
    expect(categoryCards({ categories: { Stock: 4 } }).find((card) => card.key === 'Stock')).toMatchObject({
      count: 4,
      icon: '📦',
    })
    expect(categoryCards(null).find((card) => card.key === 'Stock').count).toBe(0)
  })

  it('une ligne du journal de stock a son icône et son badge', () => {
    const row = logRow({
      id: 'l1',
      action: 'stock.restocked',
      category: 'Stock',
      badge: 'Ravitaillement',
      description: 'Ravitaillement : +2 kg de « Riz »',
      is_operational: false,
      user_name: 'Awa',
      created_at: '2026-12-21T10:30:00+01:00',
    })

    expect(row).toMatchObject({ icon: '📦', tone: 'gold', badge: 'Ravitaillement', operational: false })
  })
})
