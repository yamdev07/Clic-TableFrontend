import { describe, it, expect } from 'vitest'
import {
  buildLines,
  capacity,
  draftFromRecipe,
  filterDishes,
  firstInvalidLine,
  ingredientsCountText,
  isValidQuantity,
  parseQuantity,
  portionsText,
  portionsTone,
  signature,
  unusedIngredients,
} from '@/utils/stockRecipes'

const riz = { id: 'i1', name: 'Riz', quantity: 10 }
const huile = { id: 'i2', name: 'Huile', quantity: 3 }
const thon = { id: 'i3', name: 'Thon', quantity: 0 }

describe('stockRecipes : quantités', () => {
  it('lit les nombres avec une virgule ou un point', () => {
    expect(parseQuantity('0,35')).toBe(0.35)
    expect(parseQuantity('0.35')).toBe(0.35)
    expect(parseQuantity(' 2 ')).toBe(2)
    expect(parseQuantity(5)).toBe(5)
    expect(parseQuantity('')).toBeNull()
    expect(parseQuantity('abc')).toBeNull()
    expect(parseQuantity(null)).toBeNull()
    expect(parseQuantity(undefined)).toBeNull()
  })

  it('accepte seulement une quantité supérieure à 0 et au plus 999999', () => {
    expect(isValidQuantity('0.1')).toBe(true)
    expect(isValidQuantity('999999')).toBe(true)
    expect(isValidQuantity('0')).toBe(false)
    expect(isValidQuantity('-1')).toBe(false)
    expect(isValidQuantity('1000000')).toBe(false)
    expect(isValidQuantity('abc')).toBe(false)
    expect(isValidQuantity('')).toBe(false)
  })
})

describe('stockRecipes : lignes de saisie', () => {
  it('transforme une fiche du serveur en lignes de saisie', () => {
    const recipe = { lines: [{ stock_ingredient_id: 'i1', quantity: 0.35 }, { stock_ingredient_id: 'i2', quantity: 1 }] }

    expect(draftFromRecipe(recipe)).toEqual([
      { ingredientId: 'i1', quantity: '0.35' },
      { ingredientId: 'i2', quantity: '1' },
    ])
    expect(draftFromRecipe(null)).toEqual([])
  })

  it('reconnaît une saisie inchangée, quel que soit l’ordre ou la virgule', () => {
    const a = [{ ingredientId: 'i1', quantity: '0.5' }, { ingredientId: 'i2', quantity: '1' }]
    const b = [{ ingredientId: 'i2', quantity: '1' }, { ingredientId: 'i1', quantity: '0,5' }]

    expect(signature(a)).toBe(signature(b))
    expect(signature([{ ingredientId: 'i1', quantity: '0.6' }])).not.toBe(signature([{ ingredientId: 'i1', quantity: '0.5' }]))
    expect(signature([])).toBe('[]')
  })

  it('repère la première quantité invalide et prépare le corps de la requête', () => {
    const lines = [{ ingredientId: 'i1', quantity: '0,5' }, { ingredientId: 'i2', quantity: '0' }]

    expect(firstInvalidLine(lines)).toEqual(lines[1])
    expect(firstInvalidLine([lines[0]])).toBeNull()
    expect(buildLines([lines[0]])).toEqual([{ stock_ingredient_id: 'i1', quantity: 0.5 }])
  })

  it('propose seulement les ingrédients pas encore dans la recette', () => {
    expect(unusedIngredients([riz, huile, thon], [{ ingredientId: 'i1', quantity: '1' }]).map((i) => i.id)).toEqual(['i2', 'i3'])
    expect(unusedIngredients([riz], [])).toHaveLength(1)
  })
})

describe('stockRecipes : capacité du stock', () => {
  it('compte les plats possibles et nomme l’ingrédient limitant', () => {
    expect(capacity([{ ingredientId: 'i1', quantity: '0.35' }], [riz])).toEqual({ portions: 28, limiting: 'Riz' })

    const both = capacity(
      [{ ingredientId: 'i1', quantity: '0.35' }, { ingredientId: 'i2', quantity: '0.1' }],
      [riz, huile],
    )
    expect(both).toEqual({ portions: 28, limiting: 'Riz' })
  })

  it('tombe à 0 quand un ingrédient est épuisé', () => {
    expect(capacity([{ ingredientId: 'i1', quantity: '1' }, { ingredientId: 'i3', quantity: '1' }], [riz, thon])).toEqual({
      portions: 0,
      limiting: 'Thon',
    })
  })

  it('ne se trompe pas sur les décimales : 0,7 kg à 0,1 kg le plat font 7 plats', () => {
    expect(capacity([{ ingredientId: 'x', quantity: '0.1' }], [{ id: 'x', name: 'Sel', quantity: 0.7 }]).portions).toBe(7)
  })

  it('ignore les ingrédients inconnus et les quantités invalides', () => {
    expect(capacity([{ ingredientId: 'zzz', quantity: '1' }], [riz])).toEqual({ portions: null, limiting: null })
    expect(capacity([{ ingredientId: 'i1', quantity: 'abc' }], [riz])).toEqual({ portions: null, limiting: null })
    expect(capacity([], [riz])).toEqual({ portions: null, limiting: null })
  })
})

describe('stockRecipes : libellés et filtres', () => {
  it('donne le ton et le texte des portions', () => {
    expect(portionsTone(null)).toBe('none')
    expect(portionsTone(0)).toBe('out')
    expect(portionsTone(5)).toBe('low')
    expect(portionsTone(6)).toBe('ok')
    expect(portionsText(null)).toBe('')
    expect(portionsText(0)).toBe('0 portion possible')
    expect(portionsText(1)).toBe('1 portion en stock')
    expect(portionsText(28)).toBe('28 portions en stock')
  })

  it('compte les ingrédients d’une fiche', () => {
    expect(ingredientsCountText(0)).toBe('Non configurée')
    expect(ingredientsCountText(1)).toBe('1 ingrédient')
    expect(ingredientsCountText(4)).toBe('4 ingrédients')
  })

  it('filtre les plats par catégorie et par recherche, sans tenir compte des accents', () => {
    const dishes = [
      { id: 'd1', name: 'Thiéboudienne', description: 'Riz rouge', category_id: 'c1' },
      { id: 'd2', name: 'Alloco', description: 'Banane plantain', category_id: 'c1' },
      { id: 'd3', name: 'Bissap', description: null, category_id: 'c2' },
    ]
    const ids = (filters) => filterDishes(dishes, filters).map((dish) => dish.id)

    expect(ids({})).toEqual(['d1', 'd2', 'd3'])
    expect(ids({ categoryId: 'c2' })).toEqual(['d3'])
    expect(ids({ search: 'THIEBOU' })).toEqual(['d1'])
    expect(ids({ search: 'banane' })).toEqual(['d2'])
    expect(ids({ search: 'riz', categoryId: 'c2' })).toEqual([])
  })
})
