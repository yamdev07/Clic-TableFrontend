<template>
  <div class="sd">
    <div class="sd-kpis">
      <button
        v-for="card in kpis"
        :key="card.key"
        type="button"
        class="sd-kpi"
        :class="[`tone-${card.tone}`, { 'is-active': status === card.filter }]"
        :aria-pressed="status === card.filter"
        :data-test="`kpi-${card.key}`"
        @click="status = card.filter"
      >
        <span class="sd-kpi-label">{{ card.label }}</span>
        <strong class="sd-kpi-value">{{ card.value }}</strong>
        <small>{{ card.hint }}</small>
      </button>
    </div>

    <section class="sd-filters">
      <div class="sd-chips">
        <button
          v-for="filter in FILTERS"
          :key="filter.key"
          type="button"
          class="sd-chip"
          :class="{ 'is-active': status === filter.key }"
          :aria-pressed="status === filter.key"
          :data-test="`chip-${filter.key}`"
          @click="status = filter.key"
        >
          {{ filter.label }} ({{ counts[filter.key] }})
        </button>
      </div>
      <div class="sd-search-row">
        <select v-model="category" class="sd-select" aria-label="Catégorie" data-test="category-filter">
          <option value="">Toutes catégories</option>
          <option v-for="name in categories" :key="name" :value="name">{{ name }}</option>
        </select>
        <label class="sd-search">
          <Search :size="16" />
          <input v-model="search" type="search" placeholder="Rechercher ingrédient, fournisseur…" data-test="search" />
        </label>
      </div>
    </section>

    <div v-if="loading" class="sd-skeletons" aria-busy="true">
      <div v-for="n in 4" :key="n" class="sk sk-big sk-full"></div>
    </div>

    <p v-else-if="!loaded" class="sd-state" data-test="load-error">
      Impossible de charger le stock. Nouvel essai automatique dans quelques secondes.
    </p>

    <div v-else-if="ingredients.length === 0" class="sd-state" data-test="empty-stock">
      <p>Aucun ingrédient enregistré.</p>
      <p class="sd-state-sub">
        Ajoutez vos premiers ingrédients (riz, huile, poulet…), puis liez-les à vos plats pour activer la déduction automatique en cuisine.
      </p>
      <button type="button" class="sd-btn sd-btn--primary" data-test="empty-create" @click="emit('create')">
        Ajouter un ingrédient
      </button>
    </div>

    <div v-else-if="rows.length === 0" class="sd-state" data-test="no-match">
      <p>Aucun ingrédient ne correspond à ces filtres.</p>
      <button v-if="filtersActive" type="button" class="sd-btn" data-test="show-all" @click="resetFilters">
        Tout afficher
      </button>
    </div>

    <div v-else class="sd-list">
      <div class="sd-head" aria-hidden="true">
        <span>Ingrédient</span>
        <span>Stock &amp; seuil</span>
        <span>Statut</span>
        <span>Préparations restantes</span>
        <span class="sd-head-actions">Actions</span>
      </div>

      <article
        v-for="item in rows"
        :key="item.id"
        class="sd-row"
        :class="`is-${item.status}`"
        data-test="ingredient-row"
      >
        <div class="sd-name">
          <strong>{{ item.name }}</strong>
          <small>
            {{ item.category || 'Ingrédient cuisine' }}<template v-if="item.preferred_supplier"> · {{ item.preferred_supplier }}</template>
          </small>
        </div>

        <div class="sd-stock">
          <div class="sd-qty">
            <strong>{{ formatQty(item.quantity) }} {{ item.unit }}</strong>
            <small>Seuil : {{ formatQty(item.min_threshold) }} {{ item.unit }}</small>
          </div>
          <div class="sd-bar" aria-hidden="true"><span :style="{ width: `${fillPercent(item)}%` }"></span></div>
        </div>

        <span class="sd-pill" :data-status="item.status" data-test="status-pill">{{ statusLabel(item.status) }}</span>

        <div class="sd-preps">
          <strong>{{ preparationsLabel(item) }}</strong>
          <small v-if="linkedRecipesLabel(item)">{{ linkedRecipesLabel(item) }}</small>
        </div>

         <div class="sd-actions">
          <button type="button" class="sd-btn sd-btn--primary" :data-test="`restock-${item.id}`" @click="emit('restock', item)">
            Ravitailler
          </button>
          <button type="button" class="sd-btn" :data-test="`adjust-${item.id}`" @click="emit('adjust', item)">
            Ajuster
          </button>
          <button type="button" class="sd-btn" :disabled="isBusy(item.id)" :data-test="`edit-${item.id}`" @click="emit('edit', item)">
            Modifier
          </button>
          <button type="button" class="sd-btn sd-btn--danger" :disabled="isBusy(item.id)" :data-test="`delete-${item.id}`" @click="emit('delete', item)">
            Supprimer
          </button>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { Search } from '@lucide/vue'
import {
  FILTERS,
  categoriesOf,
  fillPercent,
  filterIngredients,
  formatQty,
  hasActiveFilters,
  linkedRecipesLabel,
  preparationsLabel,
  statusCounts,
  statusLabel,
} from '@/utils/stockDisplay'

const props = defineProps({
  ingredients: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  loaded: { type: Boolean, default: false },
  busyIds: { type: Array, default: () => [] },
})
const emit = defineEmits(['create', 'edit', 'delete', 'restock', 'adjust'])

const status = ref('all')
const category = ref('')
const search = ref('')

const counts = computed(() => statusCounts(props.ingredients))
const categories = computed(() => categoriesOf(props.ingredients))
const rows = computed(() =>
  filterIngredients(props.ingredients, { status: status.value, category: category.value, search: search.value }),
)
const filtersActive = computed(() =>
  hasActiveFilters({ status: status.value, category: category.value, search: search.value }),
)

const kpis = computed(() => [
  { key: 'total', filter: 'all', tone: 'brand', label: 'Total ingrédients', value: counts.value.all, hint: `${counts.value.ok} en stock suffisant` },
  { key: 'low', filter: 'low', tone: 'warning', label: 'En alerte (stock bas)', value: counts.value.low, hint: 'À ou sous le seuil d’alerte' },
  { key: 'out', filter: 'out', tone: 'danger', label: 'En rupture (0)', value: counts.value.out, hint: 'Ravitaillement requis' },
  { key: 'ok', filter: 'ok', tone: 'success', label: 'Stock suffisant', value: counts.value.ok, hint: 'Au-dessus du seuil' },
])

const isBusy = (id) => props.busyIds.includes(id)

function resetFilters() {
  status.value = 'all'
  category.value = ''
  search.value = ''
}
</script>

<style scoped>
.sd { display: flex; flex-direction: column; gap: 18px; }
.sd-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.sd-kpi { display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; text-align: left; cursor: pointer; font: inherit; color: var(--text); background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.sd-kpi:hover { background: var(--surface-2); }
.sd-kpi.is-active { border-color: var(--brand-text); box-shadow: 0 0 0 2px color-mix(in srgb, var(--brand-text) 18%, transparent); }
.sd-kpi-label { font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-muted); }
.sd-kpi-value { font-size: 28px; font-variant-numeric: tabular-nums; }
.sd-kpi small { font-size: 11px; color: var(--text-muted); }
.sd-kpi.tone-warning .sd-kpi-value { color: var(--warning, #d97706); }
.sd-kpi.tone-danger .sd-kpi-value { color: var(--danger); }
.sd-kpi.tone-success .sd-kpi-value { color: var(--success); }
.sd-filters { display: flex; flex-direction: column; gap: 12px; padding: 14px 16px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.sd-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.sd-chip { min-height: 36px; padding: 0 12px; border-radius: 10px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; color: var(--text-muted); background: var(--surface-2); border: 1px solid var(--border); }
.sd-chip:hover { color: var(--text); }
.sd-chip.is-active { color: #fff; background: var(--brand-button); border-color: var(--brand-button); }
.sd-search-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.sd-select { min-height: 38px; padding: 0 10px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); color: var(--text); font: inherit; font-size: 12.5px; }
.sd-search { flex: 1; min-width: 220px; display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 12px; box-sizing: border-box; border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); color: var(--text-muted); }
.sd-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: 13px; }
.sd-skeletons { display: grid; gap: 12px; }
.sd-state { display: flex; flex-direction: column; align-items: center; gap: 8px; margin: 0; padding: 44px 16px; text-align: center; font-size: 13px; color: var(--text-muted); background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.sd-state p { margin: 0; }
.sd-state-sub { max-width: 440px; font-size: 12px; }
.sd-list { overflow: hidden; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.sd-head, .sd-row { display: grid; grid-template-columns: minmax(170px, 1.4fr) minmax(200px, 1.4fr) 110px minmax(130px, 1fr) auto; align-items: center; gap: 16px; padding: 12px 18px; }
.sd-head { background: var(--surface-2); border-bottom: 1px solid var(--border); font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-muted); }
.sd-head-actions { text-align: right; }
.sd-row { border-bottom: 1px solid var(--border); font-size: 12.5px; }
.sd-row:last-child { border-bottom: 0; }
.sd-row:hover { background: var(--surface-2); }
.sd-name, .sd-preps, .sd-qty { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.sd-name strong { font-size: 14px; }
.sd-name small, .sd-preps small, .sd-qty small { font-size: 11px; color: var(--text-muted); }
.sd-qty { flex-direction: row; align-items: baseline; justify-content: space-between; gap: 8px; font-variant-numeric: tabular-nums; }
.sd-qty strong { font-size: 13.5px; }
.sd-bar { height: 8px; margin-top: 6px; overflow: hidden; border-radius: 999px; background: var(--bg); border: 1px solid var(--border); }
.sd-bar span { display: block; height: 100%; border-radius: 999px; background: var(--success); }
.is-low .sd-bar span { background: var(--warning, #d97706); }
.is-out .sd-bar span { background: var(--danger); }
.sd-pill { justify-self: start; padding: 4px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; color: var(--success); background: color-mix(in srgb, var(--success) 12%, transparent); border: 1px solid color-mix(in srgb, var(--success) 28%, transparent); }
.sd-pill[data-status='low'] { color: var(--warning, #d97706); background: color-mix(in srgb, var(--warning, #d97706) 14%, transparent); border-color: color-mix(in srgb, var(--warning, #d97706) 32%, transparent); }
.sd-pill[data-status='out'] { color: var(--danger); background: color-mix(in srgb, var(--danger) 12%, transparent); border-color: color-mix(in srgb, var(--danger) 30%, transparent); }
.sd-preps { font-variant-numeric: tabular-nums; }
.sd-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.sd-btn { min-height: 34px; padding: 0 12px; border-radius: 10px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; color: var(--text); background: var(--surface-2); border: 1px solid var(--border); }
.sd-btn:hover:not(:disabled) { background: var(--bg); }
.sd-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.sd-btn--primary { color: var(--sidebar-text-active); background: var(--brand-button); border-color: var(--brand-button); }
.sd-btn--primary:hover:not(:disabled) { background: var(--brand-hover); }
.sd-btn--danger { color: var(--danger); }
@media (max-width: 1100px) {
  .sd-head { display: none; }
  .sd-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'name pill' 'stock stock' 'preps preps' 'actions actions'; gap: 10px 12px; padding: 14px 16px; }
  .sd-name { grid-area: name; }
  .sd-pill { grid-area: pill; justify-self: end; }
  .sd-stock { grid-area: stock; }
  .sd-preps { grid-area: preps; }
  .sd-actions { grid-area: actions; justify-content: stretch; }
  .sd-actions .sd-btn { flex: 1; }
}
/* ── Téléphone ── */
@media (max-width: 720px) {
  .sd-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .sd-kpi-value { font-size: 24px; }
  .sd-chips { flex-wrap: nowrap; overflow-x: auto; }
  .sd-chip { min-height: 44px; white-space: nowrap; flex-shrink: 0; }
  .sd-select { width: 100%; min-height: 44px; font-size: 16px; }
  .sd-search { min-width: 0; width: 100%; height: 44px; }
  .sd-search input { font-size: 16px; }
  .sd-btn { min-height: 44px; }
}
</style>
