import api from '@/services/api'

const unwrapList = (res) => {
  const payload = res?.data
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload)) return payload
  return []
}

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
}
