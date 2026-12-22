import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useStockStore } from '@/stores/stock'
import { useAuthStore } from '@/stores/auth'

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
const fields = { name: 'Riz', category: null, unit: 'kg', quantity: 10, min_threshold: 4, preferred_supplier: null }

describe('store du stock', () => {
  let store

  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    setActivePinia(createPinia())
    store = useStockStore()
    api.get.mockResolvedValue({ data: { data: [riz] } })
  })

  it('charge la liste des ingrédients', async () => {
    await store.loadIngredients()

    expect(api.get).toHaveBeenCalledWith('/stock/ingredients')
    expect(store.ingredients).toEqual([riz])
    expect(store.loaded).toBe(true)
    expect(store.loading).toBe(false)
  })

  it('accepte une réponse sans liste', async () => {
    api.get.mockResolvedValue({ data: {} })

    await store.loadIngredients()

    expect(store.ingredients).toEqual([])
    expect(store.loaded).toBe(true)
  })

  it('échec du premier chargement : rien n’est marqué chargé', async () => {
    api.get.mockRejectedValue(new Error('réseau'))

    await store.loadIngredients()

    expect(store.loaded).toBe(false)
    expect(store.loading).toBe(false)
    expect(store.ingredients).toEqual([])
  })

  it('échec d’un rechargement : la liste précédente est conservée', async () => {
    await store.loadIngredients()
    api.get.mockRejectedValue(new Error('réseau'))

    await store.loadIngredients()

    expect(store.ingredients).toEqual([riz])
    expect(store.loaded).toBe(true)
  })

  it('crée un ingrédient, le signale et recharge la liste', async () => {
    api.post.mockResolvedValue({ data: { name: 'Riz' } })

    expect(await store.createIngredient(fields)).toBe(true)

    expect(api.post).toHaveBeenCalledWith('/stock/ingredients', fields)
    expect(toast.success).toHaveBeenCalledTimes(1)
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(store.saving).toBe(false)
  })

  it('refus du serveur : renvoie false, sans message de succès ni rechargement', async () => {
    api.post.mockRejectedValue({ response: { status: 422 } })

    expect(await store.createIngredient(fields)).toBe(false)

    expect(toast.success).not.toHaveBeenCalled()
    expect(api.get).not.toHaveBeenCalled()
    expect(store.saving).toBe(false)
  })

  it('ignore une seconde création pendant que la première est en cours', async () => {
    let release
    api.post.mockReturnValueOnce(new Promise((resolve) => { release = resolve }))

    const first = store.createIngredient(fields)
    expect(await store.createIngredient(fields)).toBe(false)

    release({ data: { name: 'Riz' } })
    expect(await first).toBe(true)
    expect(api.post).toHaveBeenCalledTimes(1)
  })

  it('modifie un ingrédient en le marquant occupé pendant l’appel', async () => {
    let release
    api.put.mockReturnValueOnce(new Promise((resolve) => { release = resolve }))

    const pending = store.updateIngredient('i1', { name: 'Riz', category: null, min_threshold: 6, preferred_supplier: null })
    expect(store.busyIds).toEqual(['i1'])
    expect(await store.updateIngredient('i1', {})).toBe(false)

    release({ data: {} })
    expect(await pending).toBe(true)

    expect(api.put).toHaveBeenCalledWith('/stock/ingredients/i1', {
      name: 'Riz',
      category: null,
      min_threshold: 6,
      preferred_supplier: null,
    })
    expect(store.busyIds).toEqual([])
    expect(toast.success).toHaveBeenCalledTimes(1)
  })

  it('supprime un ingrédient, ou renvoie false si le serveur refuse', async () => {
    api.delete.mockResolvedValueOnce({ data: null })

    expect(await store.deleteIngredient('i1')).toBe(true)
    expect(api.delete).toHaveBeenCalledWith('/stock/ingredients/i1')
    expect(toast.success).toHaveBeenCalledTimes(1)

    api.delete.mockRejectedValueOnce({ response: { status: 403 } })

    expect(await store.deleteIngredient('i1')).toBe(false)
    expect(toast.success).toHaveBeenCalledTimes(1)
    expect(store.busyIds).toEqual([])
  })

  it('la déconnexion vide le stock du restaurant précédent', async () => {
    await store.loadIngredients()
    expect(store.ingredients).toHaveLength(1)

    useAuthStore().logout({ remote: false })

    expect(store.ingredients).toEqual([])
    expect(store.loaded).toBe(false)
  })
})
