// Seul endroit du front qui connaît les URLs de la cuisine côté backend.
import api from '@/services/api'

export const kitchenService = {
  // Commandes visibles à l'écran de la cuisine (une liste de commandes, pas de plats)
  async fetchOrders() {
    const response = await api.get('/kitchen/pending')
    return response.data
  },

  // Lance la préparation de toute la commande
  startOrder: (orderId) => api.patch(`/kitchen/orders/${orderId}/cooking`),

  // Marque tous les plats de la commande comme prêts
  markOrderReady: (orderId) => api.patch(`/kitchen/orders/${orderId}/ready`),

  // Prévient le serveur (notification seulement : la commande reste « ready »)
  callWaiter: (orderId) => api.post(`/kitchen/orders/${orderId}/call-waiter`),

  // Signale la rupture d'un plat
  reportOutOfStock: (itemId) => api.patch(`/kitchen/items/${itemId}/rupture`),
}
