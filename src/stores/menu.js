import { defineStore } from 'pinia'
import { menuService } from '@/services/menuService'

export const useMenuStore = defineStore('menu', {
  state: () => ({
    categories: [], // { id, name }
        spaces: [], // espaces du menu : { id, name, type }
    items: [], // tous les plats à plat, chacun avec son category_id
    loading: false, // true seulement pendant le tout premier chargement
    loaded: false,
    saving: false, // création d'un plat en cours
    busyItemIds: [], // plats dont une action est en cours (évite les doubles clics)
    supplements: [], // suppléments partagés du restaurant
    supplementsLoading: false, // true seulement pendant le tout premier chargement
    supplementsLoaded: false,
    savingSupplement: false, // création d'un supplément en cours
    busySupplementIds: [], // suppléments dont une suppression est en cours
  }),

  getters: {
    // Nom de la catégorie d'un plat, ou '' si elle est inconnue
    categoryName: (state) => (categoryId) =>
      state.categories.find((category) => category.id === categoryId)?.name ?? '',
  },

  actions: {
    // Recharge le menu depuis le backend. Renvoie true si ça a marché.
    // Aucune notification ici : api.js affiche déjà les erreurs.
    async loadMenu() {
      if (!this.loaded) this.loading = true
      try {
        const data = await menuService.fetchMenu()
        const categories = []
        const items = []
        for (const category of data) {
                    categories.push({
            id: category.id,
            name: category.name,
            ...(category.menu_space_id && { menu_space_id: category.menu_space_id }),
          })
          for (const item of category.menu_items ?? []) {
            items.push({ ...item, category_id: item.category_id ?? category.id })
          }
        }
        this.categories = categories
        this.items = items
        this.loaded = true
        return true
      } catch {
        return false // on garde ce qui est déjà affiché
      } finally {
        this.loading = false
      }
    },

    // Exécute une action sur un plat, puis recharge le menu depuis le backend. Les réponses de
    // /out-of-stock et /in-stock n'ont ni image_url ni orders_count : on ne remplace donc pas le plat
    // par la réponse. Après un refus on recharge quand même, l'état affiché est peut-être périmé.
    async runItemAction(itemId, request) {
      if (this.busyItemIds.includes(itemId)) return false
      this.busyItemIds.push(itemId)
      let ok
      try {
        await request()
        ok = true
      } catch {
        ok = false
      } finally {
        this.busyItemIds = this.busyItemIds.filter((id) => id !== itemId)
      }
      await this.loadMenu()
      return ok
    },

    declareOutOfStock(itemId, reason) {
      return this.runItemAction(itemId, () => menuService.declareOutOfStock(itemId, reason))
    },

    restock(itemId) {
      return this.runItemAction(itemId, () => menuService.restock(itemId))
    },

    deleteItem(itemId) {
      return this.runItemAction(itemId, () => menuService.deleteItem(itemId))
    },

    // Crée un plat (image possible). Renvoie true si ça a marché ; si le backend refuse, rien n'a
    // changé et on ne recharge pas.
    async createItem(fields) {
      if (this.saving) return false
      this.saving = true
      try {
        await menuService.createItem(fields)
      } catch {
        return false
      } finally {
        this.saving = false
      }
      await this.loadMenu()
      return true
    },
        // Modifie un plat (image possible). Renvoie true si ça a marché ; si le backend refuse, rien n'a
    // changé et on ne recharge pas.
    async updateItem(itemId, fields) {
      if (this.saving) return false
      this.saving = true
      try {
        await menuService.updateItem(itemId, fields)
      } catch {
        return false
      } finally {
        this.saving = false
      }
      await this.loadMenu()
      return true
    },
    // Recharge la liste des espaces. Renvoie true si ça a marché.
    async loadSpaces() {
      try {
        const data = await menuService.fetchSpaces()
        this.spaces = data.map(({ id, name, type }) => ({ id, name, type }))
        return true
      } catch {
        return false
      }
    },

    // Crée un espace. Renvoie son id, ou null si le backend refuse.
    async createSpace(fields) {
      if (this.saving) return null
      this.saving = true
      let space
      try {
        space = await menuService.createSpace(fields)
      } catch {
        return null
      } finally {
        this.saving = false
      }
      await this.loadSpaces()
      await this.loadMenu()
      return space.id
    },
    // ── Suppléments & extras ──

    // Recharge la liste des suppléments. Renvoie true si ça a marché.
    async loadSupplements() {
      if (!this.supplementsLoaded) this.supplementsLoading = true
      try {
        this.supplements = await menuService.fetchSupplements()
        this.supplementsLoaded = true
        return true
      } catch {
        return false // on garde la liste déjà affichée
      } finally {
        this.supplementsLoading = false
      }
    },

    // Si le backend refuse, rien n'a changé : on ne recharge pas.
    async createSupplement(fields) {
      if (this.savingSupplement) return false
      this.savingSupplement = true
      try {
        await menuService.createSupplement(fields)
      } catch {
        return false
      } finally {
        this.savingSupplement = false
      }
      await this.loadSupplements()
      return true
    },

    // Après un refus on recharge quand même : la liste affichée est peut-être périmée.
    async deleteSupplement(supplementId) {
      if (this.busySupplementIds.includes(supplementId)) return false
      this.busySupplementIds.push(supplementId)
      let ok
      try {
        await menuService.deleteSupplement(supplementId)
        ok = true
      } catch {
        ok = false
      } finally {
        this.busySupplementIds = this.busySupplementIds.filter((id) => id !== supplementId)
      }
      await this.loadSupplements()
      return ok
    },
  },
})
