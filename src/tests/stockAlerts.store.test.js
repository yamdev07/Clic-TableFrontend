import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useStockStore } from '@/stores/stock'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))

vi.mock('@/composables/useNotif', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import api from '@/services/api'
import { toast } from '@/composables/useNotif'

const a1 = { id: 'a1', stock_ingredient_id: 'i1', ingredient_name: 'Riz', status: 'low', is_read: false, resolved_at: null }
const a2 = { id: 'a2', stock_ingredient_id: 'i2', ingredient_name: 'Huile', status: 'out', is_read: false, resolved_at: null }
const counts = { active: 2, unread: 1, resolved: 0 }

const alertCalls = () => api.get.mock.calls.filter(([url]) => url === '/stock/alerts')

describe('store du stock : alertes', () => {
  let store

  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    setActivePinia(createPinia())
    store = useStockStore()
    api.get.mockImplementation((url) =>
      Promise.resolve(url === '/stock/alerts' ? { data: { data: [a1], counts } } : { data: { data: [] } }),
    )
  })

  it('charge les alertes actives avec leurs compteurs', async () => {
    expect(await store.loadAlerts()).toBe(true)

    expect(api.get).toHaveBeenCalledWith('/stock/alerts', { params: { status: 'active' } })
    expect(store.alerts).toEqual([a1])
    expect(store.alertCounts).toEqual(counts)
    expect(store.unreadCount).toBe(1)
    expect(store.alertsLoaded).toBe(true)
    expect(store.alertsLoading).toBe(false)
  })

  it('retient le dernier filtre demandé', async () => {
    await store.loadAlerts('resolved')

    expect(alertCalls().at(-1)[1]).toEqual({ params: { status: 'resolved' } })
    expect(store.alertsFilter).toBe('resolved')

    await store.loadAlerts()

    expect(alertCalls().at(-1)[1]).toEqual({ params: { status: 'resolved' } })
  })

  it('une réponse sans compteurs donne des compteurs à zéro', async () => {
    api.get.mockResolvedValue({ data: { data: [a1] } })

    await store.loadAlerts()

    expect(store.alertCounts).toEqual({ active: 0, unread: 0, resolved: 0 })
    expect(store.unreadCount).toBe(0)
  })

  it('une réponse arrivée trop tard est ignorée', async () => {
    let releaseFirst
    api.get.mockImplementationOnce(() => new Promise((resolve) => { releaseFirst = resolve }))
    api.get.mockResolvedValueOnce({ data: { data: [a2], counts } })

    const first = store.loadAlerts('active')
    const second = store.loadAlerts('unread')

    expect(await second).toBe(true)
    releaseFirst({ data: { data: [a1], counts } })
    expect(await first).toBe(false)

    expect(store.alerts).toEqual([a2])
    expect(store.alertsFilter).toBe('unread')
    expect(store.alertsLoading).toBe(false)
  })

  it('échec du chargement : renvoie false et garde les alertes déjà affichées', async () => {
    await store.loadAlerts()
    api.get.mockRejectedValue(new Error('réseau'))

    expect(await store.loadAlerts()).toBe(false)

    expect(store.alerts).toEqual([a1])
    expect(store.alertsLoaded).toBe(true)
  })

  it('premier chargement en échec : rien n’est marqué chargé', async () => {
    api.get.mockRejectedValue(new Error('réseau'))

    expect(await store.loadAlerts()).toBe(false)

    expect(store.alertsLoaded).toBe(false)
    expect(store.alertsLoading).toBe(false)
  })

  it('met à jour seulement le nombre de non lues, sans toucher à la liste affichée', async () => {
    await store.loadAlerts()
    api.get.mockResolvedValueOnce({ data: { data: [], counts: { active: 5, unread: 5, resolved: 0 } } })

    expect(await store.loadUnreadCount()).toBe(true)

    expect(alertCalls().at(-1)[1]).toEqual({ params: { status: 'unread' } })
    expect(store.unreadCount).toBe(5)
    expect(store.alerts).toEqual([a1])
    expect(store.alertCounts).toEqual(counts)
  })

  it('échec du comptage : renvoie false et garde la valeur précédente', async () => {
    await store.loadAlerts()
    api.get.mockRejectedValue(new Error('réseau'))

    expect(await store.loadUnreadCount()).toBe(false)
    expect(store.unreadCount).toBe(1)
  })

  it('marque une alerte lue puis recharge la liste', async () => {
    api.patch.mockResolvedValue({ data: { success: true } })

    expect(await store.markAlertRead('a1')).toBe(true)

    expect(api.patch).toHaveBeenCalledWith('/stock/alerts/a1/read')
    expect(alertCalls()).toHaveLength(1)
    expect(store.busyAlertIds).toEqual([])
  })

  it('ignore un second « marquer lu » sur la même alerte pendant le premier', async () => {
    let release
    api.patch.mockReturnValueOnce(new Promise((resolve) => { release = resolve }))

    const first = store.markAlertRead('a1')
    expect(store.busyAlertIds).toEqual(['a1'])
    expect(await store.markAlertRead('a1')).toBe(false)

    release({ data: {} })
    expect(await first).toBe(true)
    expect(api.patch).toHaveBeenCalledTimes(1)
  })

  it('refus du serveur : renvoie false, sans rechargement', async () => {
    api.patch.mockRejectedValue({ response: { status: 404 } })

    expect(await store.markAlertRead('a1')).toBe(false)

    expect(alertCalls()).toHaveLength(0)
    expect(store.busyAlertIds).toEqual([])
  })

  it('marque toutes les alertes lues, le signale et recharge', async () => {
    api.post.mockResolvedValue({ data: { updated: 2 } })

    expect(await store.markAllAlertsRead()).toBe(true)

    expect(api.post).toHaveBeenCalledWith('/stock/alerts/read-all')
    expect(toast.success).toHaveBeenCalledTimes(1)
    expect(alertCalls()).toHaveLength(1)
    expect(store.markingAllAlerts).toBe(false)
  })

  it('« tout marquer lu » : refus ou double clic sans effet', async () => {
    api.post.mockRejectedValueOnce({ response: { status: 403 } })

    expect(await store.markAllAlertsRead()).toBe(false)
    expect(toast.success).not.toHaveBeenCalled()

    let release
    api.post.mockReturnValueOnce(new Promise((resolve) => { release = resolve }))
    const first = store.markAllAlertsRead()
    expect(await store.markAllAlertsRead()).toBe(false)

    release({ data: {} })
    expect(await first).toBe(true)
    expect(api.post).toHaveBeenCalledTimes(2)
  })

  it('la remise à zéro vide aussi les alertes et le badge', async () => {
    await store.loadAlerts()

    store.reset()

    expect(store.alerts).toEqual([])
    expect(store.unreadCount).toBe(0)
    expect(store.alertsLoaded).toBe(false)
    expect(store.alertsFilter).toBe('active')
  })
})
