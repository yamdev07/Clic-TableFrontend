import api from '@/services/api'

export function canWaiterCancelOrder(order) {
  if (!order) return false
  if (['cancelled', 'paid', 'served', 'in_progress', 'ready'].includes(order.status)) {
    return false
  }
  const items = order.items || []
  const hasStartedCooking = items.some((item) =>
    ['preparing', 'cooking', 'ready', 'served'].includes(item.status),
  )
  return !hasStartedCooking
}

export function canRemoveOutOfStockItem(order, item) {
  if (!order || !item) return false
  if (['cancelled', 'paid', 'served', 'in_progress', 'ready'].includes(order.status)) {
    return false
  }
  if (['preparing', 'cooking', 'ready', 'served'].includes(item.status)) {
    return false
  }
  return Boolean(item.out_of_stock || item.status === 'out_of_stock')
}

export const waiterService = {
  async fetchOrders() {
    const response = await api.get('/orders')
    return response.data?.data ?? response.data ?? []
  },

  async updateOrderStatus(orderId, status) {
    const response = await api.patch(`/orders/${orderId}/status`, { status })
    return response.data
  },

  async cancelOrder(orderId) {
    const response = await api.post(`/orders/${orderId}/cancel`)
    return response.data
  },

  async removeOrderItem(orderId, itemId) {
    const response = await api.delete(`/orders/${orderId}/items/${itemId}`)
    return response.data
  },
}
