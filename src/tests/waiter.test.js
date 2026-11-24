import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useWaiterStore } from '@/stores/waiter'
import { waiterService, canWaiterCancelOrder, canRemoveOutOfStockItem } from '@/services/waiterService'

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

const makeOrder = (id, overrides = {}) => ({
  id,
  order_number: `ORD-${id}`,
  status: 'open',
  table: { id: 't1', number: '1' },
  items: [
    { id: 'item-1', name: 'Yassa Poulet', status: 'pending', out_of_stock: false },
  ],
  ...overrides,
})

describe('Règles métier serveur', () => {
  it('autorise l’annulation quand aucun plat n’a démarré', () => {
    const order = makeOrder('1', {
      status: 'open',
      items: [{ id: 'i1', status: 'pending', out_of_stock: false }],
    })
    expect(canWaiterCancelOrder(order)).toBe(true)
  })

  it('interdit l’annulation dès qu’un plat est en préparation ou prêt', () => {
    const order = makeOrder('2', {
      status: 'in_progress',
      items: [
        { id: 'i1', status: 'preparing', out_of_stock: false },
        { id: 'i2', status: 'pending', out_of_stock: false },
      ],
    })
    expect(canWaiterCancelOrder(order)).toBe(false)
  })

  it('autorise le retrait d’un plat en rupture uniquement avant lancement de la préparation', () => {
    const beforeStart = makeOrder('3', { status: 'open' })
    const itemOut = { id: 'i1', status: 'pending', out_of_stock: true }
    expect(canRemoveOutOfStockItem(beforeStart, itemOut)).toBe(true)

    const afterStart = makeOrder('4', { status: 'in_progress' })
    expect(canRemoveOutOfStockItem(afterStart, itemOut)).toBe(false)

    const availableItem = { id: 'i2', status: 'pending', out_of_stock: false }
    expect(canRemoveOutOfStockItem(beforeStart, availableItem)).toBe(false)
  })
})

describe('waiterService & useWaiterStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('loadOrders charge les commandes via GET /orders', async () => {
    api.get.mockResolvedValueOnce({ data: { data: [makeOrder('10')] } })
    const store = useWaiterStore()

    const ok = await store.loadOrders()

    expect(ok).toBe(true)
    expect(api.get).toHaveBeenCalledWith('/orders')
    expect(store.orders).toHaveLength(1)
    expect(store.orders[0].id).toBe('10')
  })

  it('markOrderServed appelle PATCH /orders/{id}/status avec served', async () => {
    api.patch.mockResolvedValueOnce({ data: {} })
    api.get.mockResolvedValueOnce({ data: [makeOrder('10', { status: 'served' })] })
    const store = useWaiterStore()

    const ok = await store.markOrderServed('10')

    expect(ok).toBe(true)
    expect(api.patch).toHaveBeenCalledWith('/orders/10/status', { status: 'served' })
    expect(store.orders[0].status).toBe('served')
  })

  it('cancelOrder refuse l’appel API si la commande n’est pas annulable côté serveur', async () => {
    const store = useWaiterStore()
    store.orders = [
      makeOrder('20', {
        status: 'in_progress',
        items: [{ id: 'i1', status: 'cooking', out_of_stock: false }],
      }),
    ]

    const ok = await store.cancelOrder('20')

    expect(ok).toBe(false)
    expect(api.patch).not.toHaveBeenCalled()
  })
  it('waiterService.fetchOrders appelle GET /orders et retourne les commandes', async () => {
    api.get.mockResolvedValueOnce({ data: [makeOrder('99')] })
    const list = await waiterService.fetchOrders()
    expect(api.get).toHaveBeenCalledWith('/orders')
    expect(list).toHaveLength(1)
    expect(list[0].id).toBe('99')
  })
  it('removeOutOfStockItem supprime un article en rupture via DELETE /orders/{id}/items/{itemId}', async () => {
    api.delete.mockResolvedValueOnce({ data: { success: true } })
    api.get.mockResolvedValueOnce({
      data: [
        makeOrder('30', {
          status: 'open',
          items: [{ id: 'item-out', kitchen_status: 'pending', out_of_stock_at: '2026-11-24T10:00:00Z' }],
        }),
      ],
    })
    const store = useWaiterStore()
    store.orders = [
      makeOrder('30', {
        status: 'open',
        items: [{ id: 'item-out', kitchen_status: 'pending', out_of_stock_at: '2026-11-24T10:00:00Z' }],
      }),
    ]

    const ok = await store.removeOutOfStockItem('30', 'item-out')

    expect(ok).toBe(true)
    expect(api.delete).toHaveBeenCalledWith('/orders/30/items/item-out')
  })

  it('subscribeWaiterRealtimeEvents écoute les événements commandes et cuisine si Echo est présent', () => {
    const listenMock = vi.fn().mockReturnThis()
    const privateMock = vi.fn(() => ({ listen: listenMock }))
    window.Echo = { private: privateMock }

    const onEvent = vi.fn()
    const unsubscribe = waiterService.subscribeWaiterRealtimeEvents('rest-1', onEvent)

    expect(privateMock).toHaveBeenCalledWith('restaurant.rest-1')
    expect(listenMock).toHaveBeenCalled()
    expect(typeof unsubscribe).toBe('function')

    unsubscribe()
    delete window.Echo
  })
})
