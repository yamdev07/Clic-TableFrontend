import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useStockStore } from '@/stores/stock'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))

vi.mock('@/composables/useNotif', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import api from '@/services/api'
import { toast } from '@/composables/useNotif'

const riz = { id: 'i1', name: 'Riz', unit: 'kg', quantity: 10, min_threshold: 4, status: 'ok' }
const recipe = {
  menu_item_id: 'd1',
  max_portions: 28,
  lines: [{ stock_ingredient_id: 'i1', ingredient_name: 'Riz', unit: 'kg', quantity: 0.35 }],
}
const lines = [{ stock_ingredient_id: 'i1', quantity: 0.5 }]

describe('store du stock : fiches techniques', () => {
  let store

  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    setActivePinia(createPinia())
    store = useStockStore()
    api.get.mockImplementation((url) =>
      Promise.resolve(url === '/stock/recipes' ? { data: { data: [recipe] } } : { data: { data: [riz] } }),
    )
  })

  it('charge les fiches et retrouve celle d’un plat', async () => {
    expect(await store.loadRecipes()).toBe(true)

    expect(api.get).toHaveBeenCalledWith('/stock/recipes')
    expect(store.recipes).toEqual([recipe])
    expect(store.recipesLoaded).toBe(true)
    expect(store.recipeFor('d1')).toEqual(recipe)
    expect(store.recipeFor('inconnu')).toBeNull()
  })

  it('échec du chargement : renvoie false et garde les fiches déjà chargées', async () => {
    await store.loadRecipes()
    api.get.mockRejectedValue(new Error('réseau'))

    expect(await store.loadRecipes()).toBe(false)
    expect(store.recipes).toEqual([recipe])
  })

  it('enregistre une fiche, la signale puis recharge fiches et ingrédients', async () => {
    api.put.mockResolvedValue({ data: {} })

    expect(await store.saveRecipe('d1', lines)).toBe(true)

    expect(api.put).toHaveBeenCalledWith('/stock/recipes/d1', { lines })
    expect(toast.success).toHaveBeenCalledTimes(1)
    expect(api.get).toHaveBeenCalledWith('/stock/recipes')
    expect(api.get).toHaveBeenCalledWith('/stock/ingredients')
    expect(store.savingRecipeIds).toEqual([])
  })

  it('refus du serveur : renvoie false, sans message de succès ni rechargement', async () => {
    api.put.mockRejectedValue({ response: { status: 422 } })

    expect(await store.saveRecipe('d1', lines)).toBe(false)

    expect(toast.success).not.toHaveBeenCalled()
    expect(api.get).not.toHaveBeenCalled()
    expect(store.savingRecipeIds).toEqual([])
  })

  it('ignore une seconde sauvegarde du même plat pendant la première', async () => {
    let release
    api.put.mockReturnValueOnce(new Promise((resolve) => { release = resolve }))

    const first = store.saveRecipe('d1', lines)
    expect(store.savingRecipeIds).toEqual(['d1'])
    expect(await store.saveRecipe('d1', lines)).toBe(false)

    release({ data: {} })
    expect(await first).toBe(true)

    expect(api.put).toHaveBeenCalledTimes(1)
    expect(store.savingRecipeIds).toEqual([])
  })

  it('une fiche vide est envoyée telle quelle (elle supprime la recette)', async () => {
    api.put.mockResolvedValue({ data: {} })

    expect(await store.saveRecipe('d1', [])).toBe(true)
    expect(api.put).toHaveBeenCalledWith('/stock/recipes/d1', { lines: [] })
  })

  it('la remise à zéro vide aussi les fiches', async () => {
    await store.loadRecipes()

    store.reset()

    expect(store.recipes).toEqual([])
    expect(store.recipesLoaded).toBe(false)
  })
})
