import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useWaiterStore } from '@/stores/waiter'
import { waiterService } from '@/services/waiterService'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}))

import api from '@/services/api'

const deferred = () => {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const makeOrder = (id) => ({ id, order_number: `ORD-${id}`, status: 'open', items: [] })

// GET /orders et GET /menu : ce que l'écran recharge à chaque action
const mockGet = ({ orders = [], menu = [] } = {}) => {
  api.get.mockImplementation((url) => {
    if (url === '/orders') return Promise.resolve({ data: { data: orders, last_page: 1 } })
    if (url === '/menu') return Promise.resolve({ data: menu })
    return Promise.resolve({ data: [] })
  })
}

describe('waiterService', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('fetchOrders lit toutes les pages', async () => {
    api.get
      .mockResolvedValueOnce({ data: { data: [{ id: 'a' }], last_page: 2 } })
      .mockResolvedValueOnce({ data: { data: [{ id: 'b' }], last_page: 2 } })

    const list = await waiterService.fetchOrders()

    expect(api.get).toHaveBeenNthCalledWith(1, '/orders', { params: { page: 1 } })
    expect(api.get).toHaveBeenNthCalledWith(2, '/orders', { params: { page: 2 } })
    expect(list.map((o) => o.id)).toEqual(['a', 'b'])
  })

  it("fetchOrders s'arrête à 10 pages", async () => {
    api.get.mockResolvedValue({ data: { data: [], last_page: 99 } })
    await waiterService.fetchOrders()
    expect(api.get).toHaveBeenCalledTimes(10)
  })

  it('fetchOrders accepte une réponse sans pagination', async () => {
    api.get.mockResolvedValueOnce({ data: [{ id: 'a' }] })
    expect((await waiterService.fetchOrders()).map((o) => o.id)).toEqual(['a'])
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('markServed envoie PATCH /orders/{id}/status avec served', async () => {
    api.patch.mockResolvedValueOnce({})
    await waiterService.markServed('o1')
    expect(api.patch).toHaveBeenCalledWith('/orders/o1/status', { status: 'served' })
  })

  it('cancelOrder envoie POST /orders/{id}/cancel', async () => {
    api.post.mockResolvedValueOnce({})
    await waiterService.cancelOrder('o1')
    expect(api.post).toHaveBeenCalledWith('/orders/o1/cancel')
  })

  it('removeItem envoie DELETE /orders/{id}/items/{item}', async () => {
    api.delete.mockResolvedValueOnce({})
    await waiterService.removeItem('o1', 'i1')
    expect(api.delete).toHaveBeenCalledWith('/orders/o1/items/i1')
  })

  it("createCollectionRequest envoie POST /collection-requests", async () => {
    api.post.mockResolvedValueOnce({})
    const payload = { order_ids: ['o1'], method: 'cash', operator: null }
    await waiterService.createCollectionRequest(payload)
    expect(api.post).toHaveBeenCalledWith('/collection-requests', payload)
  })

  it('fetchPaymentNumbers lit data.data ou le tableau', async () => {
    api.get.mockResolvedValueOnce({ data: { data: [{ id: 'n1' }] } })
    expect(await waiterService.fetchPaymentNumbers()).toEqual([{ id: 'n1' }])
    api.get.mockResolvedValueOnce({ data: [{ id: 'n2' }] })
    expect(await waiterService.fetchPaymentNumbers()).toEqual([{ id: 'n2' }])
    expect(api.get).toHaveBeenCalledWith('/payment-numbers')
  })

  it('fetchTables lit GET /tables', async () => {
    api.get.mockResolvedValueOnce({ data: [{ id: 't1' }] })
    expect(await waiterService.fetchTables()).toEqual([{ id: 't1' }])
    expect(api.get).toHaveBeenCalledWith('/tables')
  })

  it('fetchMenuOutOfStockIds ne garde que les plats en rupture', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          id: 'c1',
          menu_items: [
            { id: 'p1', out_of_stock_at: '2026-11-25T10:00:00Z' },
            { id: 'p2', out_of_stock_at: null },
          ],
        },
        { id: 'c2', menu_items: [{ id: 'p3', out_of_stock_at: '2026-11-25T10:00:00Z' }] },
      ],
    })
    expect(await waiterService.fetchMenuOutOfStockIds()).toEqual(['p1', 'p3'])
    expect(api.get).toHaveBeenCalledWith('/menu')
  })
})

describe('waiter store', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    setActivePinia(createPinia())
  })

  it('loadOrders : loading seulement pendant le premier chargement', async () => {
    const first = deferred()
    api.get.mockReturnValueOnce(first.promise)
    const store = useWaiterStore()

    const pending = store.loadOrders()
    expect(store.loading).toBe(true)
    first.resolve({ data: { data: [makeOrder('a')], last_page: 1 } })
    expect(await pending).toBe(true)
    expect(store.loading).toBe(false)
    expect(store.orders.map((o) => o.id)).toEqual(['a'])

    const second = deferred()
    api.get.mockReturnValueOnce(second.promise)
    const reload = store.loadOrders()
    expect(store.loading).toBe(false)
    second.resolve({ data: { data: [], last_page: 1 } })
    await reload
  })

  it("en cas d'erreur, loadOrders renvoie false et garde la liste", async () => {
    mockGet({ orders: [makeOrder('a')] })
    const store = useWaiterStore()
    await store.loadOrders()

    api.get.mockRejectedValue(new Error('réseau'))
    expect(await store.loadOrders()).toBe(false)
    expect(store.orders).toHaveLength(1)
    expect(store.loading).toBe(false)
  })

  it('un événement pendant la requête relance le chargement une fois', async () => {
    const first = deferred()
    let ordersCalls = 0
    api.get.mockImplementation((url) => {
      if (url !== '/orders') return Promise.resolve({ data: [] })
      ordersCalls++
      return ordersCalls === 1
        ? first.promise
        : Promise.resolve({ data: { data: [makeOrder('nouvelle')], last_page: 1 } })
    })
    const store = useWaiterStore()

    const pending = store.loadOrders()
    store.eventCount++ // un événement temps réel arrive pendant la requête
    first.resolve({ data: { data: [makeOrder('ancienne')], last_page: 1 } })
    await pending

    expect(ordersCalls).toBe(2)
    expect(store.orders.map((o) => o.id)).toEqual(['nouvelle'])
  })

  it('loadMenuStock garde les ids en rupture, menuOutSet en fait un Set', async () => {
    mockGet({ menu: [{ id: 'c1', menu_items: [{ id: 'p1', out_of_stock_at: '2026-11-25T10:00:00Z' }] }] })
    const store = useWaiterStore()

    expect(await store.loadMenuStock()).toBe(true)
    expect(store.menuOutIds).toEqual(['p1'])
    expect(store.menuOutSet.has('p1')).toBe(true)
  })

  it('markServed envoie PATCH puis recharge les commandes et le menu', async () => {
    mockGet({ orders: [makeOrder('o1')] })
    api.patch.mockResolvedValueOnce({})
    const store = useWaiterStore()

    expect(await store.markServed('o1')).toBe(true)
    expect(api.patch).toHaveBeenCalledWith('/orders/o1/status', { status: 'served' })
    expect(api.get).toHaveBeenCalledWith('/orders', { params: { page: 1 } })
    expect(api.get).toHaveBeenCalledWith('/menu')
    expect(store.busyOrderIds).toEqual([])
  })

  it('un refus du backend renvoie false et recharge quand même', async () => {
    mockGet({ orders: [makeOrder('o1')] })
    api.post.mockRejectedValueOnce(new Error('422'))
    const store = useWaiterStore()

    expect(await store.cancelOrder('o1')).toBe(false)
    expect(api.post).toHaveBeenCalledWith('/orders/o1/cancel')
    expect(api.get).toHaveBeenCalledWith('/orders', { params: { page: 1 } })
    expect(store.busyOrderIds).toEqual([])
  })

  it('une commande dont une action est en cours refuse une deuxième action', async () => {
    mockGet()
    const pending = deferred()
    api.post.mockReturnValueOnce(pending.promise)
    const store = useWaiterStore()

    const first = store.cancelOrder('o1')
    expect(store.busyOrderIds).toEqual(['o1'])
    expect(await store.cancelOrder('o1')).toBe(false)
    expect(api.post).toHaveBeenCalledTimes(1)

    pending.resolve({})
    await first
    expect(store.busyOrderIds).toEqual([])
  })

  it('removeItem envoie DELETE puis recharge', async () => {
    mockGet()
    api.delete.mockResolvedValueOnce({})
    const store = useWaiterStore()

    expect(await store.removeItem('o1', 'i1')).toBe(true)
    expect(api.delete).toHaveBeenCalledWith('/orders/o1/items/i1')
  })

  it('handleRealtimeEvent compte l\'événement et recharge tout', async () => {
    mockGet()
    const store = useWaiterStore()

    await store.handleRealtimeEvent()

    expect(store.eventCount).toBe(1)
    expect(api.get).toHaveBeenCalledWith('/orders', { params: { page: 1 } })
    expect(api.get).toHaveBeenCalledWith('/menu')
  })

  it('createCollectionRequest envoie la demande puis recharge', async () => {
    mockGet()
    api.post.mockResolvedValueOnce({})
    const store = useWaiterStore()
    const payload = { order_ids: ['o1'], method: 'cash', operator: null }

    expect(await store.createCollectionRequest(payload)).toBe(true)
    expect(api.post).toHaveBeenCalledWith('/collection-requests', payload)
    expect(store.submittingCollection).toBe(false)
  })

  it('une demande refusée renvoie false, et pas de double envoi pendant l\'enregistrement', async () => {
    mockGet()
    const pending = deferred()
    api.post.mockReturnValueOnce(pending.promise)
    const store = useWaiterStore()

    const first = store.createCollectionRequest({ order_ids: ['o1'] })
    expect(store.submittingCollection).toBe(true)
    expect(await store.createCollectionRequest({ order_ids: ['o1'] })).toBe(false)
    expect(api.post).toHaveBeenCalledTimes(1)

    pending.reject(new Error('422'))
    expect(await first).toBe(false)
    expect(store.submittingCollection).toBe(false)
  })

  it('loadTables et loadPaymentNumbers remplissent le store', async () => {
    api.get.mockImplementation((url) =>
      Promise.resolve({ data: url === '/tables' ? [{ id: 't1' }] : { data: [{ id: 'n1' }] } }),
    )
    const store = useWaiterStore()

    await store.loadTables()
    await store.loadPaymentNumbers()

    expect(store.tables).toEqual([{ id: 't1' }])
    expect(store.paymentNumbers).toEqual([{ id: 'n1' }])
  })
})
