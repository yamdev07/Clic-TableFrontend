import { defineStore } from 'pinia'
import { cashService } from '@/services/cashService'
import { buildHistoryCards, buildPendingQueue } from '@/utils/cashDisplay'

// Minuteur du rechargement de secours (un seul pour tout l'écran)
let autoRefreshTimer = null

export const useCashStore = defineStore('cash', {
  state: () => ({
    pendingRequests: [],
    orders: [],
    openOrders: [],
    paymentsHistory: [],
    paymentsMeta: null,
    paymentsLoadedPages: 1,
    loadingMorePayments: false,
    summary: {
      revenue_today: 0,
      collected_today: 0,
      pending_amount: 0,
      collected_by_method: { cash: 0, mobile_money: 0 },
      collected_by_operator: { mtn_momo: 0, moov_money: 0, celtiis_cash: 0 },
      payments_count: 0,
    },
    registers: [],
    activeSession: null,
    sessionMovements: [],
    sessionReport: null,
    paymentNumbers: [],
    zReport: null,
    closedZReports: [],
    fiscalSettings: null,
    loading: false,
    loaded: false,
    submittingValidation: false,
    submittingPayment: false,
    submittingSession: false,
    eventCount: 0,
  }),

  getters: {
    // Demandes servies en attente du choix serveur (verrouillées côté caisse)
    // + demandes d'encaissement transmises par les serveurs (prêtes à valider)
    // (ancien accesseur, retiré avec la réécriture des cartes)
    realtimeQueue: (state) => {
      const requestedOrderIds = new Set(
        (state.pendingRequests || []).flatMap((req) => (req.orders || []).map((o) => o.id)),
      )

      const activeRequests = (state.pendingRequests || []).map((req) => ({
        kind: 'request',
        key: `req-${req.id}`,
        id: req.id,
        request: req,
        orders: req.orders || [],
        tableNumber: req.table?.number ?? null,
        serverName: req.requester?.name || 'Serveur',
        amount: Number(req.total_amount || 0),
        method: req.method,
        operator: req.operator,
        phoneNumber: req.phone_number,
      }))

      const waitingServedOrders = (state.orders || [])
        .filter(
          (o) =>
            o.status === 'served' &&
            Number(o.due_amount ?? o.total ?? 0) > 0 &&
            !o.pending_collection_request_id &&
            !requestedOrderIds.has(o.id),
        )
        .map((o) => ({
          kind: 'awaiting_server',
          key: `ord-${o.id}`,
          id: o.id,
          order: o,
          orders: [o],
          tableNumber: o.table?.number ?? null,
          serverName: o.user?.name || 'Serveur',
          amount: Number(o.due_amount ?? o.total ?? 0),
          method: null,
          operator: null,
          phoneNumber: null,
        }))

      return [...activeRequests, ...waitingServedOrders]
    },

    // File des demandes en temps réel (demandes + commandes servies en attente du choix serveur)
    pendingQueue: (state) => buildPendingQueue(state.pendingRequests, state.openOrders),

    // Cartes de l'historique : commandes non soldées puis règlements
    historyCards: (state) =>
      buildHistoryCards({
        orders: state.openOrders,
        payments: state.paymentsHistory,
        requests: state.pendingRequests,
      }),

    hasMorePayments: (state) =>
      Boolean(state.paymentsMeta && state.paymentsMeta.current_page < state.paymentsMeta.last_page),
  },

  actions: {
    async loadCollectionRequests() {
      try {
        this.pendingRequests = await cashService.fetchCollectionRequests('pending')
        return true
      } catch {
        return false
      }
    },

    async loadSummary() {
      try {
        const data = await cashService.fetchSummary()
        this.summary = { ...this.summary, ...data }
        return true
      } catch {
        return false
      }
    },

    async loadOrders() {
      try {
        this.orders = await cashService.fetchOrders()
        return true
      } catch {
        return false
      }
    },

    // Commandes envoyées en cuisine et non payées, toutes les pages
    async loadOpenOrders() {
      try {
        this.openOrders = await cashService.fetchOpenOrders()
        return true
      } catch {
        return false
      }
    },

    // Recharge les pages déjà affichées (1 à paymentsLoadedPages), sans doublon
    async loadPaymentsHistory(params = {}) {
      try {
        const rows = []
        const seen = new Set()
        let meta = null

        for (let page = 1; page <= this.paymentsLoadedPages; page++) {
          const result = await cashService.fetchPaymentsHistory({ ...params, page })
          for (const row of result.rows) {
            if (!seen.has(row.id)) {
              seen.add(row.id)
              rows.push(row)
            }
          }
          meta = result.meta
          if (!meta || page >= meta.last_page) break
        }

        this.paymentsHistory = rows
        this.paymentsMeta = meta
        return true
      } catch {
        return false
      }
    },

    async loadMorePayments() {
      if (!this.hasMorePayments || this.loadingMorePayments) return false
      this.loadingMorePayments = true
      this.paymentsLoadedPages += 1
      try {
        const ok = await this.loadPaymentsHistory()
        if (!ok) this.paymentsLoadedPages -= 1
        return ok
      } finally {
        this.loadingMorePayments = false
      }
    },

    async loadRegisters() {
      try {
        this.registers = await cashService.fetchCashRegisters()
        return true
      } catch {
        return false
      }
    },

    async loadRegistersAndSession() {
      try {
        this.registers = await cashService.fetchCashRegisters()
        const openReg = this.registers.find((r) => r.open_session || r.active_session)
        const session = openReg?.open_session || openReg?.active_session || null
        this.activeSession = session
        if (session?.id) {
          const [movements, report] = await Promise.all([
            cashService.fetchSessionMovements(session.id),
            cashService.fetchSessionReport(session.id),
          ])
          this.sessionMovements = movements
          this.sessionReport = report
        } else {
          this.sessionMovements = []
          this.sessionReport = null
        }
        return true
      } catch {
        return false
      }
    },

       async createRegister(payload) {
      if (this.submittingSession) return false
      this.submittingSession = true
      let ok
      try {
        await cashService.createCashRegister(payload)
        ok = true
      } catch {
        ok = false
      } finally {
        this.submittingSession = false
      }
      await this.loadRegistersAndSession()
      return ok
    },
    async openSession(payload) {
      if (this.submittingSession) return false
      this.submittingSession = true
      let ok
      try {
        await cashService.openCashSession(payload)
        ok = true
      } catch {
        ok = false
      } finally {
        this.submittingSession = false
      }
      await Promise.all([this.loadRegistersAndSession(), this.loadSummary()])
      return ok
    },

    async closeSession(sessionId, payload) {
      if (this.submittingSession) return false
      this.submittingSession = true
      let ok
      try {
        await cashService.closeCashSession(sessionId, payload)
        ok = true
      } catch {
        ok = false
      } finally {
        this.submittingSession = false
      }
      await Promise.all([this.loadRegistersAndSession(), this.loadSummary(), this.loadZReport()])
      return ok
    },

    async addMovement(sessionId, payload) {
      if (this.submittingSession) return false
      this.submittingSession = true
      let ok
      try {
        await cashService.addCashMovement(sessionId, payload)
        ok = true
      } catch {
        ok = false
      } finally {
        this.submittingSession = false
      }
      await this.loadRegistersAndSession()
      return ok
    },

    async loadPaymentNumbers() {
      try {
        this.paymentNumbers = await cashService.fetchPaymentNumbers()
        return true
      } catch {
        return false
      }
    },

    async createPaymentNumber(payload) {
      if (this.submittingSession) return false
      this.submittingSession = true
      let ok
      try {
        await cashService.createPaymentNumber(payload)
        ok = true
      } catch {
        ok = false
      } finally {
        this.submittingSession = false
      }
      await this.loadPaymentNumbers()
      return ok
    },

    async togglePaymentNumber(item) {
      let ok
      try {
        await cashService.updatePaymentNumber(item.id, { is_active: !item.is_active })
        ok = true
      } catch {
        ok = false
      }
      await this.loadPaymentNumbers()
      return ok
    },

    async deletePaymentNumber(id) {
      let ok
      try {
        await cashService.deletePaymentNumber(id)
        ok = true
      } catch {
        ok = false
      }
      await this.loadPaymentNumbers()
      return ok
    },

    async loadZReport(date = null) {
      try {
        this.zReport = await cashService.fetchZReport(date)
        const { rows } = await cashService.fetchClosedZReports({ per_page: 10 })
        this.closedZReports = rows
        return true
      } catch {
        return false
      }
    },

    async closeZReport(payload = {}) {
      if (this.submittingSession) return false
      this.submittingSession = true
      let ok
      try {
        await cashService.closeZReport(payload)
        ok = true
      } catch {
        ok = false
      } finally {
        this.submittingSession = false
      }
      await this.loadZReport()
      return ok
    },

    async refreshAll(retry = true) {
      if (!this.loaded) this.loading = true
      const eventsBefore = this.eventCount
      try {
        await Promise.all([
          this.loadCollectionRequests(),
          this.loadSummary(),
          this.loadOrders(),
          this.loadOpenOrders(),
          this.loadPaymentsHistory(),
          this.loadRegisters(),
          this.loadPaymentNumbers(),
        ])
        if (retry && this.eventCount !== eventsBefore) {
          return await this.refreshAll(false)
        }
        this.loaded = true
        return true
      } catch {
        return false
      } finally {
        this.loading = false
      }
    },

    // Rechargement de secours : l'écran reste à jour même si le temps réel (Reverb) est coupé
    startAutoRefresh(intervalMs = 20000) {
      this.stopAutoRefresh()
      autoRefreshTimer = setInterval(() => {
        this.refreshAll()
      }, intervalMs)
    },

    stopAutoRefresh() {
      if (autoRefreshTimer) {
        clearInterval(autoRefreshTimer)
        autoRefreshTimer = null
      }
    },

    handleRealtimeEvent() {
      this.eventCount++
      return this.refreshAll()
    },

    async validateCollectionRequest(requestId, payload) {
      if (this.submittingValidation) return false
      this.submittingValidation = true
      let ok
      try {
        await cashService.validateCollectionRequest(requestId, payload)
        ok = true
      } catch {
        ok = false
      } finally {
        this.submittingValidation = false
      }
      await this.refreshAll()
      return ok
    },

    async createOrderPayment(orderId, payload) {
      if (this.submittingPayment) return false
      this.submittingPayment = true
      let ok
      try {
        await cashService.createOrderPayment(orderId, payload)
        ok = true
      } catch {
        ok = false
      } finally {
        this.submittingPayment = false
      }
      await this.refreshAll()
      return ok
    },
  },
})
