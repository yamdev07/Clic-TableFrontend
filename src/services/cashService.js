import api from '@/services/api'

const unwrapList = (res) => {
  const payload = res?.data
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload)) return payload
  return []
}

const OPEN_ORDER_STATUSES = 'open,in_progress,ready,served'
const MAX_ORDER_PAGES = 10

export const cashService = {
  // Demandes d'encaissement (serveurs -> caisse)
  async fetchCollectionRequests(status = 'pending') {
    const params = status ? { status } : {}
    const res = await api.get('/collection-requests', { params })
    return unwrapList(res)
  },

  // Valider une demande d'encaissement serveur
  // Attend { receipt_confirmed: true, reference?: string }
  async validateCollectionRequest(id, payload) {
    const res = await api.post(`/collection-requests/${id}/validate`, payload)
    return res.data
  },

  // Annuler une demande d'encaissement en attente
  async cancelCollectionRequest(id) {
    const res = await api.delete(`/collection-requests/${id}`)
    return res.data
  },

  // Encaissement direct d'une commande
  // Attend { amount, method, operator, reference, cash_given, receipt_confirmed: true }
  async createOrderPayment(orderId, payload) {
    const res = await api.post(`/orders/${orderId}/payments`, payload)
    return res.data
  },

  // Résumé financier de la journée
  async fetchSummary() {
    const res = await api.get('/cash/summary')
    return res.data ?? {}
  },

  // Commandes envoyées en cuisine et pas encore payées : toutes les pages (10 au plus)
  async fetchOpenOrders() {
    const all = []
    for (let page = 1; page <= MAX_ORDER_PAGES; page++) {
      const res = await api.get('/orders', { params: { status: OPEN_ORDER_STATUSES, page } })
      all.push(...unwrapList(res))
      const lastPage = res?.data?.last_page
      if (!lastPage || page >= lastPage) break
    }
    return all
  },

  // Commandes (pour voir celles servies / à encaisser / payées)
  async fetchOrders() {
    const res = await api.get('/orders')
    return unwrapList(res)
  },

  // Historique des règlements
  async fetchPaymentsHistory(params = {}) {
    const res = await api.get('/payments', { params })
    return {
      rows: unwrapList(res),
      meta: res?.data?.meta ?? null,
    }
  },

  // Facture / aperçu
  async fetchReceipt(orderId, { preview = false } = {}) {
    const res = await api.get(`/orders/${orderId}/receipt`, {
      params: preview ? { preview: 1 } : {},
    })
    return res.data
  },
    // Facture en PDF (format a4 ou ticket)
  async fetchReceiptPdf(orderId, { preview = false, format = 'a4' } = {}) {
    const res = await api.get(`/orders/${orderId}/receipt.pdf`, {
      params: { ...(preview ? { preview: 1 } : {}), format, download: 1 },
      responseType: 'blob',
    })
    return res.data
  },
  // Caisses & Sessions physiques
  async fetchCashRegisters() {
    const res = await api.get('/cash/registers')
    return unwrapList(res)
  },

    // Sessions d'une caisse (ouvertes et clôturées, la plus récente d'abord)
  async fetchRegisterSessions(registerId) {
    const res = await api.get(`/cash/registers/${registerId}/sessions`)
    return unwrapList(res)
  },

  async createCashRegister(payload) {
    const res = await api.post('/cash/registers', payload)
    return res.data
  },

  async openCashSession(payload) {
    const res = await api.post('/cash/sessions/open', payload)
    return res.data
  },

  async closeCashSession(sessionId, payload) {
    const res = await api.post(`/cash/sessions/${sessionId}/close`, payload)
    return res.data
  },

  async addCashMovement(sessionId, payload) {
    const res = await api.post(`/cash/sessions/${sessionId}/movements`, payload)
    return res.data
  },

  async fetchSessionMovements(sessionId) {
    const res = await api.get(`/cash/sessions/${sessionId}/movements`)
    return unwrapList(res)
  },
    // Rapport d'une session en PDF (fichier)
  async fetchSessionReportPdf(sessionId) {
    const res = await api.get(`/cash/sessions/${sessionId}/report.pdf`, { responseType: 'blob' })
    return res.data
  },

  async fetchSessionReport(sessionId) {
    const res = await api.get(`/cash/sessions/${sessionId}/report`)
    return res.data
  },

  // Numéros Mobile Money
  async fetchPaymentNumbers(params = {}) {
    const res = await api.get('/payment-numbers', { params })
    return unwrapList(res)
  },

  async createPaymentNumber(payload) {
    const res = await api.post('/payment-numbers', payload)
    return res.data
  },

  async updatePaymentNumber(id, payload) {
    const res = await api.patch(`/payment-numbers/${id}`, payload)
    return res.data
  },

  async deletePaymentNumber(id) {
    const res = await api.delete(`/payment-numbers/${id}`)
    return res.data
  },

  // Rapport Z & Paramètres fiscaux
  async fetchZReport(date = null) {
    const res = await api.get('/stats/z-report', { params: date ? { date } : {} })
    return res.data
  },

  async closeZReport(payload = {}) {
    const res = await api.post('/stats/z-report/close', payload)
    return res.data
  },

  async fetchClosedZReports(params = {}) {
    const res = await api.get('/stats/z-report/closed', { params })
    return {
      rows: unwrapList(res),
      meta: res?.data?.meta ?? null,
    }
  },

   // Détail d'une clôture Z archivée
  async fetchClosedZReport(id) {
    const res = await api.get(`/stats/z-report/closed/${id}`)
    return res.data
  },
    // Rapport Z en PDF (format a4 ou ticket ; date facultative pour une clôture archivée)
  async fetchZReportPdf({ date = null, format = 'a4' } = {}) {
    const res = await api.get('/stats/z-report/pdf', {
      params: { ...(date ? { date } : {}), format },
      responseType: 'blob',
    })
    return res.data
  },

  async fetchFiscalSettings() {
    const res = await api.get('/restaurant/settings')
    return res.data
  },

  async updateFiscalSettings(payload) {
    const res = await api.patch('/restaurant/settings', payload)
    return res.data
  },
}
