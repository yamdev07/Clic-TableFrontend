<template>
  <div class="rp" data-test="recipes-panel">
    <aside class="rp-card rp-dishes">
      <header class="rp-card-head">
        <h2>Plats du menu ({{ dishes.length }})</h2>
        <p>Choisissez un plat pour définir les ingrédients consommés par préparation.</p>
      </header>

      <div class="rp-filters">
        <label class="rp-search">
          <Search :size="16" />
          <input v-model="search" type="search" placeholder="Rechercher un plat…" data-test="recipe-search" />
        </label>
        <select v-model="categoryId" class="rp-select" aria-label="Catégorie" data-test="recipe-category">
          <option value="">Toutes catégories</option>
          <option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option>
        </select>
      </div>

      <p v-if="menuLoading" class="rp-state" data-test="recipes-loading">Chargement du menu…</p>
      <p v-else-if="!menuLoaded" class="rp-state" data-test="recipes-menu-error">Impossible de charger le menu.</p>
      <p v-else-if="dishes.length === 0" class="rp-state" data-test="recipes-no-dish">Aucun plat trouvé.</p>
      <ul v-else class="rp-list">
        <li v-for="dish in dishes" :key="dish.id">
          <button
            type="button"
            class="rp-dish"
            :class="{ 'is-selected': dish.id === selectedId }"
            :aria-pressed="dish.id === selectedId"
            :data-test="`recipe-dish-${dish.id}`"
            @click="select(dish.id)"
          >
            <span class="rp-dish-name">
              <strong>{{ dish.name }}</strong>
              <small>{{ menuStore.categoryName(dish.category_id) }}</small>
            </span>
            <span class="rp-dish-meta">
              <strong>{{ ingredientsCountText(summaryOf(dish.id).count) }}</strong>
              <small v-if="summaryOf(dish.id).portions !== null" :class="`tone-${portionsTone(summaryOf(dish.id).portions)}`">
                {{ portionsText(summaryOf(dish.id).portions) }}
              </small>
            </span>
          </button>
        </li>
      </ul>
    </aside>

    <section class="rp-card rp-editor">
      <p v-if="!selectedDish" class="rp-state" data-test="recipe-empty">
        Sélectionnez un plat pour éditer sa fiche technique.
      </p>

      <template v-else>
        <header class="rp-editor-head">
          <div>
            <p class="rp-eyebrow">Fiche technique · 1 préparation</p>
            <h2>{{ selectedDish.name }}</h2>
          </div>
          <div class="rp-capacity" :class="`tone-${portionsTone(current.portions)}`" data-test="recipe-capacity">
            <span>Capacité du stock</span>
            <strong>{{ current.portions === null ? '—' : `${current.portions} prép.` }}</strong>
          </div>
        </header>
        <p v-if="current.limiting" class="rp-limiting" data-test="recipe-limiting">
          Ingrédient limitant : {{ current.limiting }}
        </p>

        <div class="rp-lines">
          <h3>Ingrédients déduits automatiquement en cuisine</h3>

          <p v-if="draft.length === 0" class="rp-none" data-test="recipe-no-lines">
            Aucun ingrédient lié à ce plat. Ajoutez-en un ci-dessous pour activer la déduction automatique quand la cuisine lance la commande.
          </p>

          <div v-for="line in draft" :key="line.ingredientId" class="rp-line" :data-test="`recipe-line-${line.ingredientId}`">
            <div class="rp-line-name">
              <strong>{{ ingredientName(line.ingredientId) }}</strong>
              <small>Stock : {{ stockText(line.ingredientId) }}</small>
            </div>
            <div class="rp-line-qty">
              <label :for="`rp-qty-${line.ingredientId}`">Qté / plat</label>
              <input
                :id="`rp-qty-${line.ingredientId}`"
                v-model="line.quantity"
                type="text"
                inputmode="decimal"
                :data-test="`recipe-qty-${line.ingredientId}`"
              />
              <span>{{ unitOf(line.ingredientId) }}</span>
            </div>
            <button
              type="button"
              class="rp-remove"
              :aria-label="`Retirer ${ingredientName(line.ingredientId)} de la recette`"
              :data-test="`recipe-remove-${line.ingredientId}`"
              @click="removeLine(line.ingredientId)"
            >
              <X :size="16" />
            </button>
          </div>
        </div>

        <p v-if="ingredients.length === 0" class="rp-hint" data-test="recipe-no-ingredients">
          Créez d’abord des ingrédients dans le tableau de bord du stock pour pouvoir les lier ici.
        </p>
        <div v-else-if="available.length > 0" class="rp-add">
          <p class="rp-eyebrow">Ajouter un ingrédient à cette recette</p>
          <div class="rp-add-row">
            <select v-model="newIngredientId" aria-label="Ingrédient à ajouter" data-test="recipe-add-ingredient">
              <option v-for="ingredient in available" :key="ingredient.id" :value="ingredient.id">
                {{ ingredient.name }} ({{ ingredient.unit }})
              </option>
            </select>
            <input
              v-model="newQuantity"
              type="text"
              inputmode="decimal"
              placeholder="Qté"
              aria-label="Quantité par plat"
              data-test="recipe-add-qty"
              @keyup.enter="addLine"
            />
            <button type="button" class="rp-btn" :disabled="!canAdd" data-test="recipe-add-button" @click="addLine">
              <Plus :size="14" />
              <span>Ajouter</span>
            </button>
          </div>
        </div>

        <footer class="rp-foot">
          <p v-if="error" class="rp-error" role="alert" data-test="recipe-error">{{ error }}</p>
          <p v-else-if="dirty" class="rp-note" data-test="recipe-dirty">Modifications non enregistrées.</p>
          <button type="button" class="rp-btn rp-btn--primary" :disabled="!dirty || saving" data-test="recipe-save" @click="save">
            Enregistrer la recette
          </button>
        </footer>
      </template>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Plus, Search, X } from '@lucide/vue'
import { useMenuStore } from '@/stores/menu'
import { useStockStore } from '@/stores/stock'
import { formatQty } from '@/utils/stockDisplay'
import {
  buildLines,
  capacity,
  draftFromRecipe,
  filterDishes,
  firstInvalidLine,
  ingredientsCountText,
  isValidQuantity,
  parseQuantity,
  portionsText,
  portionsTone,
  signature,
  unusedIngredients,
} from '@/utils/stockRecipes'

const menuStore = useMenuStore()
const stockStore = useStockStore()
const { items, categories, loading: menuLoading, loaded: menuLoaded } = storeToRefs(menuStore)
const { ingredients, recipes, savingRecipeIds } = storeToRefs(stockStore)

const search = ref('')
const categoryId = ref('')
const selectedId = ref(null)
const draft = ref([])
const baseline = ref('[]')
const error = ref('')
const newIngredientId = ref('')
const newQuantity = ref('')

const dishes = computed(() => filterDishes(items.value, { search: search.value, categoryId: categoryId.value }))
const selectedDish = computed(() => items.value.find((item) => item.id === selectedId.value) ?? null)
const saving = computed(() => savingRecipeIds.value.includes(selectedId.value))
const dirty = computed(() => signature(draft.value) !== baseline.value)
const available = computed(() => unusedIngredients(ingredients.value, draft.value))
const current = computed(() => capacity(draft.value, ingredients.value))
const canAdd = computed(() => newIngredientId.value !== '' && isValidQuantity(newQuantity.value))
const ingredientsById = computed(() => new Map(ingredients.value.map((ingredient) => [ingredient.id, ingredient])))

// État de chaque fiche enregistrée, pour la liste des plats
const summaries = computed(() => {
  const map = new Map()
  for (const recipe of recipes.value) {
    const lines = draftFromRecipe(recipe)
    map.set(recipe.menu_item_id, { count: lines.length, portions: capacity(lines, ingredients.value).portions })
  }
  return map
})
const summaryOf = (dishId) => summaries.value.get(dishId) ?? { count: 0, portions: null }

const ingredientName = (id) => ingredientsById.value.get(id)?.name ?? 'Ingrédient supprimé'
const unitOf = (id) => ingredientsById.value.get(id)?.unit ?? ''
const stockText = (id) => {
  const ingredient = ingredientsById.value.get(id)
  return ingredient ? `${formatQty(ingredient.quantity)} ${ingredient.unit}` : '—'
}

function loadDraft() {
  draft.value = draftFromRecipe(stockStore.recipeFor(selectedId.value))
  baseline.value = signature(draft.value)
  error.value = ''
}

function select(id) {
  if (id === selectedId.value) return
  if (dirty.value && !window.confirm('Abandonner les modifications non enregistrées de cette recette ?')) return
  selectedId.value = id
  loadDraft()
}

function addLine() {
  if (!canAdd.value) return
  draft.value.push({ ingredientId: newIngredientId.value, quantity: String(parseQuantity(newQuantity.value)) })
  newQuantity.value = ''
}

function removeLine(ingredientId) {
  draft.value = draft.value.filter((line) => line.ingredientId !== ingredientId)
}

// api.js affiche déjà les refus du serveur : la saisie est conservée pour être corrigée
async function save() {
  if (!selectedDish.value || saving.value || !dirty.value) return

  if (firstInvalidLine(draft.value)) {
    error.value = 'La quantité par plat doit être supérieure à 0.'
    return
  }

  error.value = ''
  const id = selectedId.value
  const ok = await stockStore.saveRecipe(id, buildLines(draft.value))
  if (ok && selectedId.value === id) loadDraft()
}

// Le premier plat est sélectionné dès que le menu est chargé
watch(
  items,
  (list) => {
    if (selectedId.value === null && list.length > 0) {
      selectedId.value = list[0].id
      loadDraft()
    }
  },
  { immediate: true },
)

// Les fiches arrivent après le menu : la saisie en cours n'est jamais écrasée
watch(recipes, () => {
  if (selectedId.value !== null && !dirty.value) loadDraft()
})

// L'ingrédient proposé pour l'ajout reste toujours un ingrédient encore disponible
watch(
  available,
  (list) => {
    if (!list.some((ingredient) => ingredient.id === newIngredientId.value)) {
      newIngredientId.value = list[0]?.id ?? ''
    }
  },
  { immediate: true },
)

watch(draft, () => { error.value = '' }, { deep: true })

onMounted(() => {
  menuStore.loadMenu()
  stockStore.loadRecipes()
  if (!stockStore.loaded) stockStore.loadIngredients()
})
</script>

<style scoped>
.rp { display: grid; grid-template-columns: minmax(280px, 5fr) minmax(0, 7fr); gap: 20px; align-items: start; }
.rp-card { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.rp-dishes { display: flex; flex-direction: column; gap: 12px; padding: 16px; }
.rp-card-head h2 { margin: 0; font-size: 14px; }
.rp-card-head p { margin: 4px 0 0; font-size: 11.5px; color: var(--text-muted); }
.rp-filters { display: flex; flex-direction: column; gap: 8px; }
.rp-search { display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 12px; box-sizing: border-box; border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); color: var(--text-muted); }
.rp-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: 13px; }
.rp-select { min-height: 38px; padding: 0 10px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); color: var(--text); font: inherit; font-size: 12.5px; }
.rp-state { margin: 0; padding: 32px 12px; text-align: center; font-size: 13px; color: var(--text-muted); }
.rp-list { list-style: none; margin: 0; padding: 0; max-height: 520px; overflow-y: auto; border: 1px solid var(--border); border-radius: 12px; }
.rp-list li + li { border-top: 1px solid var(--border); }
.rp-dish { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; text-align: left; cursor: pointer; border: 0; background: transparent; color: var(--text); font: inherit; }
.rp-dish:hover { background: var(--surface-2); }
.rp-dish.is-selected { background: var(--brand-soft); }
.rp-dish.is-selected .rp-dish-name strong { color: var(--brand-text); }
.rp-dish-name, .rp-dish-meta { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.rp-dish-meta { align-items: flex-end; flex-shrink: 0; text-align: right; }
.rp-dish strong { font-size: 12.5px; }
.rp-dish small { font-size: 11px; color: var(--text-muted); }
.tone-out { color: var(--danger); }
.tone-low { color: var(--warning, #d97706); }
.tone-ok { color: var(--success); }
.rp-dish small.tone-out, .rp-dish small.tone-low, .rp-dish small.tone-ok { font-weight: 700; }
.rp-editor { display: flex; flex-direction: column; gap: 16px; padding: 20px; }
.rp-editor-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding-bottom: 14px; border-bottom: 1px solid var(--border); }
.rp-editor-head h2 { margin: 2px 0 0; font-family: var(--font-serif); font-size: 20px; font-weight: 400; }
.rp-eyebrow { margin: 0; font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-muted); }
.rp-capacity { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; font-variant-numeric: tabular-nums; }
.rp-capacity span { font-size: 10.5px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-muted); }
.rp-capacity strong { font-size: 16px; }
.rp-capacity.tone-none strong { color: var(--text-muted); }
.rp-limiting { margin: -6px 0 0; font-size: 12px; color: var(--text-muted); }
.rp-lines { display: flex; flex-direction: column; gap: 10px; }
.rp-lines h3 { margin: 0; font-size: 13px; }
.rp-none, .rp-hint { margin: 0; padding: 16px; border: 1px dashed var(--border); border-radius: 12px; background: var(--surface-2); font-size: 12px; color: var(--text-muted); text-align: center; }
.rp-line { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); }
.rp-line-name { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.rp-line-name strong { font-size: 13px; }
.rp-line-name small { font-size: 11px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.rp-line-qty { display: flex; align-items: center; gap: 8px; font-size: 11.5px; color: var(--text-muted); }
.rp-line-qty input { width: 84px; min-height: 36px; padding: 0 10px; box-sizing: border-box; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; }
.rp-line-qty input:focus, .rp-add-row input:focus, .rp-add-row select:focus { outline: none; border-color: var(--brand-text); }
.rp-remove { width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text-muted); cursor: pointer; }
.rp-remove:hover { color: var(--danger); }
.rp-add { display: flex; flex-direction: column; gap: 8px; padding: 14px; border: 1px solid var(--border); border-radius: 12px; background: var(--bg); }
.rp-add-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.rp-add-row select { flex: 1; min-width: 160px; min-height: 40px; padding: 0 10px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--text); font: inherit; font-size: 12.5px; }
.rp-add-row input { width: 96px; min-height: 40px; padding: 0 10px; box-sizing: border-box; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; font-variant-numeric: tabular-nums; }
.rp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 0 16px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface-2); color: var(--text); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.rp-btn:hover:not(:disabled) { background: var(--bg); }
.rp-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.rp-btn--primary { border-color: var(--brand-button); background: var(--brand-button); color: var(--sidebar-text-active); }
.rp-btn--primary:hover:not(:disabled) { background: var(--brand-hover); }
.rp-foot { display: flex; align-items: center; justify-content: flex-end; gap: 12px; flex-wrap: wrap; padding-top: 12px; border-top: 1px solid var(--border); }
.rp-note, .rp-error { margin: 0 auto 0 0; font-size: 12px; }
.rp-note { color: var(--text-muted); }
.rp-error { font-weight: 600; color: var(--danger); }
@media (max-width: 1000px) {
  .rp { grid-template-columns: 1fr; }
  .rp-list { max-height: 300px; }
}
/* ── Téléphone ── */
@media (max-width: 720px) {
  .rp-editor { padding: 14px; }
  .rp-search { height: 44px; }
  .rp-search input { font-size: 16px; }
  .rp-select { min-height: 44px; font-size: 16px; }
  .rp-dish { min-height: 56px; }
  .rp-line { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'name remove' 'qty qty'; }
  .rp-line-name { grid-area: name; }
  .rp-line-qty { grid-area: qty; }
  .rp-remove { grid-area: remove; width: 44px; height: 44px; }
  .rp-line-qty input { flex: 1; min-height: 44px; font-size: 16px; }
  .rp-add-row select, .rp-add-row input { flex: 1 1 100%; min-height: 44px; font-size: 16px; }
  .rp-add-row .rp-btn { flex: 1 1 100%; min-height: 44px; }
  .rp-foot { flex-direction: column; align-items: stretch; }
  .rp-foot .rp-btn { min-height: 48px; }
}
</style>
