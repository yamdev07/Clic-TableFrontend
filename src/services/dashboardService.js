import api from '@/services/api'

export const dashboardService = {
  // period : 'week' (lundi au dimanche) ou 'month' (jour par jour)
  // { period, cards, sales, service, best_sellers, activity, recent_orders }
  async fetchDashboard(period = 'week') {
    const res = await api.get('/dashboard', { params: { period } })
    return res.data
  },
}
