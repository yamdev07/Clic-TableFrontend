import { ref } from 'vue'
import { defineStore } from 'pinia'
import {
  waiterService,
  canWaiterCancelOrder,
  canRemoveOutOfStockItem,
} from '@/services/waiterService'

export const useWaiterStore = defineStore('waiter', () => {
  const orders = ref([])
  const loading = ref(false)
  const loaded = ref(false)

  async function loadOrders() {
    loading.value = true
    try {
      orders.value = await waiterService.fetchOrders()
      loaded.value = true
      return true
    } catch {
      return false
    } finally {
      loading.value = false
    }
  }

  async function markOrderServed(orderId) {
    try {
      await waiterService.updateOrderStatus(orderId, 'served')
      await loadOrders()
      return true
    } catch {
      return false
    }
  }

  async function cancelOrder(orderId) {
    const order = orders.value.find((o) => o.id === orderId)
    if (order && !canWaiterCancelOrder(order)) {
      return false
    }
    try {
      await waiterService.cancelOrder(orderId)
      await loadOrders()
      return true
    } catch {
      return false
    }
  }

  async function removeOutOfStockItem(orderId, itemId) {
    const order = orders.value.find((o) => o.id === orderId)
    const item = order?.items?.find((i) => i.id === itemId)
    if (!order || !item || !canRemoveOutOfStockItem(order, item)) {
      return false
    }
    try {
      await waiterService.removeOrderItem(orderId, itemId)
      await loadOrders()
      return true
    } catch {
      return false
    }
  }

  return {
    orders,
    loading,
    loaded,
    loadOrders,
    markOrderServed,
    cancelOrder,
    removeOutOfStockItem,
  }
})
