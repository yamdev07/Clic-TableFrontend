import { defineStore } from 'pinia'
import { stockService } from '@/services/stockService'
import { toast } from '@/composables/useNotif'

// Une réponse arrivée après une requête plus récente est ignorée
let movementsRequest = 0
let alertsRequest = 0

const EMPTY_COUNTS = { active: 0, unread: 0, resolved: 0 }

// api.js affiche déjà les erreurs de validation (422) et de droits (403) : ici on ne fait que
// signaler le succès, et renvoyer true/false pour que l'écran sache s'il doit fermer sa fenêtre.
export const useStockStore = defineStore('stock', {
  state: () => ({
    ingredients: [],
    loading: false,
    loaded: false,
    saving: false,
    busyIds: [],
    recipes: [],
    recipesLoaded: false,
    savingRecipeIds: [],
    movements: [],
    movementsMeta: { current_page: 1, last_page: 1, per_page: 30, total: 0 },
    movementsParams: { type: '', search: '', page: 1 },
    movementsLoading: false,
    movementsLoaded: false,
    savingMovement: false,
    alerts: [],
    alertCounts: { ...EMPTY_COUNTS },
    alertsFilter: 'active',
    alertsLoading: false,
    alertsLoaded: false,
    busyAlertIds: [],
    markingAllAlerts: false,
    unreadCount: 0, // alertes non lues, pour le badge du menu
  }),

  getters: {
    recipeFor: (state) => (menuItemId) =>
      state.recipes.find((recipe) => recipe.menu_item_id === menuItemId) ?? null,
  },

  actions: {
    async loadIngredients() {
      // Le chargement visible (squelettes) ne concerne que la première ouverture
      if (!this.loaded) this.loading = true
      try {
        this.ingredients = await stockService.fetchIngredients()
        this.loaded = true
      } catch {
        // la liste précédente est conservée ; un nouvel essai a lieu au prochain rechargement
      } finally {
        this.loading = false
      }
    },

    async createIngredient(fields) {
      if (this.saving) return false
      this.saving = true
      try {
        const created = await stockService.createIngredient(fields)
        toast.success('Ingrédient ajouté', {
          description: `« ${created?.name ?? fields.name} » est dans le stock.`,
        })
        await this.loadIngredients()
        return true
      } catch {
        return false
      } finally {
        this.saving = false
      }
    },

    async updateIngredient(id, fields) {
      if (this.busyIds.includes(id)) return false
      this.busyIds = [...this.busyIds, id]
      try {
        await stockService.updateIngredient(id, fields)
        toast.success('Ingrédient mis à jour')
        await this.loadIngredients()
        return true
      } catch {
        return false
      } finally {
        this.busyIds = this.busyIds.filter((busyId) => busyId !== id)
      }
    },

    async deleteIngredient(id) {
      if (this.busyIds.includes(id)) return false
      this.busyIds = [...this.busyIds, id]
      try {
        await stockService.deleteIngredient(id)
        toast.success('Ingrédient supprimé')
        await this.loadIngredients()
        return true
      } catch {
        return false
      } finally {
        this.busyIds = this.busyIds.filter((busyId) => busyId !== id)
      }
    },

    async loadRecipes() {
      try {
        this.recipes = await stockService.fetchRecipes()
        this.recipesLoaded = true
        return true
      } catch {
        return false // les fiches déjà affichées sont conservées
      }
    },

    // Remplace la fiche d'un plat. Après un succès, fiches et ingrédients sont rechargés :
    // le nombre de préparations restantes de chaque ingrédient dépend des recettes.
    async saveRecipe(menuItemId, lines) {
      if (this.savingRecipeIds.includes(menuItemId)) return false
      this.savingRecipeIds = [...this.savingRecipeIds, menuItemId]
      try {
        await stockService.saveRecipe(menuItemId, lines)
        toast.success('Fiche technique enregistrée')
        await Promise.all([this.loadRecipes(), this.loadIngredients()])
        return true
      } catch {
        return false
      } finally {
        this.savingRecipeIds = this.savingRecipeIds.filter((id) => id !== menuItemId)
      }
    },

    // Charge une page de l'historique ; les filtres non précisés gardent leur dernière valeur.
    async loadMovements(params = {}) {
      this.movementsParams = { ...this.movementsParams, ...params }
      const token = ++movementsRequest
      if (!this.movementsLoaded) this.movementsLoading = true
      try {
        const body = await stockService.fetchMovements(this.movementsParams)
        if (token !== movementsRequest) return false
        this.movements = body?.data ?? []
        this.movementsMeta = body?.meta ?? this.movementsMeta
        this.movementsLoaded = true
        return true
      } catch {
        return false // l'historique déjà affiché est conservé
      } finally {
        if (token === movementsRequest) this.movementsLoading = false
      }
    },

    restockIngredient(ingredientId, payload) {
      return this.recordMovement(() => stockService.restock(ingredientId, payload), 'Ravitaillement enregistré')
    },

    adjustIngredient(ingredientId, payload) {
      return this.recordMovement(() => stockService.adjust(ingredientId, payload), 'Ajustement enregistré')
    },

    // Après un mouvement : stocks rechargés, et historique ramené à sa première page (le plus récent y figure)
    async recordMovement(request, message) {
      if (this.savingMovement) return false
      this.savingMovement = true
      try {
        await request()
        toast.success(message)
        await Promise.all([this.loadIngredients(), this.loadMovements({ page: 1 })])
        return true
      } catch {
        return false
      } finally {
        this.savingMovement = false
      }
    },

    // Charge la liste des alertes du filtre demandé (le dernier filtre sinon), et les compteurs
    async loadAlerts(status) {
      if (status) this.alertsFilter = status
      const token = ++alertsRequest
      if (!this.alertsLoaded) this.alertsLoading = true
      try {
        const body = await stockService.fetchAlerts(this.alertsFilter)
        if (token !== alertsRequest) return false
        this.alerts = body?.data ?? []
        this.alertCounts = { ...EMPTY_COUNTS, ...(body?.counts ?? {}) }
        this.unreadCount = Number(this.alertCounts.unread) || 0
        this.alertsLoaded = true
        return true
      } catch {
        return false // les alertes déjà affichées sont conservées
      } finally {
        if (token === alertsRequest) this.alertsLoading = false
      }
    },

    // Seul le nombre d'alertes non lues est mis à jour : la liste affichée n'est pas touchée
    async loadUnreadCount() {
      try {
        const body = await stockService.fetchAlerts('unread')
        this.unreadCount = Number(body?.counts?.unread ?? 0) || 0
        return true
      } catch {
        return false
      }
    },

    async markAlertRead(alertId) {
      if (this.busyAlertIds.includes(alertId)) return false
      this.busyAlertIds = [...this.busyAlertIds, alertId]
      try {
        await stockService.markAlertRead(alertId)
        await this.loadAlerts()
        return true
      } catch {
        return false
      } finally {
        this.busyAlertIds = this.busyAlertIds.filter((id) => id !== alertId)
      }
    },

    async markAllAlertsRead() {
      if (this.markingAllAlerts) return false
      this.markingAllAlerts = true
      try {
        await stockService.markAllAlertsRead()
        toast.success('Toutes les alertes sont marquées comme lues')
        await this.loadAlerts()
        return true
      } catch {
        return false
      } finally {
        this.markingAllAlerts = false
      }
    },

    reset() {
      this.$reset()
    },
  },
})
