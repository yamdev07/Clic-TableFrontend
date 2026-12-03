import api from '@/services/api'

export const logService = {
  // Réponse : pagination Laravel (data, current_page, last_page, total) + counts
  async fetchLogs(params) {
    const res = await api.get('/logs', { params })
    return res.data
  },
}
