import { describe, it, expect } from 'vitest'
import {
  categoriesOf,
  fillPercent,
  filterIngredients,
  formatQty,
  hasActiveFilters,
  linkedRecipesLabel,
  preparationsLabel,
  statusCounts,
  statusLabel,
} from '@/utils/stockDisplay'

const make = (overrides) => ({
  id: overrides.name,
  name: '',
  category: null,
  preferred_supplier: null,
  status: 'ok',
  ...overrides,
})

describe('stockDisplay : formats', () => {
  it('formate les quantités à la française, sans zéros inutiles', () => {
    expect(formatQty(0)).toBe('0')
    expect(formatQty(10)).toBe('10')
    expect(formatQty(3.5)).toBe('3,5')
    expect(formatQty(1.35)).toBe('1,35')
    expect(formatQty(12.3456)).toBe('12,346')
    expect(formatQty('abc')).toBe('0')
    expect(formatQty(undefined)).toBe('0')
  })

  it('donne le libellé de chaque statut', () => {
    expect(statusLabel('ok')).toBe('Suffisant')
    expect(statusLabel('low')).toBe('Stock bas')
    expect(statusLabel('out')).toBe('Rupture')
  })

  it('remplit la barre : vide en rupture, au moins 8 % sinon, plafonnée à 100 %', () => {
    expect(fillPercent({ quantity: 0, min_threshold: 3 })).toBe(0)
    expect(fillPercent({ quantity: 4, min_threshold: 4 })).toBe(40)
    expect(fillPercent({ quantity: 1, min_threshold: 2 })).toBe(20)
    expect(fillPercent({ quantity: 12, min_threshold: 4 })).toBe(100)
    expect(fillPercent({ quantity: 0.05, min_threshold: 0 })).toBe(8)
  })

  it('décrit les préparations restantes', () => {
    expect(preparationsLabel({ preparations_min: null, preparations_max: null })).toBe('Non lié aux recettes')
    expect(preparationsLabel({ preparations_min: 20, preparations_max: 20 })).toBe('~20 prép.')
    expect(preparationsLabel({ preparations_min: 4, preparations_max: 11 })).toBe('4 à 11 prép.')
  })

  it('décrit les plats liés', () => {
    expect(linkedRecipesLabel({ recipes_count: 0 })).toBe('')
    expect(linkedRecipesLabel({ recipes_count: 1 })).toBe('1 plat lié')
    expect(linkedRecipesLabel({ recipes_count: 3 })).toBe('3 plats liés')
  })
})

describe('stockDisplay : compteurs, catégories et filtres', () => {
  const list = [
    make({ name: 'Sel', status: 'ok', category: 'Condiments & Épices', preferred_supplier: 'Marché Adjamé' }),
    make({ name: 'Ail', status: 'ok' }),
    make({ name: 'Thon', status: 'out', category: 'Viandes & Poissons' }),
    make({ name: 'Huile', status: 'low', category: 'Huiles & Sauces', preferred_supplier: 'Sodigros' }),
  ]

  it('compte les ingrédients par statut', () => {
    expect(statusCounts(list)).toEqual({ all: 4, low: 1, out: 1, ok: 2, to_buy: 2 })
    expect(statusCounts([])).toEqual({ all: 0, low: 0, out: 0, ok: 0, to_buy: 0 })
  })

  it('range les ruptures d’abord, puis le stock bas, puis l’alphabet', () => {
    expect(filterIngredients(list).map((item) => item.name)).toEqual(['Thon', 'Huile', 'Ail', 'Sel'])
  })

  it('ne modifie pas la liste d’origine', () => {
    const copy = [...list]
    filterIngredients(list, { status: 'low' })
    expect(list).toEqual(copy)
  })

  it('filtre par statut', () => {
    const names = (status) => filterIngredients(list, { status }).map((item) => item.name)

    expect(names('to_buy')).toEqual(['Thon', 'Huile'])
    expect(names('low')).toEqual(['Huile'])
    expect(names('out')).toEqual(['Thon'])
    expect(names('ok')).toEqual(['Ail', 'Sel'])
    expect(names('all')).toHaveLength(4)
  })

  it('filtre par catégorie, « Autre » regroupant les ingrédients sans catégorie', () => {
    expect(filterIngredients(list, { category: 'Autre' }).map((item) => item.name)).toEqual(['Ail'])
    expect(filterIngredients(list, { category: 'Huiles & Sauces' }).map((item) => item.name)).toEqual(['Huile'])
  })

  it('cherche sans tenir compte des accents ni de la casse, dans le nom, le fournisseur et la catégorie', () => {
    const names = (search) => filterIngredients(list, { search }).map((item) => item.name)

    expect(names('HUILE')).toEqual(['Huile'])
    expect(names('sodi')).toEqual(['Huile'])
    expect(names('epices')).toEqual(['Sel'])
    expect(names('poissons')).toEqual(['Thon'])
    expect(names('introuvable')).toEqual([])
  })

  it('liste les catégories présentes et reconnaît les filtres actifs', () => {
    expect(categoriesOf(list)).toEqual(['Autre', 'Condiments & Épices', 'Huiles & Sauces', 'Viandes & Poissons'])
    expect(hasActiveFilters({ status: 'all', category: '', search: '  ' })).toBe(false)
    expect(hasActiveFilters({ status: 'low' })).toBe(true)
    expect(hasActiveFilters({ category: 'Autre' })).toBe(true)
    expect(hasActiveFilters({ search: 'riz' })).toBe(true)
  })
})
