import { defineStore } from 'pinia'
import { cashService } from '@/services/cashService'

export const useCashStore = defineStore('cash', {
  state: () => ({
    pendingRequests: [],
    orders: [],
    paymentsHistory: [],
    paymentsMeta: null,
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

    async loadPaymentsHistory(params = {}) {
      try {
        const { rows, meta } = await cashService.fetchPaymentsHistory(params)
        this.paymentsHistory = rows
        this.paymentsMeta = meta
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
      let ok = false
      try { await cashService.createCashRegister(payload); ok = true } catch {} finally { this.submittingSession = false }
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
          this.loadPaymentsHistory(),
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
