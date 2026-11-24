import api from '@/services/api'

export function canWaiterCancelOrder(order) {
  if (!order) return false
  if (['cancelled', 'paid', 'served', 'in_progress', 'ready'].includes(order.status)) {
    return false
  }
  const items = order.items || []
  const hasStartedCooking = items.some(
    (item) =>
      !item.out_of_stock_at &&
      ['preparing', 'cooking', 'ready', 'served'].includes(item.status || item.kitchen_status),
  )
  return !hasStartedCooking
}

export function canRemoveOutOfStockItem(order, item) {
  if (!order || !item) return false
  if (['cancelled', 'paid', 'served', 'in_progress', 'ready'].includes(order.status)) {
    return false
  }
  const itemStatus = item.status || item.kitchen_status
  if (['preparing', 'cooking', 'ready', 'served'].includes(itemStatus)) {
    return false
  }
  return Boolean(item.out_of_stock_at || item.out_of_stock || itemStatus === 'out_of_stock')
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

  subscribeWaiterRealtimeEvents(restaurantId, onEvent) {
    const echo = typeof window !== 'undefined' ? window.Echo : null
    if (!echo || typeof echo.private !== 'function' || !restaurantId) {
      return () => {}
    }

    const channel = echo.private(`restaurant.${restaurantId}`)
    const events = [
      'NewOrderReceived',
      'KitchenOrderUpdated',
      'OrderStatusChanged',
      'OrderCancelled',
    ]

    if (typeof channel.listen === 'function') {
      for (const eventName of events) {
        channel.listen(eventName, (payload) => {
          if (typeof onEvent === 'function') {
            onEvent(eventName, payload)
          }
        })
      }
    }

    return () => {
      if (typeof echo.leave === 'function') {
        echo.leave(`restaurant.${restaurantId}`)
      }
    }
  },
}
