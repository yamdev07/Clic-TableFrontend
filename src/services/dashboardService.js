import api from '@/services/api'

export const dashboardService = {
  // { tables, occupiedTables, activeOrders, todayRevenue, todayOrders }
  async fetchStats() {
    const res = await api.get('/stats')
    return res.data
  },

  async fetchRecentOrders(limit = 10) {
    const res = await api.get('/orders', { params: { per_page: limit } })
    const body = res.data
    return Array.isArray(body) ? body : (body?.data ?? [])
  },
}
