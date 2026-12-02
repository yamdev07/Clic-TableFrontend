import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { orderTotals, ticketRows } from '@/utils/billing'
import { useBillingStore } from '@/stores/billing'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))

import api from '@/services/api'

const on = { tax_enabled: true, tax_rate: 18, service_charge_enabled: true, service_charge_rate: 5 }
const off = { ...on, tax_enabled: false, service_charge_enabled: false }

describe('orderTotals', () => {
  it('applique la TVA et le service quand ils sont activés', () => {
    expect(orderTotals(10000, on)).toMatchObject({ subtotal: 10000, tax: 1800, service: 500, total: 12300 })
  })

  it('ne les applique pas quand ils sont désactivés', () => {
    expect(orderTotals(10000, off)).toMatchObject({ tax: 0, service: 0, total: 10000, taxEnabled: false, serviceEnabled: false })
  })

  it('TVA seule ou service seul', () => {
    expect(orderTotals(10000, { ...on, service_charge_enabled: false }).total).toBe(11800)
    expect(orderTotals(10000, { ...on, tax_enabled: false }).total).toBe(10500)
  })

  it('arrondit comme le backend (partie entière)', () => {
    expect(orderTotals(1234, on)).toMatchObject({ tax: 222, service: 61, total: 1517 })
  })

  it('n’invente rien tant que les réglages ne sont pas chargés', () => {
    expect(orderTotals(10000, null)).toMatchObject({ subtotal: 10000, tax: null, service: null, total: null })
  })

  it('un sous-total invalide vaut 0', () => {
    expect(orderTotals('abc', on)).toMatchObject({ subtotal: 0, total: 0 })
  })
})
describe('ticketRows', () => {
  it('montre la TVA et le service quand ils sont activés', () => {
    expect(ticketRows(orderTotals(10000, on))).toEqual({
      rows: [
        { key: 'tax', label: 'TVA (18 %)', amount: 1800 },
        { key: 'service', label: 'Frais de service (5 %)', amount: 500 },
      ],
      total: 12300,
      totalLabel: 'Total',
      note: '',
    })
  })

  it('ne montre aucune ligne quand ils sont désactivés', () => {
    expect(ticketRows(orderTotals(10000, off))).toEqual({ rows: [], total: 10000, totalLabel: 'Total', note: '' })
  })

  it('une seule ligne quand un seul est activé', () => {
    const result = ticketRows(orderTotals(10000, { ...on, tax_enabled: false }))

    expect(result.rows.map((row) => row.key)).toEqual(['service'])
    expect(result.total).toBe(10500)
  })

  it('réglages non chargés : total hors taxes et explication, sans inventer de taux', () => {
    expect(ticketRows(orderTotals(10000, null))).toEqual({
      rows: [],
      total: 10000,
      totalLabel: 'Total (hors taxes)',
      note: 'TVA et frais de service calculés à l’envoi de la commande.',
    })
  })
})

describe('billing store', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    setActivePinia(createPinia())
  })

  it('charge les réglages une seule fois, sauf rechargement forcé', async () => {
    api.get.mockResolvedValue({ data: on })
    const store = useBillingStore()

    expect(await store.load()).toBe(true)
    await store.load()
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(api.get).toHaveBeenCalledWith('/restaurant/billing')

    await store.load(true)
    expect(api.get).toHaveBeenCalledTimes(2)
  })

  it('calcule les totaux avec les réglages chargés', async () => {
    api.get.mockResolvedValue({ data: off })
    const store = useBillingStore()
    await store.load()

    expect(store.totalsFor(10000).total).toBe(10000)
  })

  it('un échec renvoie false et ne change rien', async () => {
    api.get.mockRejectedValue(new Error('500'))
    const store = useBillingStore()

    expect(await store.load()).toBe(false)
    expect(store.billing).toBeNull()
    expect(store.totalsFor(10000).total).toBeNull()
  })
})
