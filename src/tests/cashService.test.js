import { describe, it, expect, vi, beforeEach } from 'vitest'
import { cashService } from '@/services/cashService'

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

const STATUSES = 'open,in_progress,ready,served'

describe('cashService', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('fetchOpenOrders lit toutes les pages avec le filtre de statuts', async () => {
    api.get
      .mockResolvedValueOnce({ data: { data: [{ id: 'a' }], last_page: 2 } })
      .mockResolvedValueOnce({ data: { data: [{ id: 'b' }], last_page: 2 } })

    const list = await cashService.fetchOpenOrders()

    expect(api.get).toHaveBeenNthCalledWith(1, '/orders', { params: { status: STATUSES, page: 1 } })
    expect(api.get).toHaveBeenNthCalledWith(2, '/orders', { params: { status: STATUSES, page: 2 } })
    expect(list.map((o) => o.id)).toEqual(['a', 'b'])
  })

  it("fetchOpenOrders s'arrête à 10 pages", async () => {
    api.get.mockResolvedValue({ data: { data: [], last_page: 99 } })
    await cashService.fetchOpenOrders()
    expect(api.get).toHaveBeenCalledTimes(10)
  })

  it('fetchOpenOrders accepte une réponse sans pagination', async () => {
    api.get.mockResolvedValueOnce({ data: [{ id: 'a' }] })
    expect((await cashService.fetchOpenOrders()).map((o) => o.id)).toEqual(['a'])
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('fetchPaymentsHistory renvoie les lignes et la pagination', async () => {
    api.get.mockResolvedValueOnce({
      data: { data: [{ id: 'p1' }], meta: { current_page: 2, last_page: 3 } },
    })

    const result = await cashService.fetchPaymentsHistory({ page: 2 })

    expect(api.get).toHaveBeenCalledWith('/payments', { params: { page: 2 } })
    expect(result.rows).toEqual([{ id: 'p1' }])
    expect(result.meta.last_page).toBe(3)
  })

  it('fetchCashRegisters renvoie les caisses avec leur session ouverte', async () => {
    api.get.mockResolvedValueOnce({
      data: { data: [{ id: 'c1', code: 'CAISSE-01', open_session: null }] },
    })

    const registers = await cashService.fetchCashRegisters()

    expect(api.get).toHaveBeenCalledWith('/cash/registers')
    expect(registers[0].code).toBe('CAISSE-01')
  })

  it("fetchRegisterSessions lit les sessions d'une caisse", async () => {
    api.get.mockResolvedValueOnce({ data: { data: [{ id: 's1', code: 'SC-20261130-001' }] } })

    const sessions = await cashService.fetchRegisterSessions('c1')

    expect(api.get).toHaveBeenCalledWith('/cash/registers/c1/sessions')
    expect(sessions).toEqual([{ id: 's1', code: 'SC-20261130-001' }])
  })

  it("fetchClosedZReport lit le détail d'une clôture", async () => {
    api.get.mockResolvedValueOnce({ data: { id: 'z1', code: 'Z-20261130-0001' } })

    const report = await cashService.fetchClosedZReport('z1')

    expect(api.get).toHaveBeenCalledWith('/stats/z-report/closed/z1')
    expect(report.code).toBe('Z-20261130-0001')
  })
    it('fetchSessionReportPdf télécharge le PDF du rapport', async () => {
    const blob = new Blob(['%PDF'])
    api.get.mockResolvedValueOnce({ data: blob })

    const result = await cashService.fetchSessionReportPdf('s1')

    expect(api.get).toHaveBeenCalledWith('/cash/sessions/s1/report.pdf', { responseType: 'blob' })
    expect(result).toBe(blob)
  })
    it('fetchReceiptPdf demande le PDF de la facture dans le bon format', async () => {
    const blob = new Blob(['%PDF'])
    api.get.mockResolvedValueOnce({ data: blob })

    expect(await cashService.fetchReceiptPdf('o1', { preview: true, format: 'ticket' })).toBe(blob)
    expect(api.get).toHaveBeenCalledWith('/orders/o1/receipt.pdf', {
      params: { preview: 1, format: 'ticket', download: 1 },
      responseType: 'blob',
    })
  })

  it('fetchReceiptPdf : facture définitive en A4 par défaut', async () => {
    api.get.mockResolvedValueOnce({ data: new Blob(['%PDF']) })

    await cashService.fetchReceiptPdf('o1')

    expect(api.get).toHaveBeenCalledWith('/orders/o1/receipt.pdf', {
      params: { format: 'a4', download: 1 },
      responseType: 'blob',
    })
  })
    it('fetchZReportPdf télécharge le PDF du rapport Z dans le bon format', async () => {
    const blob = new Blob(['%PDF'])
    api.get.mockResolvedValueOnce({ data: blob })

    expect(await cashService.fetchZReportPdf({ date: '2026-11-30', format: 'ticket' })).toBe(blob)
    expect(api.get).toHaveBeenCalledWith('/stats/z-report/pdf', {
      params: { date: '2026-11-30', format: 'ticket' },
      responseType: 'blob',
    })

    api.get.mockResolvedValueOnce({ data: blob })
    await cashService.fetchZReportPdf()
    expect(api.get).toHaveBeenLastCalledWith('/stats/z-report/pdf', { params: { format: 'a4' }, responseType: 'blob' })
  })
})
