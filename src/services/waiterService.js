// Seul endroit du front qui connaît les URLs de l'écran Commandes du serveur.
import api from '@/services/api'
import { menuService } from '@/services/menuService'

// La liste est paginée : on lit au plus 10 pages (provisoire, en attendant un filtre côté backend)
const MAX_PAGES = 10

export const waiterService = {
    async fetchOrders() {
    const orders = []
    let lastPage = 1
    for (let page = 1; page <= lastPage && page <= MAX_PAGES; page += 1) {
      const response = await api.get('/orders', { params: { page } })
      const body = response.data
      orders.push(...(Array.isArray(body) ? body : (body?.data ?? [])))
      lastPage = Number(body?.last_page) || 1
    }
    return orders
  },
  // Plats déclarés en rupture dans le menu (pour l'alerte « Plat indisponible »)
  async fetchMenuOutOfStockIds() {
    const categories = await menuService.fetchMenu()
    return categories
      .flatMap((category) => category.menu_items ?? [])
      .filter((item) => item.out_of_stock_at)
      .map((item) => item.id)
  },

  async fetchTables() {
    const response = await api.get('/tables')
    return response.data?.data ?? response.data ?? []
  },

  async fetchPaymentNumbers() {
    const response = await api.get('/payment-numbers')
    return response.data?.data ?? response.data ?? []
  },

  markServed: (orderId) => api.patch(`/orders/${orderId}/status`, { status: 'served' }),
  cancelOrder: (orderId) => api.post(`/orders/${orderId}/cancel`),
  removeItem: (orderId, itemId) => api.delete(`/orders/${orderId}/items/${itemId}`),
  createCollectionRequest: (payload) => api.post('/collection-requests', payload),
}
