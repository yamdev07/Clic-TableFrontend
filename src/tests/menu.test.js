import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useMenuStore } from '@/stores/menu'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}))

import api from '@/services/api'

const makeItem = (id, extra = {}) => ({
  id,
  name: `Plat ${id}`,
  price: 1000,
  is_available: true,
  out_of_stock_at: null,
  ...extra,
})

const makeMenu = () => [
  {
    id: 'c1',
    name: 'Entrées',
    menu_items: [makeItem('p1', { category_id: 'c1' }), makeItem('p2', { category_id: 'c1' })],
  },
  { id: 'c2', name: 'Desserts', menu_items: [makeItem('p3', { category_id: 'c2' })] },
]

// Une promesse qu'on résout à la main, pour observer l'état pendant une requête
const deferred = () => {
  let resolve
  const promise = new Promise((res) => {
    resolve = res
  })
  return { promise, resolve }
}

const loadedStore = async () => {
  api.get.mockResolvedValue({ data: makeMenu() })
  const store = useMenuStore()
  await store.loadMenu()
  api.get.mockClear()
  return store
}

describe('menu store : chargement', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    setActivePinia(createPinia())
  })

  it('loadMenu lit GET /menu et met à plat les catégories et les plats', async () => {
    api.get.mockResolvedValueOnce({ data: makeMenu() })
    const store = useMenuStore()

    const ok = await store.loadMenu()

    expect(ok).toBe(true)
    expect(api.get).toHaveBeenCalledWith('/menu')
    expect(store.categories).toEqual([
      { id: 'c1', name: 'Entrées' },
      { id: 'c2', name: 'Desserts' },
    ])
    expect(store.items.map((item) => item.id)).toEqual(['p1', 'p2', 'p3'])
    expect(store.loaded).toBe(true)
  })

  it('un plat sans category_id reçoit celui de sa catégorie', async () => {
    api.get.mockResolvedValueOnce({
      data: [{ id: 'c1', name: 'Entrées', menu_items: [makeItem('p1')] }],
    })
    const store = useMenuStore()
    await store.loadMenu()
    expect(store.items[0].category_id).toBe('c1')
  })

  it('loading est vrai seulement pendant le premier chargement', async () => {
    const first = deferred()
    api.get.mockReturnValueOnce(first.promise)
    const store = useMenuStore()

    const pending = store.loadMenu()
    expect(store.loading).toBe(true)
    first.resolve({ data: makeMenu() })
    await pending
    expect(store.loading).toBe(false)

    const second = deferred()
    api.get.mockReturnValueOnce(second.promise)
    const reload = store.loadMenu()
    expect(store.loading).toBe(false)
    second.resolve({ data: makeMenu() })
    await reload
  })

  it("en cas d'erreur, loadMenu renvoie false et garde ce qui est affiché", async () => {
    const store = await loadedStore()
    api.get.mockRejectedValueOnce(new Error('réseau'))

    expect(await store.loadMenu()).toBe(false)
    expect(store.items).toHaveLength(3)
    expect(store.loading).toBe(false)
  })

  it('categoryName renvoie le nom de la catégorie, ou une chaîne vide', async () => {
    const store = await loadedStore()
    expect(store.categoryName('c2')).toBe('Desserts')
    expect(store.categoryName('inconnue')).toBe('')
    expect(store.categoryName(null)).toBe('')
  })
})

describe('menu store : ruptures et remise en vente', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    setActivePinia(createPinia())
  })

  it('declareOutOfStock envoie le motif puis recharge le menu', async () => {
    const store = await loadedStore()
    api.patch.mockResolvedValueOnce({ data: {} })
    const after = makeMenu()
    after[0].menu_items[0] = makeItem('p1', {
      category_id: 'c1',
      is_available: false,
      out_of_stock_at: '2026-11-23T10:20:00.000000Z',
    })
    api.get.mockResolvedValueOnce({ data: after })

    const ok = await store.declareOutOfStock('p1', 'Stock journalier terminé')

    expect(ok).toBe(true)
    expect(api.patch).toHaveBeenCalledWith('/menu/p1/out-of-stock', {
      reason: 'Stock journalier terminé',
    })
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(store.items.find((item) => item.id === 'p1').out_of_stock_at).toBe(
      '2026-11-23T10:20:00.000000Z',
    )
    expect(store.busyItemIds).toEqual([])
  })

  it("un refus du backend renvoie false et recharge quand même, l'état affiché étant peut-être périmé", async () => {
    const store = await loadedStore()
    api.patch.mockRejectedValueOnce(new Error('422'))

    const ok = await store.declareOutOfStock('p1', 'Test')

    expect(ok).toBe(false)
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(store.busyItemIds).toEqual([])
  })

  it('un plat dont une action est en cours refuse une deuxième action', async () => {
    const store = await loadedStore()
    const pending = deferred()
    api.patch.mockReturnValueOnce(pending.promise)

    const first = store.declareOutOfStock('p1', 'Test')
    expect(store.busyItemIds).toEqual(['p1'])

    expect(await store.declareOutOfStock('p1', 'Autre')).toBe(false)
    expect(api.patch).toHaveBeenCalledTimes(1)

    pending.resolve({ data: {} })
    await first
    expect(store.busyItemIds).toEqual([])
  })

  it('restock appelle /in-stock puis recharge le menu', async () => {
    const store = await loadedStore()
    api.patch.mockResolvedValueOnce({ data: {} })

    const ok = await store.restock('p1')

    expect(ok).toBe(true)
    expect(api.patch).toHaveBeenCalledWith('/menu/p1/in-stock')
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('deleteItem supprime le plat puis recharge le menu', async () => {
    const store = await loadedStore()
    api.delete.mockResolvedValueOnce({})
    const after = makeMenu()
    after[0].menu_items = [after[0].menu_items[1]]
    api.get.mockResolvedValueOnce({ data: after })

    const ok = await store.deleteItem('p1')

    expect(ok).toBe(true)
    expect(api.delete).toHaveBeenCalledWith('/menu/p1')
    expect(store.items.map((item) => item.id)).toEqual(['p2', 'p3'])
  })
})

describe('menu store : création', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    setActivePinia(createPinia())
  })

  it('createItem envoie le plat puis recharge le menu', async () => {
    const store = await loadedStore()
    api.post.mockResolvedValueOnce({ data: { id: 'p9' } })

    const ok = await store.createItem({ name: 'Eau', price: 500 })

    expect(ok).toBe(true)
    expect(api.post).toHaveBeenCalledTimes(1)
    expect(api.post.mock.calls[0][0]).toBe('/menu')
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(store.saving).toBe(false)
  })

  it('un plat refusé par le backend renvoie false sans recharger le menu', async () => {
    const store = await loadedStore()
    api.post.mockRejectedValueOnce(new Error('422'))

    expect(await store.createItem({ name: 'Eau', price: 500 })).toBe(false)
    expect(api.get).not.toHaveBeenCalled()
    expect(store.saving).toBe(false)
  })

  it("pas de double envoi pendant l'enregistrement", async () => {
    const store = await loadedStore()
    const pending = deferred()
    api.post.mockReturnValueOnce(pending.promise)

    const first = store.createItem({ name: 'Eau', price: 500 })
    expect(store.saving).toBe(true)

    expect(await store.createItem({ name: 'Eau', price: 500 })).toBe(false)
    expect(api.post).toHaveBeenCalledTimes(1)

    pending.resolve({ data: {} })
    await first
    expect(store.saving).toBe(false)
  })
  const makeSupplements = () => [
  { id: 's1', name: 'Portion Alloco', price_delta: 1000, is_available: true },
  { id: 's2', name: 'Sauce verte', price_delta: 500, is_available: true },
]

const loadedSupplementStore = async () => {
  api.get.mockResolvedValue({ data: { data: makeSupplements() } })
  const store = useMenuStore()
  await store.loadSupplements()
  api.get.mockClear()
  return store
}

describe('menu store : suppléments', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    setActivePinia(createPinia())
  })

  it('loadSupplements lit GET /supplements et garde la liste', async () => {
    api.get.mockResolvedValueOnce({ data: { data: makeSupplements() } })
    const store = useMenuStore()

    expect(await store.loadSupplements()).toBe(true)
    expect(api.get).toHaveBeenCalledWith('/supplements')
    expect(store.supplements.map((s) => s.id)).toEqual(['s1', 's2'])
    expect(store.supplementsLoading).toBe(false)
  })

  it('supplementsLoading est vrai seulement pendant le premier chargement', async () => {
    const first = deferred()
    api.get.mockReturnValueOnce(first.promise)
    const store = useMenuStore()

    const pending = store.loadSupplements()
    expect(store.supplementsLoading).toBe(true)
    first.resolve({ data: { data: makeSupplements() } })
    await pending
    expect(store.supplementsLoading).toBe(false)

    const second = deferred()
    api.get.mockReturnValueOnce(second.promise)
    const reload = store.loadSupplements()
    expect(store.supplementsLoading).toBe(false)
    second.resolve({ data: { data: makeSupplements() } })
    await reload
  })

  it("en cas d'erreur, loadSupplements renvoie false et garde la liste", async () => {
    const store = await loadedSupplementStore()
    api.get.mockRejectedValueOnce(new Error('réseau'))

    expect(await store.loadSupplements()).toBe(false)
    expect(store.supplements).toHaveLength(2)
    expect(store.supplementsLoading).toBe(false)
  })

  it('createSupplement envoie le supplément puis recharge la liste', async () => {
    const store = await loadedSupplementStore()
    api.post.mockResolvedValueOnce({ data: { id: 's3' } })
    api.get.mockResolvedValueOnce({
      data: {
        data: [...makeSupplements(), { id: 's3', name: 'Œuf au plat', price_delta: 500, is_available: true }],
      },
    })

    const ok = await store.createSupplement({ name: 'Œuf au plat', price_delta: 500 })

    expect(ok).toBe(true)
    expect(api.post).toHaveBeenCalledWith('/supplements', { name: 'Œuf au plat', price_delta: 500 })
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(store.supplements).toHaveLength(3)
    expect(store.savingSupplement).toBe(false)
  })

  it('un supplément refusé renvoie false sans recharger la liste', async () => {
    const store = await loadedSupplementStore()
    api.post.mockRejectedValueOnce(new Error('422'))

    expect(await store.createSupplement({ name: 'Œuf', price_delta: 500 })).toBe(false)
    expect(api.get).not.toHaveBeenCalled()
    expect(store.savingSupplement).toBe(false)
  })

  it("pas de double envoi pendant l'enregistrement", async () => {
    const store = await loadedSupplementStore()
    const pending = deferred()
    api.post.mockReturnValueOnce(pending.promise)

    const first = store.createSupplement({ name: 'Œuf', price_delta: 500 })
    expect(store.savingSupplement).toBe(true)

    expect(await store.createSupplement({ name: 'Œuf', price_delta: 500 })).toBe(false)
    expect(api.post).toHaveBeenCalledTimes(1)

    pending.resolve({ data: {} })
    await first
    expect(store.savingSupplement).toBe(false)
  })

  it('deleteSupplement supprime puis recharge la liste', async () => {
    const store = await loadedSupplementStore()
    api.delete.mockResolvedValueOnce({})
    api.get.mockResolvedValueOnce({ data: { data: [makeSupplements()[1]] } })

    const ok = await store.deleteSupplement('s1')

    expect(ok).toBe(true)
    expect(api.delete).toHaveBeenCalledWith('/supplements/s1')
    expect(store.supplements.map((s) => s.id)).toEqual(['s2'])
    expect(store.busySupplementIds).toEqual([])
  })

  it('un refus de suppression renvoie false et recharge quand même la liste', async () => {
    const store = await loadedSupplementStore()
    api.delete.mockRejectedValueOnce(new Error('404'))

    expect(await store.deleteSupplement('s1')).toBe(false)
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(store.busySupplementIds).toEqual([])
  })

  it('un supplément dont une suppression est en cours refuse une deuxième action', async () => {
    const store = await loadedSupplementStore()
    const pending = deferred()
    api.delete.mockReturnValueOnce(pending.promise)

    const first = store.deleteSupplement('s1')
    expect(store.busySupplementIds).toEqual(['s1'])

    expect(await store.deleteSupplement('s1')).toBe(false)
    expect(api.delete).toHaveBeenCalledTimes(1)

    pending.resolve({})
    await first
    expect(store.busySupplementIds).toEqual([])
  })
})
})
