import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useCashStore } from '@/stores/cash'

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

const servedOrder = {
  id: 'o1',
  order_number: 'ORD-1',
  status: 'served',
  total: 4920,
  due_amount: 4920,
  created_at: '2026-10-29T09:07:00Z',
  table: { number: '1' },
  user: { name: 'Jean Serveur' },
}

const payRow = (id) => ({
  id,
  is_group: false,
  total_amount: 1000,
  method: 'cash',
  operator: null,
  reference: null,
  cashier: { name: 'Marie' },
  created_at: '2026-11-30T11:00:00Z',
  table_number: null,
  waiter_name: 'Jean',
  order_created_at: '2026-11-30T10:00:00Z',
  orders_count: 1,
  cash_session: null,
  orders: [{ order_id: `x${id}`, order_number: `N${id}`, table_number: null, amount: 1000 }],
})

// Ce que l'écran recharge : demandes, résumé, commandes, règlements (paginés), caisses, numéros
const mockGet = ({
  requests = [],
  summary = {},
  orders = [],
  paymentPages = [[]],
  registers = [],
  numbers = [],
} = {}) => {
  api.get.mockImplementation((url, config) => {
    if (url === '/collection-requests') return Promise.resolve({ data: { data: requests } })
    if (url === '/cash/summary') return Promise.resolve({ data: summary })
    if (url === '/orders') return Promise.resolve({ data: { data: orders, last_page: 1 } })
    if (url === '/payments') {
      const page = config?.params?.page ?? 1
      return Promise.resolve({
        data: {
          data: paymentPages[page - 1] ?? [],
          meta: { current_page: page, last_page: paymentPages.length },
        },
      })
    }
    if (url === '/cash/registers') return Promise.resolve({ data: { data: registers } })
    if (url === '/payment-numbers') return Promise.resolve({ data: numbers })
    return Promise.resolve({ data: [] })
  })
}

const callsTo = (url) => api.get.mock.calls.filter(([u]) => u === url)

describe('cash store', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    useCashStore().stopAutoRefresh()
    vi.useRealTimers()
  })

  it('refreshAll charge demandes, résumé, commandes, règlements et caisses', async () => {
    mockGet({
      requests: [{ id: 'r1', orders: [], total_amount: 10 }],
      summary: { sales_today: 78228 },
      orders: [servedOrder],
      paymentPages: [[payRow('p1')]],
      registers: [{ id: 'c1', name: 'Caisse Principale', open_session: null }],
    })
    const store = useCashStore()

    expect(await store.refreshAll()).toBe(true)

    expect(store.pendingRequests).toHaveLength(1)
    expect(store.summary.sales_today).toBe(78228)
    expect(store.openOrders.map((o) => o.id)).toEqual(['o1'])
    expect(store.paymentsHistory.map((r) => r.id)).toEqual(['p1'])
    expect(store.registers).toHaveLength(1)
    expect(store.loaded).toBe(true)
  })

  it('les commandes de la caisse sont demandées avec le filtre de statuts', async () => {
    mockGet()
    const store = useCashStore()

    await store.loadOpenOrders()

    expect(api.get).toHaveBeenCalledWith('/orders', {
      params: { status: 'open,in_progress,ready,served', page: 1 },
    })
  })

  it('pendingQueue et historyCards sont construits avec les fonctions d’affichage', async () => {
    mockGet({ orders: [servedOrder], paymentPages: [[payRow('p1')]] })
    const store = useCashStore()

    await store.refreshAll()

    expect(store.pendingQueue.map((i) => i.kind)).toEqual(['awaiting_server'])
    expect(store.historyCards.map((c) => c.key)).toEqual(['unpaid-o1', 'paid-p1'])
  })

  it('loadMorePayments ajoute la page suivante puis s’arrête à la dernière', async () => {
    mockGet({ paymentPages: [[payRow('p1'), payRow('p2')], [payRow('p3')]] })
    const store = useCashStore()
    await store.loadPaymentsHistory()

    expect(store.hasMorePayments).toBe(true)
    expect(await store.loadMorePayments()).toBe(true)
    expect(store.paymentsHistory.map((r) => r.id)).toEqual(['p1', 'p2', 'p3'])
    expect(store.hasMorePayments).toBe(false)

    api.get.mockClear()
    expect(await store.loadMorePayments()).toBe(false)
    expect(api.get).not.toHaveBeenCalled()
  })

  it('un rechargement garde les pages déjà chargées', async () => {
    mockGet({ paymentPages: [[payRow('p1')], [payRow('p2')]] })
    const store = useCashStore()
    await store.loadPaymentsHistory()
    await store.loadMorePayments()

    api.get.mockClear()
    await store.loadPaymentsHistory()

    expect(callsTo('/payments')).toHaveLength(2)
    expect(store.paymentsHistory.map((r) => r.id)).toEqual(['p1', 'p2'])
  })

  it('un règlement présent sur deux pages n’apparaît qu’une fois', async () => {
    mockGet({ paymentPages: [[payRow('p1'), payRow('p2')], [payRow('p2'), payRow('p3')]] })
    const store = useCashStore()
    await store.loadPaymentsHistory()
    await store.loadMorePayments()

    expect(store.paymentsHistory.map((r) => r.id)).toEqual(['p1', 'p2', 'p3'])
  })

  it('un « charger plus » qui échoue ne fait pas avancer le compteur de pages', async () => {
    mockGet({ paymentPages: [[payRow('p1')], [payRow('p2')]] })
    const store = useCashStore()
    await store.loadPaymentsHistory()

    api.get.mockImplementation((url, config) =>
      url === '/payments' && config?.params?.page === 2
        ? Promise.reject(new Error('réseau'))
        : Promise.resolve({ data: { data: [payRow('p1')], meta: { current_page: 1, last_page: 2 } } }),
    )

    expect(await store.loadMorePayments()).toBe(false)
    expect(store.paymentsLoadedPages).toBe(1)
  })

  it('valider une demande est protégé contre le double clic', async () => {
    mockGet()
    const store = useCashStore()
    const pending = deferred()
    api.post.mockReturnValueOnce(pending.promise)

    const first = store.validateCollectionRequest('r1', { receipt_confirmed: true })
    const second = await store.validateCollectionRequest('r1', { receipt_confirmed: true })

    expect(second).toBe(false)
    expect(api.post).toHaveBeenCalledTimes(1)

    pending.resolve({ data: {} })
    expect(await first).toBe(true)
    expect(api.post).toHaveBeenCalledWith('/collection-requests/r1/validate', { receipt_confirmed: true })
    expect(store.submittingValidation).toBe(false)
  })

  it('une validation refusée renvoie false, libère le bouton et recharge l’écran', async () => {
    mockGet()
    const store = useCashStore()
    api.post.mockRejectedValueOnce(new Error('422'))

    expect(await store.validateCollectionRequest('r1', { receipt_confirmed: true })).toBe(false)

    expect(store.submittingValidation).toBe(false)
    expect(callsTo('/cash/summary').length).toBeGreaterThan(0)
  })

  it('l’encaissement direct est protégé contre le double clic', async () => {
    mockGet()
    const store = useCashStore()
    const pending = deferred()
    api.post.mockReturnValueOnce(pending.promise)
    const payload = { amount: 4920, method: 'cash', receipt_confirmed: true }

    const first = store.createOrderPayment('o1', payload)
    const second = await store.createOrderPayment('o1', payload)

    expect(second).toBe(false)
    expect(api.post).toHaveBeenCalledTimes(1)

    pending.resolve({ data: {} })
    expect(await first).toBe(true)
    expect(api.post).toHaveBeenCalledWith('/orders/o1/payments', payload)
  })

  it('un événement temps réel recharge l’écran', async () => {
    mockGet()
    const store = useCashStore()

    await store.handleRealtimeEvent()

    expect(callsTo('/cash/summary')).toHaveLength(1)
    expect(store.eventCount).toBe(1)
  })

  it('le rechargement de secours se répète puis s’arrête, sans doublon', async () => {
    vi.useFakeTimers()
    mockGet()
    const store = useCashStore()

    store.startAutoRefresh(20000)
    store.startAutoRefresh(20000)
    await vi.advanceTimersByTimeAsync(20000)
    expect(callsTo('/cash/summary')).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(20000)
    expect(callsTo('/cash/summary')).toHaveLength(2)

    store.stopAutoRefresh()
    await vi.advanceTimersByTimeAsync(60000)
    expect(callsTo('/cash/summary')).toHaveLength(2)
  })
  it('une demande validée disparaît tout de suite, sans attendre le rechargement', async () => {
    const store = useCashStore()
    store.pendingRequests = [
      { id: 'r1', orders: [] },
      { id: 'r2', orders: [] },
    ]
    const never = deferred()
    api.get.mockImplementation(() => never.promise)
    api.post.mockResolvedValueOnce({ data: {} })

    expect(await store.validateCollectionRequest('r1', { receipt_confirmed: true })).toBe(true)

    expect(store.pendingRequests.map((r) => r.id)).toEqual(['r2'])
  })

   it('une demande dont la validation est refusée reste affichée', async () => {
    mockGet({ requests: [{ id: 'r1', orders: [] }] })
    const store = useCashStore()
    store.pendingRequests = [{ id: 'r1', orders: [] }]
    api.post.mockRejectedValueOnce(new Error('422'))

    expect(await store.validateCollectionRequest('r1', { receipt_confirmed: true })).toBe(false)

    expect(store.pendingRequests.map((r) => r.id)).toEqual(['r1'])
  })
    it('ouvrir une session envoie le fond, un seul à la fois, puis recharge les caisses', async () => {
    mockGet()
    const store = useCashStore()
    const pending = deferred()
    api.post.mockReturnValueOnce(pending.promise)
    const payload = { cash_register_id: 'c1', opening_balance: 50000, opening_note: null }

    const first = store.openSession(payload)
    expect(await store.openSession(payload)).toBe(false)
    expect(api.post).toHaveBeenCalledTimes(1)

    pending.resolve({ data: {} })
    expect(await first).toBe(true)
    expect(api.post).toHaveBeenCalledWith('/cash/sessions/open', payload)
    expect(callsTo('/cash/registers').length).toBeGreaterThan(0)
    expect(store.submittingSession).toBe(false)
  })

  it('un mouvement refusé renvoie false et libère le bouton', async () => {
    mockGet()
    const store = useCashStore()
    api.post.mockRejectedValueOnce(new Error('422'))

    expect(await store.addMovement('s1', { type: 'out', amount: 999999, reason: 'Test' })).toBe(false)
    expect(store.submittingSession).toBe(false)
  })

  it('la fenêtre du fond de caisse recharge la liste et le détail affichés', async () => {
    const store = useCashStore()
    api.get.mockImplementation((url) => {
      if (url === '/cash/registers/c1/sessions') return Promise.resolve({ data: { data: [{ id: 's1' }] } })
      if (url === '/cash/sessions/s1/report') return Promise.resolve({ data: { session_id: 's1', code: 'SC-1' } })
      return Promise.resolve({ data: [] })
    })

    await store.loadRegisterSessions('c1')
    await store.loadSessionDetail('s1')
    expect(store.registerSessions).toEqual([{ id: 's1' }])
    expect(store.sessionDetail.code).toBe('SC-1')

    api.get.mockClear()
    await store.reloadDrawer()
    expect(api.get).toHaveBeenCalledTimes(2)

    store.closeDrawer()
    api.get.mockClear()
    await store.reloadDrawer()
    expect(api.get).not.toHaveBeenCalled()
    expect(store.sessionDetail).toBeNull()
  })
    it('le PDF du rapport est récupéré, ou null si le téléchargement échoue', async () => {
    const store = useCashStore()
    const blob = new Blob(['%PDF'])
    api.get.mockResolvedValueOnce({ data: blob })

    expect(await store.downloadSessionPdf('s1')).toBe(blob)

    api.get.mockRejectedValueOnce(new Error('500'))
    expect(await store.downloadSessionPdf('s1')).toBeNull()
  })
  it('la facture est lue en aperçu pour une commande non payée, et null si la lecture échoue', async () => {
    const store = useCashStore()
    api.get.mockResolvedValueOnce({ data: { preview: true } })

    expect(await store.loadReceipt('o1', { preview: true })).toEqual({ preview: true })
    expect(api.get).toHaveBeenCalledWith('/orders/o1/receipt', { params: { preview: 1 } })

    api.get.mockRejectedValueOnce(new Error('422'))
    expect(await store.loadReceipt('o1')).toBeNull()
  })

  it('le PDF de la facture est récupéré, ou null si le téléchargement échoue', async () => {
    const store = useCashStore()
    const blob = new Blob(['%PDF'])
    api.get.mockResolvedValueOnce({ data: blob })

    expect(await store.downloadReceiptPdf('o1', { format: 'ticket' })).toBe(blob)

    api.get.mockRejectedValueOnce(new Error('500'))
    expect(await store.downloadReceiptPdf('o1')).toBeNull()
  })
})
