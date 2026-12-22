import { defineStore } from 'pinia'
import { stockService } from '@/services/stockService'
import { toast } from '@/composables/useNotif'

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

    reset() {
      this.$reset()
    },
  },
})
