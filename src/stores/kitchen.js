import { defineStore } from 'pinia'
import { kitchenService } from '@/services/kitchenService'

// Étapes affichées à l'écran de la cuisine. Toute autre valeur (null) = la commande n'y figure pas.
const SCREEN_STAGES = ['pending', 'preparing', 'ready']

const isOnScreen = (order) => SCREEN_STAGES.includes(order?.kitchen_stage)

export const useKitchenStore = defineStore('kitchen', {
   state: () => ({
    orders: [],
    loading: false, // true seulement pendant le tout premier chargement
    loaded: false,
      busyOrderIds: [], // commandes dont une action est en cours (évite les doubles clics)
    eventCount: 0, // événements temps réel reçus : sert à détecter une réponse plus ancienne qu'eux
  }),

  getters: {
    pendingOrders: (state) => state.orders.filter((o) => o.kitchen_stage === 'pending'),
    preparingOrders: (state) => state.orders.filter((o) => o.kitchen_stage === 'preparing'),
    readyOrders: (state) => state.orders.filter((o) => o.kitchen_stage === 'ready'),
    counts: (state) => {
      const count = (stage) => state.orders.filter((o) => o.kitchen_stage === stage).length
      const pending = count('pending')
      const preparing = count('preparing')
      const ready = count('ready')
      return { pending, preparing, ready, all: pending + preparing + ready }
    },
  },

  actions: {
        // Recharge la liste depuis le backend. Renvoie true si ça a marché.
    // Aucune notification ici : api.js affiche déjà les erreurs.
    async loadOrders(retry = true) {
      if (!this.loaded) this.loading = true
      const eventsBefore = this.eventCount
      try {
        const orders = await kitchenService.fetchOrders()

        // Un événement temps réel est arrivé pendant la requête : la réponse peut être plus ancienne
        // que lui et le défaire. On redemande une fois (une seule relance, pour ne pas boucler).
        if (retry && this.eventCount !== eventsBefore) return await this.loadOrders(false)

        this.orders = orders.filter(isOnScreen)
        this.loaded = true
        return true
      } catch {
        return false // on garde ce qui est déjà affiché
      } finally {
        this.loading = false
      }
    },

    // Ajoute ou remplace une commande (même id = même carte, donc un doublon ne change rien).
    // Si kitchen_stage est null, la commande est retirée de l'écran.
    applyOrderUpdate(order) {
      if (!isOnScreen(order)) {
        this.removeOrder(order?.id)
        return
      }
      const index = this.orders.findIndex((o) => o.id === order.id)
      if (index === -1) this.orders.push(order)
      else this.orders[index] = order
    },

       removeOrder(orderId) {
      this.orders = this.orders.filter((o) => o.id !== orderId)
    },
        // ── Événements temps réel (canal kitchen.{restaurantId}) ──

    // kitchen.order.updated : même forme que GET /kitchen/pending.
    // Remplace la carte, ou la retire si kitchen_stage est nul.
    handleOrderUpdated(order) {
      this.eventCount++
      this.applyOrderUpdate(order)
    },

    // order.cancelled : { id, order_number, table } → la commande quitte l'écran
    handleOrderCancelled(payload) {
      this.eventCount++
      this.removeOrder(payload?.id)
    },

    // order.received : forme différente (pas de kitchen_stage) → on recharge la liste
    handleOrderReceived() {
      this.eventCount++
      return this.loadOrders()
    },

    // Exécute une action sur une commande, puis recharge la liste depuis le backend.
    // Renvoie true si l'action a réussi. Aucune notification d'erreur ici : api.js affiche déjà
    // les erreurs 403, 422, 500 et réseau. Après un refus on recharge quand même, car l'état
    // affiché est peut-être périmé (par exemple un serveur a déjà confirmé le service).
    async runOrderAction(orderId, request, { reloadOnSuccess = true } = {}) {
      if (this.busyOrderIds.includes(orderId)) return false
      this.busyOrderIds.push(orderId)
      let ok = false
      try {
        await request()
        ok = true
      } catch {
        ok = false
      } finally {
        this.busyOrderIds = this.busyOrderIds.filter((id) => id !== orderId)
      }
      if (!ok || reloadOnSuccess) await this.loadOrders()
      return ok
    },

    startOrder(orderId) {
      return this.runOrderAction(orderId, () => kitchenService.startOrder(orderId))
    },

    markOrderReady(orderId) {
      return this.runOrderAction(orderId, () => kitchenService.markOrderReady(orderId))
    },

    // Notification seulement : la commande reste « ready », donc pas de rechargement si ça réussit
    callWaiter(orderId) {
      return this.runOrderAction(orderId, () => kitchenService.callWaiter(orderId), {
        reloadOnSuccess: false,
      })
    },

    reportOutOfStock(orderId, itemId) {
      return this.runOrderAction(orderId, () => kitchenService.reportOutOfStock(itemId))
    },
  },
})

