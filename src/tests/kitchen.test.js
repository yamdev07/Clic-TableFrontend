import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useKitchenStore } from '@/stores/kitchen'
import { kitchenService } from '@/services/kitchenService'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}))

import api from '@/services/api'

const makeOrder = (id, stage, extra = {}) => ({
  id,
  order_number: `ORD-${id}`,
  status: 'in_progress',
  type: 'dine_in',
  table: { number: '8' },
  kitchen_stage: stage,
  estimated_prep_time: 12,
  items: [],
  ...extra,
})

describe('kitchenService', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('fetchOrders lit GET /kitchen/pending et renvoie la liste', async () => {
    api.get.mockResolvedValueOnce({ data: [makeOrder('a', 'pending')] })
    const orders = await kitchenService.fetchOrders()
    expect(api.get).toHaveBeenCalledWith('/kitchen/pending')
    expect(orders).toHaveLength(1)
  })

  it('startOrder appelle PATCH /kitchen/orders/{id}/cooking', async () => {
    api.patch.mockResolvedValueOnce({ data: {} })
    await kitchenService.startOrder('o1')
    expect(api.patch).toHaveBeenCalledWith('/kitchen/orders/o1/cooking')
  })

  it('markOrderReady appelle PATCH /kitchen/orders/{id}/ready', async () => {
    api.patch.mockResolvedValueOnce({ data: {} })
    await kitchenService.markOrderReady('o1')
    expect(api.patch).toHaveBeenCalledWith('/kitchen/orders/o1/ready')
  })

  it('callWaiter appelle POST /kitchen/orders/{id}/call-waiter', async () => {
    api.post.mockResolvedValueOnce({ data: {} })
    await kitchenService.callWaiter('o1')
    expect(api.post).toHaveBeenCalledWith('/kitchen/orders/o1/call-waiter')
  })

  it('reportOutOfStock appelle PATCH /kitchen/items/{id}/rupture', async () => {
    api.patch.mockResolvedValueOnce({ data: {} })
    await kitchenService.reportOutOfStock('i1')
    expect(api.patch).toHaveBeenCalledWith('/kitchen/items/i1/rupture')
  })
})

describe('Kitchen store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('démarre vide et non chargé', () => {
    const store = useKitchenStore()
    expect(store.orders).toEqual([])
    expect(store.loaded).toBe(false)
    expect(store.counts).toEqual({ pending: 0, preparing: 0, ready: 0, all: 0 })
  })

  it('loadOrders range les commandes selon kitchen_stage', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        makeOrder('a', 'pending'),
        makeOrder('b', 'preparing'),
        makeOrder('c', 'ready'),
        makeOrder('d', 'pending'),
      ],
    })
    const store = useKitchenStore()

    const ok = await store.loadOrders()

    expect(ok).toBe(true)
    expect(store.pendingOrders.map((o) => o.id)).toEqual(['a', 'd'])
    expect(store.preparingOrders.map((o) => o.id)).toEqual(['b'])
    expect(store.readyOrders.map((o) => o.id)).toEqual(['c'])
    expect(store.counts).toEqual({ pending: 2, preparing: 1, ready: 1, all: 4 })
    expect(store.loaded).toBe(true)
  })

  it('loadOrders ignore les commandes dont kitchen_stage est null', async () => {
    api.get.mockResolvedValueOnce({
      data: [makeOrder('a', 'pending'), makeOrder('x', null, { status: 'served' })],
    })
    const store = useKitchenStore()

    await store.loadOrders()

    expect(store.orders.map((o) => o.id)).toEqual(['a'])
    expect(store.counts.all).toBe(1)
  })

  it('loading est vrai seulement pendant le premier chargement', async () => {
    api.get.mockResolvedValueOnce({ data: [] })
    api.get.mockResolvedValueOnce({ data: [] })
    const store = useKitchenStore()

    const first = store.loadOrders()
    expect(store.loading).toBe(true)
    await first
    expect(store.loading).toBe(false)

    const second = store.loadOrders()
    expect(store.loading).toBe(false)
    await second
  })

  it('si le chargement échoue, renvoie false et garde les commandes déjà affichées', async () => {
    const store = useKitchenStore()
    api.get.mockResolvedValueOnce({ data: [makeOrder('a', 'pending')] })
    await store.loadOrders()

    api.get.mockRejectedValueOnce(new Error('réseau'))
    const ok = await store.loadOrders()

    expect(ok).toBe(false)
    expect(store.orders.map((o) => o.id)).toEqual(['a'])
    expect(store.loading).toBe(false)
  })

  it('applyOrderUpdate ajoute une nouvelle commande à la fin', () => {
    const store = useKitchenStore()
    store.applyOrderUpdate(makeOrder('a', 'pending'))
    store.applyOrderUpdate(makeOrder('b', 'pending'))
    expect(store.orders.map((o) => o.id)).toEqual(['a', 'b'])
  })

  it('applyOrderUpdate remplace une commande existante sans doublon et la change de colonne', () => {
    const store = useKitchenStore()
    store.applyOrderUpdate(makeOrder('a', 'pending'))
    store.applyOrderUpdate(makeOrder('a', 'preparing'))
    store.applyOrderUpdate(makeOrder('a', 'preparing')) // même événement reçu deux fois

    expect(store.orders).toHaveLength(1)
    expect(store.pendingOrders).toHaveLength(0)
    expect(store.preparingOrders).toHaveLength(1)
  })

  it('applyOrderUpdate retire la commande quand kitchen_stage vaut null', () => {
    const store = useKitchenStore()
    store.applyOrderUpdate(makeOrder('a', 'ready'))
    store.applyOrderUpdate(makeOrder('a', null, { status: 'served' }))
    expect(store.orders).toEqual([])
  })

  it('applyOrderUpdate ignore une commande inconnue dont kitchen_stage vaut null', () => {
    const store = useKitchenStore()
    store.applyOrderUpdate(makeOrder('z', null, { status: 'served' }))
    expect(store.orders).toEqual([])
  })

  it('removeOrder retire une commande par son id', () => {
    const store = useKitchenStore()
    store.applyOrderUpdate(makeOrder('a', 'pending'))
    store.applyOrderUpdate(makeOrder('b', 'ready'))
    store.removeOrder('a')
    expect(store.orders.map((o) => o.id)).toEqual(['b'])
  })
  describe('Kitchen store : actions', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('startOrder appelle le backend puis recharge la liste', async () => {
    api.patch.mockResolvedValueOnce({ data: {} })
    api.get.mockResolvedValueOnce({ data: [makeOrder('o1', 'preparing')] })
    const store = useKitchenStore()

    const ok = await store.startOrder('o1')

    expect(ok).toBe(true)
    expect(api.patch).toHaveBeenCalledWith('/kitchen/orders/o1/cooking')
    expect(api.get).toHaveBeenCalledWith('/kitchen/pending')
    expect(store.preparingOrders.map((o) => o.id)).toEqual(['o1'])
    expect(store.busyOrderIds).toEqual([])
  })

  it('markOrderReady appelle PATCH ready puis recharge', async () => {
    api.patch.mockResolvedValueOnce({ data: {} })
    api.get.mockResolvedValueOnce({ data: [makeOrder('o1', 'ready', { status: 'ready' })] })
    const store = useKitchenStore()

    expect(await store.markOrderReady('o1')).toBe(true)
    expect(api.patch).toHaveBeenCalledWith('/kitchen/orders/o1/ready')
    expect(store.readyOrders).toHaveLength(1)
  })

  it('reportOutOfStock appelle la route du plat puis recharge', async () => {
    api.patch.mockResolvedValueOnce({ data: {} })
    api.get.mockResolvedValueOnce({ data: [] })
    const store = useKitchenStore()

    expect(await store.reportOutOfStock('o1', 'i1')).toBe(true)
    expect(api.patch).toHaveBeenCalledWith('/kitchen/items/i1/rupture')
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('si le backend refuse, renvoie false et recharge quand même la liste', async () => {
    api.patch.mockRejectedValueOnce({ response: { status: 422 } })
    api.get.mockResolvedValueOnce({ data: [makeOrder('o1', 'ready', { status: 'ready' })] })
    const store = useKitchenStore()
    store.applyOrderUpdate(makeOrder('o1', 'preparing'))

    const ok = await store.markOrderReady('o1')

    expect(ok).toBe(false)
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(store.readyOrders).toHaveLength(1)
    expect(store.busyOrderIds).toEqual([])
  })

  it("callWaiter ne recharge pas la liste quand l'appel réussit", async () => {
    api.post.mockResolvedValueOnce({ data: {} })
    const store = useKitchenStore()

    expect(await store.callWaiter('o1')).toBe(true)
    expect(api.post).toHaveBeenCalledWith('/kitchen/orders/o1/call-waiter')
    expect(api.get).not.toHaveBeenCalled()
  })

  it("callWaiter recharge la liste quand l'appel est refusé", async () => {
    api.post.mockRejectedValueOnce({ response: { status: 422 } })
    api.get.mockResolvedValueOnce({ data: [] })
    const store = useKitchenStore()

    expect(await store.callWaiter('o1')).toBe(false)
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it("bloque un deuxième clic pendant qu'une action est en cours sur la même commande", async () => {
    let finish
    api.patch.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    api.get.mockResolvedValueOnce({ data: [] })
    const store = useKitchenStore()

    const first = store.startOrder('o1')
    expect(store.busyOrderIds).toEqual(['o1'])

    expect(await store.startOrder('o1')).toBe(false)
    expect(api.patch).toHaveBeenCalledTimes(1)

    finish({ data: {} })
    expect(await first).toBe(true)
    expect(store.busyOrderIds).toEqual([])
  })
})
describe('Kitchen store : temps réel', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('kitchen.order.updated : place la commande dans sa colonne, sans doublon', () => {
    const store = useKitchenStore()

    store.handleOrderUpdated(makeOrder('a', 'pending'))
    store.handleOrderUpdated(makeOrder('a', 'preparing'))
    store.handleOrderUpdated(makeOrder('a', 'preparing')) // même événement reçu deux fois

    expect(store.orders).toHaveLength(1)
    expect(store.pendingOrders).toHaveLength(0)
    expect(store.preparingOrders.map((o) => o.id)).toEqual(['a'])
  })

  it('kitchen.order.updated avec kitchen_stage nul : retire la carte', () => {
    const store = useKitchenStore()
    store.applyOrderUpdate(makeOrder('a', 'ready'))

    store.handleOrderUpdated(makeOrder('a', null, { status: 'served' }))

    expect(store.orders).toEqual([])
  })

  it('order.cancelled : retire la commande annulée', () => {
    const store = useKitchenStore()
    store.applyOrderUpdate(makeOrder('a', 'pending'))
    store.applyOrderUpdate(makeOrder('b', 'ready'))

    store.handleOrderCancelled({ id: 'a', order_number: 'ORD-a', table: { id: 't1', number: '8' } })

    expect(store.orders.map((o) => o.id)).toEqual(['b'])
  })

  it('order.cancelled pour une commande inconnue : ne change rien', () => {
    const store = useKitchenStore()
    store.applyOrderUpdate(makeOrder('a', 'pending'))

    store.handleOrderCancelled({ id: 'zzz', order_number: 'ORD-zzz', table: null })

    expect(store.orders.map((o) => o.id)).toEqual(['a'])
  })

  it('order.received : recharge la liste depuis le backend', async () => {
    api.get.mockResolvedValueOnce({ data: [makeOrder('n', 'pending')] })
    const store = useKitchenStore()

    await store.handleOrderReceived()

    expect(api.get).toHaveBeenCalledWith('/kitchen/pending')
    expect(store.pendingOrders.map((o) => o.id)).toEqual(['n'])
  })

  it("un événement arrivé pendant un chargement n'est pas écrasé par une réponse plus ancienne", async () => {
    let answerFirst
    // Premier chargement : lent, sa réponse sera plus ancienne que l'événement
    api.get.mockReturnValueOnce(
      new Promise((resolve) => {
        answerFirst = resolve
      }),
    )
    // Rechargement : l'état à jour
    api.get.mockResolvedValueOnce({ data: [makeOrder('a', 'preparing')] })
    const store = useKitchenStore()

    const slow = store.loadOrders()
    store.handleOrderUpdated(makeOrder('a', 'preparing')) // l'événement arrive avant la réponse
    answerFirst({ data: [makeOrder('a', 'pending')] })
    await slow

    expect(api.get).toHaveBeenCalledTimes(2)
    expect(store.preparingOrders.map((o) => o.id)).toEqual(['a'])
    expect(store.pendingOrders).toHaveLength(0)
  })

  it("sans événement pendant le chargement : une seule requête", async () => {
    api.get.mockResolvedValueOnce({ data: [] })
    const store = useKitchenStore()

    await store.loadOrders()

    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('une seule relance, même si un autre événement arrive pendant la relance', async () => {
    let answerFirst
    let answerSecond
    api.get.mockReturnValueOnce(new Promise((resolve) => (answerFirst = resolve)))
    api.get.mockReturnValueOnce(new Promise((resolve) => (answerSecond = resolve)))
    const store = useKitchenStore()

    const pending = store.loadOrders()
    store.handleOrderUpdated(makeOrder('a', 'pending'))
    answerFirst({ data: [] })
    await vi.waitFor(() => expect(api.get).toHaveBeenCalledTimes(2))

    // Au plus une relance : un événement arrivé pendant la relance sera repris au prochain rechargement
    store.handleOrderUpdated(makeOrder('b', 'pending'))
    answerSecond({ data: [makeOrder('a', 'pending')] })
    await pending

    expect(api.get).toHaveBeenCalledTimes(2)
    expect(store.loading).toBe(false)
    expect(store.orders.map((o) => o.id)).toEqual(['a'])
  })
})
})
