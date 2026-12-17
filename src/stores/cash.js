import { defineStore } from 'pinia'
import { cashService } from '@/services/cashService'
import { buildHistoryCards, buildPendingQueue } from '@/utils/cashDisplay'
import { archiveToReport } from '@/utils/zReport'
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
      registerSessions: [],
    sessionDetail: null,
    drawerRegisterId: null,
    detailSessionId: null,
    paymentNumbers: [],
       zReport: null,
    zArchive: null,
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
        // ── Fond de caisse (fenêtre des sessions) ──
    async loadRegisterSessions(registerId) {
      this.drawerRegisterId = registerId
      try {
        this.registerSessions = await cashService.fetchRegisterSessions(registerId)
        return true
      } catch {
        this.registerSessions = []
        return false
      }
    },

    async loadSessionDetail(sessionId) {
      this.detailSessionId = sessionId
      if (!sessionId) {
        this.sessionDetail = null
        return true
      }
      try {
        this.sessionDetail = await cashService.fetchSessionReport(sessionId)
        return true
      } catch {
        this.sessionDetail = null
        return false
      }
    },

    // Recharge la liste et le détail affichés dans la fenêtre
    async reloadDrawer() {
      await Promise.all([
        this.drawerRegisterId ? this.loadRegisterSessions(this.drawerRegisterId) : null,
        this.detailSessionId ? this.loadSessionDetail(this.detailSessionId) : null,
      ])
    },

    closeDrawer() {
      this.drawerRegisterId = null
      this.detailSessionId = null
      this.registerSessions = []
      this.sessionDetail = null
    },
        // Fichier PDF du rapport d'une session (null si le téléchargement échoue)
    async downloadSessionPdf(sessionId) {
      try {
        return await cashService.fetchSessionReportPdf(sessionId)
      } catch {
        return null
      }
    },
        // Facture d'une commande (aperçu provisoire si elle n'est pas payée) ; null en cas d'échec
    async loadReceipt(orderId, { preview = false } = {}) {
      try {
        return await cashService.fetchReceipt(orderId, { preview })
      } catch {
        return null
      }
    },

    // Fichier PDF de la facture ; null en cas d'échec
    async downloadReceiptPdf(orderId, options = {}) {
      try {
        return await cashService.fetchReceiptPdf(orderId, options)
      } catch {
        return null
      }
    },
        // Rapport Z en direct seulement (pour le panneau) ; la liste des clôtures se charge à l'ouverture de la fenêtre
    async loadZLive() {
      try {
        this.zReport = await cashService.fetchZReport()
        return true
      } catch {
        return false
      }
    },

    // Une clôture archivée, reconstituée comme un rapport clôturé
    async loadZArchive(id) {
      try {
        this.zArchive = archiveToReport(await cashService.fetchClosedZReport(id))
        return true
      } catch {
        this.zArchive = null
        return false
      }
    },

    clearZArchive() {
      this.zArchive = null
    },

    // Fichier PDF du rapport Z ; null en cas d'échec
    async downloadZPdf(options = {}) {
      try {
        return await cashService.fetchZReportPdf(options)
      } catch {
        return null
      }
    },

    // Écriture sur les caisses : un seul envoi à la fois, rechargement en arrière-plan
    async submitSessionAction(call, extraReloads = []) {
      if (this.submittingSession) return false
      this.submittingSession = true
      let ok
      try {
        await call()
        ok = true
      } catch {
        ok = false
      } finally {
        this.submittingSession = false
      }
      void Promise.all([
        this.loadRegisters(),
        this.loadSummary(),
        this.reloadDrawer(),
        ...extraReloads.map((reload) => reload()),
      ])
      return ok
    },

    createRegister(payload) {
      return this.submitSessionAction(() => cashService.createCashRegister(payload))
    },

    openSession(payload) {
      return this.submitSessionAction(() => cashService.openCashSession(payload))
    },

    closeSession(sessionId, payload) {
      return this.submitSessionAction(() => cashService.closeCashSession(sessionId, payload), [() => this.loadZReport()])
    },

    addMovement(sessionId, payload) {
      return this.submitSessionAction(() => cashService.addCashMovement(sessionId, payload))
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
          this.loadZLive(),
          this.reloadDrawer(),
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
        // Remet le store à zéro (déconnexion, changement de compte) : plus aucune donnée de la session précédente
    reset() {
      this.stopAutoRefresh()
      this.$reset()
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
          // La demande validée disparaît tout de suite ; le rechargement se fait en arrière-plan
      if (ok) this.pendingRequests = this.pendingRequests.filter((request) => request.id !== requestId)
      void this.refreshAll()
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
        void this.refreshAll()
      return ok
    },
  },
})
