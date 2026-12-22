import { describe, it, expect } from 'vitest'
import {
  buildLogParams,
  categoryCards,
  categoryOptions,
  formatLogTime,
  hasActiveFilters,
  logRow,
  scopeTabs,
  totalLabel,
} from '@/utils/activityLog'

const counts = {
  total: 23, operational: 19, audit: 4,
  categories: { Paiements: 5, Commandes: 13, Tables: 1, Menu: 2, 'Paramètres': 1, Connexions: 1, Utilisateurs: 0 },
}

describe('formatLogTime', () => {
  it('affiche la date et l’heure du restaurant, secondes comprises', () => {
    expect(formatLogTime('2026-12-02T09:35:09+00:00')).toBe('02/12/2026 à 10:35:09')
  })

  it('passe au jour suivant après minuit à Porto-Novo', () => {
    expect(formatLogTime('2026-11-30T23:30:00Z')).toBe('01/12/2026 à 00:30:00')
  })

  it('valeur absente ou invalide', () => {
    expect(formatLogTime(null)).toBe('')
    expect(formatLogTime('n’importe quoi')).toBe('')
  })
})

describe('scopeTabs', () => {
  it('reprend les trois onglets de la maquette avec leurs compteurs', () => {
    expect(scopeTabs(counts)).toEqual([
      { key: 'all', label: 'Tout l’historique', count: 23 },
      { key: 'operational', label: 'Opérations salle & caisse', count: 19 },
      { key: 'audit', label: 'Admin, Config & Audit', count: 4 },
    ])
  })

  it('n’invente aucun compteur avant le chargement', () => {
    expect(scopeTabs(null).map((tab) => tab.count)).toEqual([null, null, null])
  })
})

describe('categoryCards', () => {
   it('huit cartes, dans l’ordre du backend, avec les compteurs', () => {
    expect(categoryCards(counts).map((card) => [card.key, card.count])).toEqual([
      ['Paiements', 5], ['Commandes', 13], ['Tables', 1], ['Menu', 2], ['Stock', 0],
      ['Paramètres', 1], ['Connexions', 1], ['Utilisateurs', 0],
    ])
  })

  it('zéro tant que les compteurs ne sont pas chargés', () => {
    expect(categoryCards(null).every((card) => card.count === 0)).toBe(true)
  })
})

describe('categoryOptions', () => {
  it('liste les catégories avec les libellés de la maquette', () => {
    expect(categoryOptions().map((option) => option.label)).toEqual([
      'Toutes les catégories', 'Paiements & Encaissements', 'Commandes', 'Tables',
           'Menu & Suppléments', 'Stock & Recettes', 'Paramètres & Fiscalité', 'Connexions', 'Utilisateurs',
    ])
    expect(categoryOptions()[0].value).toBe('')
       expect(categoryOptions()[6].value).toBe('Paramètres')
  })
})

describe('buildLogParams', () => {
  const empty = { category: '', scope: 'all', search: '', date_from: '', date_to: '' }

  it('sans filtre : seulement la page', () => {
    expect(buildLogParams(empty)).toEqual({ page: 1 })
  })

  it('envoie uniquement les filtres renseignés, la recherche sans espaces autour', () => {
    expect(
      buildLogParams({ category: 'Menu', scope: 'audit', search: '  moov ', date_from: '2026-12-01', date_to: '2026-12-02' }, 3),
    ).toEqual({ page: 3, category: 'Menu', scope: 'audit', search: 'moov', date_from: '2026-12-01', date_to: '2026-12-02' })
  })

  it('une recherche faite d’espaces n’est pas envoyée', () => {
    expect(buildLogParams({ ...empty, search: '   ' })).toEqual({ page: 1 })
  })
})

describe('hasActiveFilters', () => {
  it('détecte chaque filtre', () => {
    expect(hasActiveFilters({ category: '', scope: 'all', search: '', date_from: '', date_to: '' })).toBe(false)
    expect(hasActiveFilters({ category: 'Menu', scope: 'all', search: '', date_from: '', date_to: '' })).toBe(true)
    expect(hasActiveFilters({ category: '', scope: 'audit', search: '', date_from: '', date_to: '' })).toBe(true)
    expect(hasActiveFilters({ category: '', scope: 'all', search: 'x', date_from: '', date_to: '' })).toBe(true)
    expect(hasActiveFilters({ category: '', scope: 'all', search: '  ', date_from: '', date_to: '' })).toBe(false)
    expect(hasActiveFilters({ category: '', scope: 'all', search: '', date_from: '2026-12-01', date_to: '' })).toBe(true)
  })
})

describe('totalLabel', () => {
  it('accorde le mot événement', () => {
    expect(totalLabel({ total: 23 })).toBe('23 événements')
    expect(totalLabel({ total: 1 })).toBe('1 événement')
    expect(totalLabel({ total: 0 })).toBe('0 événement')
    expect(totalLabel(null)).toBe('')
  })
})

describe('logRow', () => {
  const log = {
    id: 'l1', action: 'payment.processed', description: 'Commande #ORD-1 payée (Moov Money · 7 600 F CFA)',
    user_name: 'Awa Koffi', ip_address: '127.0.0.1', created_at: '2026-12-02T09:35:09+00:00',
    category: 'Paiements', badge: 'Paiement', is_operational: true,
  }

  it('prépare l’affichage d’une ligne opérationnelle', () => {
    expect(logRow(log)).toEqual({
      id: 'l1', title: 'Commande #ORD-1 payée (Moov Money · 7 600 F CFA)', action: 'payment.processed',
      category: 'Paiements', badge: 'Paiement', icon: '💰', tone: 'success',
      operational: true, scopeLabel: 'Opérationnel (Flux + Audit)',
      user: 'Awa Koffi', ip: '127.0.0.1', time: '02/12/2026 à 10:35:09',
    })
  })

  it('une ligne d’audit', () => {
    expect(logRow({ ...log, action: 'menu.item_updated', category: 'Menu', is_operational: false }).scopeLabel).toBe(
      'Audit / Config uniquement',
    )
  })

  it('valeurs manquantes : action pour titre, « Système » sans utilisateur, icône neutre', () => {
    const row = logRow({ id: 'l2', action: 'foo.bar', description: null, user_name: null, ip_address: null, created_at: null, category: 'Inconnue' })

    expect(row).toMatchObject({ title: 'foo.bar', user: 'Système', ip: '', time: '', icon: '📝', tone: 'muted', operational: false })
  })
})
