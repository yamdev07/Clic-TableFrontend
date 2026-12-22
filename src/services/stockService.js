import api from '@/services/api'

const unwrapList = (res) => {
  const payload = res?.data
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload)) return payload
  return []
}

const MOVEMENT_PARAMS = ['type', 'search', 'page', 'per_page']

export const stockService = {
  async fetchIngredients() {
    const res = await api.get('/stock/ingredients')
    return unwrapList(res)
  },

  // Attend { name, category, unit, quantity, min_threshold, preferred_supplier }
  async createIngredient(payload) {
    const res = await api.post('/stock/ingredients', payload)
    return res.data
  },

  // L'unité et la quantité ne se modifient pas ici : attend { name, category, min_threshold, preferred_supplier }
  async updateIngredient(id, payload) {
    const res = await api.put(`/stock/ingredients/${id}`, payload)
    return res.data
  },

  async deleteIngredient(id) {
    await api.delete(`/stock/ingredients/${id}`)
  },

  // Une fiche par plat : [{ menu_item_id, max_portions, lines: [{ stock_ingredient_id, ingredient_name, unit, quantity }] }]
  async fetchRecipes() {
    const res = await api.get('/stock/recipes')
    return unwrapList(res)
  },

  // Remplace la fiche du plat. Attend [{ stock_ingredient_id, quantity }] ; une liste vide supprime la fiche.
  async saveRecipe(menuItemId, lines) {
    const res = await api.put(`/stock/recipes/${menuItemId}`, { lines })
    return res.data
  },

  // Historique : { data: [mouvements], meta: { current_page, last_page, per_page, total } }
  // Seuls les filtres renseignés partent dans l'adresse.
  async fetchMovements(params = {}) {
    const query = {}
    for (const key of MOVEMENT_PARAMS) {
      const value = params[key]
      if (value !== undefined && value !== null && value !== '') query[key] = value
    }
    const res = await api.get('/stock/movements', { params: query })
    return res.data
  },

  // Attend { quantity, date, supplier, note }
  async restock(ingredientId, payload) {
    const res = await api.post(`/stock/ingredients/${ingredientId}/restock`, payload)
    return res.data
  },

  // Attend { direction: 'remove' | 'add', quantity, reason, date, note }
  async adjust(ingredientId, payload) {
    const res = await api.post(`/stock/ingredients/${ingredientId}/adjust`, payload)
    return res.data
  },

  // Alertes : { data: [alertes], counts: { active, unread, resolved } } ; status : active, unread ou resolved
  async fetchAlerts(status = 'active') {
    const res = await api.get('/stock/alerts', { params: { status } })
    return res.data
  },

  async markAlertRead(alertId) {
    await api.patch(`/stock/alerts/${alertId}/read`)
  },

  async markAllAlertsRead() {
    const res = await api.post('/stock/alerts/read-all')
    return res.data
  },
}
