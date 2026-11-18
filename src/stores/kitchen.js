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
    async loadOrders() {
      if (!this.loaded) this.loading = true
      try {
        const orders = await kitchenService.fetchOrders()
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
  },
})
