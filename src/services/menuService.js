// Seul endroit du front qui connaît les URLs du menu côté backend.
import api from '@/services/api'

// Champs envoyés à la création d'un plat
const CREATE_FIELDS = ['name', 'description', 'price', 'category_id', 'preparation_time', 'image']

const isFilled = (value) => value !== null && value !== undefined && value !== ''

export const menuService = {
  // Catégories du restaurant, chacune avec ses plats (menu_items)
  async fetchMenu() {
    const response = await api.get('/menu')
    return response.data
  },

  // Crée un plat. L'image est un fichier (File) : l'envoi se fait en multipart,
  // sinon axios le convertirait en JSON à cause du Content-Type par défaut de api.js.
  createItem(fields) {
    const form = new FormData()
    for (const key of CREATE_FIELDS) {
      if (isFilled(fields[key])) form.append(key, fields[key])
    }
    return api.post('/menu', form, { headers: { 'Content-Type': 'multipart/form-data' } })
  },

   // Modifie un plat. Sans image : JSON. Avec image : multipart en POST et _method=PUT,
  // car PHP ne lit pas les fichiers envoyés en PUT.
  updateItem(itemId, fields) {
    // Les valeurs null sont ignorées ; une chaîne vide reste envoyée (effacer la description)
    const data = Object.fromEntries(
      Object.entries(fields).filter(([, value]) => value !== null && value !== undefined),
    )
    if (!data.image) return api.put(`/menu/${itemId}`, data)

    const form = new FormData()
    form.append('_method', 'PUT')
    for (const [key, value] of Object.entries(data)) form.append(key, value)
    return api.post(`/menu/${itemId}`, form, { headers: { 'Content-Type': 'multipart/form-data' } })
  },
  // Supprime un plat (gérant et admin)
  deleteItem: (itemId) => api.delete(`/menu/${itemId}`),

  // Déclare la rupture d'un plat, motif obligatoire (gérant, admin, cuisinier)
  declareOutOfStock: (itemId, reason) => api.patch(`/menu/${itemId}/out-of-stock`, { reason }),

  // Remet un plat en vente (gérant et admin seulement)
  restock: (itemId) => api.patch(`/menu/${itemId}/in-stock`),
    // Espaces du menu (création : gérant et admin)
  async fetchSpaces() {
    const response = await api.get('/menu-spaces')
    return response.data
  },

  async createSpace(fields) {
    const response = await api.post('/menu-spaces', fields)
    return response.data
  },

  // Suppléments partagés du restaurant (lecture : admin, gérant, serveur, caissier ;
  // création et suppression : admin et gérant). Le backend renvoie { data: [...] }.
  async fetchSupplements() {
    const response = await api.get('/supplements')
    return response.data.data
  },

  createSupplement: (fields) => api.post('/supplements', fields),

  deleteSupplement: (supplementId) => api.delete(`/supplements/${supplementId}`),
}
