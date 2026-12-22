<template>
  <div class="stock-view">
    <header class="sv-header">
      <div>
        <div class="sv-title-row">
          <h1>Espace Stock</h1>
          <span class="sv-badge">Gérant &amp; Administrateur</span>
        </div>
        <p class="sv-sub">
          Inventaire de cuisine : stock de chaque ingrédient, seuils d’alerte, fiches techniques et ravitaillements.
          Le stock informe et alerte, il ne bloque jamais une commande.
        </p>
      </div>
      <button type="button" class="sv-new" data-test="new-ingredient" @click="openCreate">
        <Plus :size="16" />
        <span>Nouvel ingrédient</span>
      </button>
    </header>

    <nav class="sv-tabs" role="tablist" aria-label="Sections du stock">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        role="tab"
        class="sv-tab"
        :class="{ 'is-active': currentTab === tab.key }"
        :aria-selected="currentTab === tab.key"
        :data-test="`tab-${tab.key}`"
        @click="currentTab = tab.key"
      >
        {{ tab.label }}
        <span v-if="tab.badge > 0" class="sv-tab-badge" :data-test="`tab-${tab.key}-badge`">
          {{ tab.badge }} non lue{{ tab.badge > 1 ? 's' : '' }}
        </span>
      </button>
    </nav>

    <StockDashboard
      v-if="currentTab === 'dashboard'"
      :ingredients="ingredients"
      :loading="loading"
      :loaded="loaded"
      :busy-ids="busyIds"
      @create="openCreate"
      @edit="openEdit"
      @delete="onDelete"
      @restock="goToMovements('restock', $event)"
      @adjust="goToMovements('adjust', $event)"
    />

    <RecipesPanel v-else-if="currentTab === 'recipes'" />

    <MovementsPanel
      v-else-if="currentTab === 'movements'"
      :preset="movementPreset"
      @consumed="movementPreset = null"
    />

    <AlertsPanel v-else-if="currentTab === 'notifications'" @restock="goToMovements('restock', $event)" />

    <IngredientFormModal
      v-if="showForm"
      :ingredient="editing"
      :categories="categories"
      :units="STOCK_UNITS"
      :busy="modalBusy"
      @confirm="onSubmit"
      @cancel="closeForm"
    />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { Plus } from '@lucide/vue'
import StockDashboard from '@/components/stock/StockDashboard.vue'
import RecipesPanel from '@/components/stock/RecipesPanel.vue'
import MovementsPanel from '@/components/stock/MovementsPanel.vue'
import AlertsPanel from '@/components/stock/AlertsPanel.vue'
import IngredientFormModal from '@/components/stock/IngredientFormModal.vue'
import { useStockStore } from '@/stores/stock'
import { INGREDIENT_CATEGORIES, STOCK_UNITS } from '@/utils/stockDisplay'

const RELOAD_DELAY = 30000

const stockStore = useStockStore()
const { ingredients, loading, loaded, saving, busyIds, unreadCount } = storeToRefs(stockStore)

const tabs = computed(() => [
  { key: 'dashboard', label: 'Tableau de bord Stock' },
  { key: 'recipes', label: 'Gestion des recettes' },
  { key: 'movements', label: 'Ravitaillement et mouvements' },
  { key: 'notifications', label: 'Centre de notifications', badge: unreadCount.value },
])
const currentTab = ref('dashboard')
const movementPreset = ref(null)

const showForm = ref(false)
const editing = ref(null)

const categories = computed(() => [
  ...new Set([...INGREDIENT_CATEGORIES, ...ingredients.value.map((item) => item.category).filter(Boolean)]),
])

const modalBusy = computed(
  () => saving.value || (editing.value !== null && busyIds.value.includes(editing.value.id)),
)

function openCreate() {
  editing.value = null
  showForm.value = true
}

function openEdit(item) {
  editing.value = item
  showForm.value = true
}

function closeForm() {
  showForm.value = false
  editing.value = null
}

// Raccourci d'une ligne du tableau de bord ou d'une alerte : ouvre l'onglet avec l'ingrédient déjà choisi
function goToMovements(mode, item) {
  movementPreset.value = { ingredientId: item.id, mode }
  currentTab.value = 'movements'
}

// api.js affiche déjà les erreurs : la fenêtre reste ouverte pour corriger
async function onSubmit(fields) {
  const ok = editing.value
    ? await stockStore.updateIngredient(editing.value.id, fields)
    : await stockStore.createIngredient(fields)
  if (ok) closeForm()
}

async function onDelete(item) {
  const confirmed = window.confirm(
    `Supprimer « ${item.name} » du stock ?\n\nSon historique de mouvements est conservé, mais l’ingrédient est retiré des recettes.`,
  )
  if (!confirmed) return
  await stockStore.deleteIngredient(item.id)
}

let reloadTimer = null

onMounted(() => {
  stockStore.loadIngredients()
  // Rechargement toutes les 30 s : la cuisine déduit le stock pendant le service
  reloadTimer = setInterval(() => stockStore.loadIngredients(), RELOAD_DELAY)
})

onBeforeUnmount(() => clearInterval(reloadTimer))
</script>

<style scoped>
.stock-view { min-height: 100vh; padding: 24px 32px 40px; background: var(--bg); color: var(--text); font-family: var(--font-sans); }
.sv-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 20px; }
.sv-title-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.sv-title-row h1 { margin: 0; font-family: var(--font-serif); font-size: 30px; font-weight: 400; }
.sv-badge { padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 600; background: var(--brand-soft); color: var(--brand-text); }
.sv-sub { margin: 6px 0 0; max-width: 680px; font-size: 12px; color: var(--text-muted); }
.sv-new { display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; cursor: pointer; border: 0; border-radius: 12px; background: var(--brand-button); color: var(--sidebar-text-active); font: inherit; font-size: 12px; font-weight: 600; }
.sv-new:hover { background: var(--brand-hover); }
.sv-tabs { display: flex; gap: 4px; margin-bottom: 20px; padding-bottom: 12px; border-bottom: 1px solid var(--border); overflow-x: auto; }
.sv-tab { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 0 14px; border: 0; border-radius: 8px; background: transparent; cursor: pointer; color: var(--text-muted); font: inherit; font-size: 12.5px; font-weight: 600; white-space: nowrap; }
.sv-tab:hover { color: var(--text); background: var(--surface-2); }
.sv-tab.is-active { color: var(--brand-text); background: var(--brand-soft); }
.sv-tab-badge { padding: 1px 7px; border-radius: 999px; font-size: 10.5px; font-weight: 700; color: #fff; background: var(--danger); font-variant-numeric: tabular-nums; }
@media (max-width: 900px) {
  .stock-view { padding: 20px 16px 32px; }
}
/* ── Téléphone ── */
@media (max-width: 720px) {
  .stock-view { padding: 12px 12px 32px; }
  .sv-title-row h1 { font-size: 24px; }
  .sv-new { width: 100%; justify-content: center; height: 44px; }
  .sv-tab { min-height: 44px; }
}
</style>
