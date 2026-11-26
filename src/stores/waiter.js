import { defineStore } from 'pinia'
import { waiterService } from '@/services/waiterService'

export const useWaiterStore = defineStore('waiter', {
  state: () => ({
    orders: [],
    menuOutIds: [], // plats déclarés en rupture dans le menu
    tables: [],
    paymentNumbers: [],
    loading: false, // true seulement pendant le tout premier chargement
    loaded: false,
    busyOrderIds: [], // commandes dont une action est en cours (évite les doubles clics)
    submittingCollection: false,
    eventCount: 0, // événements temps réel reçus : sert à détecter une réponse plus ancienne qu'eux
  }),

  getters: {
    menuOutSet: (state) => new Set(state.menuOutIds),
  },

  actions: {
    // Recharge les commandes. Renvoie true si ça a marché. Aucune notification : api.js affiche
    // déjà les erreurs.
    async loadOrders(retry = true) {
      if (!this.loaded) this.loading = true
      const eventsBefore = this.eventCount
      try {
        const orders = await waiterService.fetchOrders()
        // Un événement est arrivé pendant la requête : la réponse peut être plus ancienne que lui
        if (retry && this.eventCount !== eventsBefore) return await this.loadOrders(false)
        this.orders = orders
        this.loaded = true
        return true
      } catch {
        return false // on garde ce qui est déjà affiché
      } finally {
        this.loading = false
      }
    },

    async loadMenuStock() {
      try {
        this.menuOutIds = await waiterService.fetchMenuOutOfStockIds()
        return true
      } catch {
        return false
      }
    },

    refresh() {
      return Promise.all([this.loadOrders(), this.loadMenuStock()])
    },

    handleRealtimeEvent() {
      this.eventCount++
      return this.refresh()
    },

    async loadTables() {
      try {
        this.tables = await waiterService.fetchTables()
      } catch {
        // api.js affiche déjà l'erreur
      }
    },

    async loadPaymentNumbers() {
      try {
        this.paymentNumbers = await waiterService.fetchPaymentNumbers()
      } catch {
        // api.js affiche déjà l'erreur
      }
    },

    // Exécute une action sur une commande, puis recharge depuis le backend, même après un refus :
    // l'état affiché est peut-être périmé.
    async runOrderAction(orderId, request) {
      if (this.busyOrderIds.includes(orderId)) return false
      this.busyOrderIds.push(orderId)
      let ok
      try {
        await request()
        ok = true
      } catch {
        ok = false
      } finally {
        this.busyOrderIds = this.busyOrderIds.filter((id) => id !== orderId)
      }
      await this.refresh()
      return ok
    },

    markServed(orderId) {
      return this.runOrderAction(orderId, () => waiterService.markServed(orderId))
    },

    cancelOrder(orderId) {
      return this.runOrderAction(orderId, () => waiterService.cancelOrder(orderId))
    },

    removeItem(orderId, itemId) {
      return this.runOrderAction(orderId, () => waiterService.removeItem(orderId, itemId))
    },

    async createCollectionRequest(payload) {
      if (this.submittingCollection) return false
      this.submittingCollection = true
      let ok
      try {
        await waiterService.createCollectionRequest(payload)
        ok = true
      } catch {
        ok = false
      } finally {
        this.submittingCollection = false
      }
      await this.refresh()
      return ok
    },
  },
})
