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
const m1 = { id: 'm1', type: 'restock', ingredient_name: 'Riz', unit: 'kg', delta: 10, quantity_before: 4, quantity_after: 14 }
const m2 = { id: 'm2', type: 'kitchen', ingredient_name: 'Huile', unit: 'L', delta: -1, quantity_before: 4, quantity_after: 3 }
const meta = { current_page: 1, last_page: 1, per_page: 30, total: 1 }

const movementCalls = () => api.get.mock.calls.filter(([url]) => url === '/stock/movements')

describe('store du stock : historique, ravitaillements et ajustements', () => {
  let store

  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    setActivePinia(createPinia())
    store = useStockStore()
    api.get.mockImplementation((url) =>
      Promise.resolve(url === '/stock/movements' ? { data: { data: [m1], meta } } : { data: { data: [riz] } }),
    )
  })

  it('charge la première page de l’historique, sans filtre inutile dans l’adresse', async () => {
    expect(await store.loadMovements()).toBe(true)

    expect(api.get).toHaveBeenCalledWith('/stock/movements', { params: { page: 1 } })
    expect(store.movements).toEqual([m1])
    expect(store.movementsMeta).toEqual(meta)
    expect(store.movementsLoaded).toBe(true)
    expect(store.movementsLoading).toBe(false)
  })

  it('envoie les filtres renseignés et les retient pour la suite', async () => {
    await store.loadMovements({ type: 'restock', search: 'riz', page: 2 })

    expect(api.get).toHaveBeenCalledWith('/stock/movements', { params: { type: 'restock', search: 'riz', page: 2 } })

    await store.loadMovements({ page: 3 })

    expect(movementCalls().at(-1)[1]).toEqual({ params: { type: 'restock', search: 'riz', page: 3 } })
  })

  it('une réponse arrivée trop tard est ignorée', async () => {
    let releaseFirst
    api.get.mockImplementationOnce(() => new Promise((resolve) => { releaseFirst = resolve }))
    api.get.mockResolvedValueOnce({ data: { data: [m2], meta } })

    const first = store.loadMovements({ type: 'restock' })
    const second = store.loadMovements({ type: 'kitchen' })

    expect(await second).toBe(true)
    releaseFirst({ data: { data: [m1], meta } })
    expect(await first).toBe(false)

    expect(store.movements).toEqual([m2])
    expect(store.movementsParams.type).toBe('kitchen')
    expect(store.movementsLoading).toBe(false)
  })

  it('échec du chargement : renvoie false et garde l’historique déjà affiché', async () => {
    await store.loadMovements()
    api.get.mockRejectedValue(new Error('réseau'))

    expect(await store.loadMovements({ page: 2 })).toBe(false)

    expect(store.movements).toEqual([m1])
    expect(store.movementsLoaded).toBe(true)
  })

  it('premier chargement en échec : rien n’est marqué chargé', async () => {
    api.get.mockRejectedValue(new Error('réseau'))

    expect(await store.loadMovements()).toBe(false)

    expect(store.movementsLoaded).toBe(false)
    expect(store.movementsLoading).toBe(false)
  })

  it('enregistre un ravitaillement, le signale et recharge stocks et historique (page 1)', async () => {
    api.post.mockResolvedValue({ data: {} })
    await store.loadMovements({ type: 'restock', page: 3 })
    const payload = { quantity: 4, date: '2026-12-21', supplier: null, note: null }

    expect(await store.restockIngredient('i1', payload)).toBe(true)

    expect(api.post).toHaveBeenCalledWith('/stock/ingredients/i1/restock', payload)
    expect(toast.success).toHaveBeenCalledTimes(1)
    expect(api.get).toHaveBeenCalledWith('/stock/ingredients')
    expect(movementCalls().at(-1)[1]).toEqual({ params: { type: 'restock', page: 1 } })
    expect(store.savingMovement).toBe(false)
  })

  it('enregistre un ajustement', async () => {
    api.post.mockResolvedValue({ data: {} })
    const payload = { direction: 'remove', quantity: 1.5, reason: 'Casse', date: '2026-12-21', note: null }

    expect(await store.adjustIngredient('i1', payload)).toBe(true)

    expect(api.post).toHaveBeenCalledWith('/stock/ingredients/i1/adjust', payload)
    expect(toast.success).toHaveBeenCalledTimes(1)
  })

  it('refus du serveur : renvoie false, sans message de succès ni rechargement', async () => {
    api.post.mockRejectedValue({ response: { status: 422 } })

    expect(await store.restockIngredient('i1', { quantity: 1 })).toBe(false)

    expect(toast.success).not.toHaveBeenCalled()
    expect(api.get).not.toHaveBeenCalled()
    expect(store.savingMovement).toBe(false)
  })

  it('ignore un second enregistrement pendant le premier', async () => {
    let release
    api.post.mockReturnValueOnce(new Promise((resolve) => { release = resolve }))

    const first = store.restockIngredient('i1', { quantity: 1 })
    expect(store.savingMovement).toBe(true)
    expect(await store.adjustIngredient('i1', { direction: 'add', quantity: 1, reason: 'Casse' })).toBe(false)

    release({ data: {} })
    expect(await first).toBe(true)

    expect(api.post).toHaveBeenCalledTimes(1)
  })

  it('la remise à zéro vide aussi l’historique', async () => {
    await store.loadMovements()

    store.reset()

    expect(store.movements).toEqual([])
    expect(store.movementsLoaded).toBe(false)
    expect(store.movementsParams).toEqual({ type: '', search: '', page: 1 })
  })
})
