<template>
  <div class="mp" data-test="movements-panel">
    <div class="mp-forms">
      <form ref="restockCard" class="mp-card" novalidate data-test="restock-form" @submit.prevent="submitRestock">
        <header class="mp-head">
          <h2>Enregistrer un ravitaillement</h2>
          <p>Remonte le stock et lève l’alerte quand le seuil est dépassé.</p>
        </header>

        <p v-if="ingredients.length === 0" class="mp-hint" data-test="restock-no-ingredients">
          Ajoutez d’abord un ingrédient pour enregistrer un ravitaillement.
        </p>

        <template v-else>
          <div class="mp-field">
            <label for="mp-restock-ingredient">Ingrédient à ravitailler</label>
            <select id="mp-restock-ingredient" v-model="restock.ingredientId" data-test="restock-ingredient">
              <option v-for="item in ingredients" :key="item.id" :value="item.id">{{ optionLabel(item) }}</option>
            </select>
          </div>

          <div class="mp-grid">
            <div class="mp-field">
              <label for="mp-restock-quantity">Quantité ajoutée ({{ restockIngredient?.unit || 'unité' }})</label>
              <input id="mp-restock-quantity" v-model="restock.quantity" type="text" inputmode="decimal" placeholder="Ex : 10" data-test="restock-quantity" />
            </div>
            <div class="mp-field">
              <label for="mp-restock-date">Date d’entrée</label>
              <input id="mp-restock-date" v-model="restock.date" type="date" :max="today" data-test="restock-date" />
            </div>
          </div>

          <div class="mp-grid">
            <div class="mp-field">
              <label for="mp-restock-supplier">Fournisseur (facultatif)</label>
              <input id="mp-restock-supplier" v-model="restock.supplier" type="text" maxlength="100" placeholder="Ex : Sodigros Abidjan" data-test="restock-supplier" />
            </div>
            <div class="mp-field">
              <label for="mp-restock-note">Note ou bon de livraison (facultatif)</label>
              <input id="mp-restock-note" v-model="restock.note" type="text" maxlength="255" placeholder="Ex : BL-204 vérifié" data-test="restock-note" />
            </div>
          </div>

          <p v-if="restockResult" class="mp-preview mp-preview--ok" data-test="restock-preview">
            <strong>Nouveau stock : {{ formatQty(restockResult.after) }} {{ restockResult.unit }}</strong>
            <span>{{ restockResult.aboveThreshold ? 'Repasse au-dessus du seuil d’alerte' : 'Reste sous le seuil d’alerte' }}</span>
          </p>
          <p v-if="restockDateError" class="mp-error" role="alert" data-test="restock-error">{{ restockDateError }}</p>

          <button type="submit" class="mp-btn mp-btn--primary" :disabled="!canRestock" data-test="restock-submit">
            Valider l’entrée de stock
          </button>
        </template>
      </form>

      <form ref="adjustCard" class="mp-card" novalidate data-test="adjust-form" @submit.prevent="submitAdjust">
        <header class="mp-head">
          <h2>Ajustement manuel d’inventaire</h2>
          <p>Déclarez une perte, une casse, une péremption ou une correction du stock.</p>
        </header>

        <p v-if="ingredients.length === 0" class="mp-hint" data-test="adjust-no-ingredients">
          Aucun ingrédient disponible pour un ajustement.
        </p>

        <template v-else>
          <div class="mp-field">
            <label for="mp-adjust-ingredient">Ingrédient concerné</label>
            <select id="mp-adjust-ingredient" v-model="adjust.ingredientId" data-test="adjust-ingredient">
              <option v-for="item in ingredients" :key="item.id" :value="item.id">{{ optionLabel(item) }}</option>
            </select>
          </div>

          <div class="mp-direction" role="group" aria-label="Sens du mouvement">
            <button type="button" class="mp-dir mp-dir--remove" :class="{ 'is-active': adjust.direction === 'remove' }" :aria-pressed="adjust.direction === 'remove'" data-test="adjust-remove" @click="adjust.direction = 'remove'">
              Sortie ou perte (−)
            </button>
            <button type="button" class="mp-dir mp-dir--add" :class="{ 'is-active': adjust.direction === 'add' }" :aria-pressed="adjust.direction === 'add'" data-test="adjust-add" @click="adjust.direction = 'add'">
              Correction positive (+)
            </button>
          </div>

          <div class="mp-grid">
            <div class="mp-field">
              <label for="mp-adjust-quantity">Quantité ({{ adjustIngredient?.unit || 'unité' }})</label>
              <input id="mp-adjust-quantity" v-model="adjust.quantity" type="text" inputmode="decimal" placeholder="Ex : 1,5" data-test="adjust-quantity" />
            </div>
            <div class="mp-field">
              <label for="mp-adjust-reason">Motif</label>
              <select id="mp-adjust-reason" v-model="adjust.reason" data-test="adjust-reason">
                <option v-for="reason in ADJUSTMENT_REASONS" :key="reason" :value="reason">{{ reason }}</option>
              </select>
            </div>
          </div>

          <div class="mp-grid">
            <div class="mp-field">
              <label for="mp-adjust-date">Date</label>
              <input id="mp-adjust-date" v-model="adjust.date" type="date" :max="today" data-test="adjust-date" />
            </div>
            <div class="mp-field">
              <label for="mp-adjust-note">Précision (facultatif)</label>
              <input id="mp-adjust-note" v-model="adjust.note" type="text" maxlength="255" placeholder="Ex : bidon renversé" data-test="adjust-note" />
            </div>
          </div>

          <p v-if="adjustEmpty" class="mp-error" role="alert" data-test="adjust-empty">
            Le stock de cet ingrédient est déjà à 0 : un retrait est impossible.
          </p>
          <p v-else-if="adjustResult" class="mp-preview" data-test="adjust-preview">
            <strong>Stock estimé après ajustement : {{ formatQty(adjustResult.after) }} {{ adjustResult.unit }}</strong>
            <span v-if="adjustResult.capped">Le retrait dépasse le stock : il sera limité à 0.</span>
          </p>
          <p v-if="adjustDateError" class="mp-error" role="alert" data-test="adjust-error">{{ adjustDateError }}</p>

          <button type="submit" class="mp-btn" :disabled="!canAdjust" data-test="adjust-submit">
            Enregistrer l’ajustement
          </button>
        </template>
      </form>
    </div>

    <section class="mp-card mp-history">
      <header class="mp-history-head">
        <div>
          <h2>Historique des mouvements ({{ movementsMeta.total }})</h2>
          <p>Ravitaillements, sorties automatiques de la cuisine et ajustements.</p>
        </div>
        <div class="mp-controls">
          <div class="mp-chips">
            <button
              v-for="filter in MOVEMENT_FILTERS"
              :key="filter.key"
              type="button"
              class="mp-chip"
              :class="{ 'is-active': type === filter.key }"
              :aria-pressed="type === filter.key"
              :data-test="`movement-filter-${filter.key || 'all'}`"
              @click="selectType(filter.key)"
            >
              {{ filter.label }}
            </button>
          </div>
          <label class="mp-search">
            <Search :size="16" />
            <input v-model="search" type="search" placeholder="Filtrer…" data-test="movement-search" @input="onSearchInput" />
          </label>
        </div>
      </header>

      <p v-if="movementsLoading && !movementsLoaded" class="mp-state" data-test="movements-loading">Chargement de l’historique…</p>
      <p v-else-if="!movementsLoaded" class="mp-state" data-test="movements-error">Impossible de charger l’historique.</p>
      <p v-else-if="rows.length === 0" class="mp-state" data-test="movements-empty">Aucun mouvement enregistré pour ces critères.</p>

      <ul v-else class="mp-list">
        <li v-for="row in rows" :key="row.id" class="mp-row" data-test="movement-row">
          <span class="mp-ico" :class="`tone-${row.tone}`" aria-hidden="true">{{ row.icon }}</span>
          <div class="mp-row-body">
            <div class="mp-row-title">
              <strong>{{ row.name }}</strong>
              <span class="mp-label">{{ row.label }}</span>
              <code v-if="row.orderNumber">{{ row.orderNumber }}</code>
            </div>
            <p class="mp-row-meta">
              {{ row.time }} · Par {{ row.by }}<template v-if="row.supplier"> · Fournisseur : {{ row.supplier }}</template><template v-if="row.note"> · {{ row.note }}</template>
            </p>
          </div>
          <div class="mp-row-qty">
            <strong :class="`delta-${row.deltaTone}`">{{ row.deltaText }}</strong>
            <small>{{ row.rangeText }}</small>
          </div>
        </li>
      </ul>

      <div v-if="movementsMeta.last_page > 1" class="mp-pager">
        <button type="button" :disabled="movementsMeta.current_page <= 1" aria-label="Page précédente" data-test="movements-prev" @click="goToPage(movementsMeta.current_page - 1)">←</button>
        <span data-test="movements-page">
          Page {{ movementsMeta.current_page }} / {{ movementsMeta.last_page }}
          <small>({{ pageLabel(movementsMeta) }})</small>
        </span>
        <button type="button" :disabled="movementsMeta.current_page >= movementsMeta.last_page" aria-label="Page suivante" data-test="movements-next" @click="goToPage(movementsMeta.current_page + 1)">→</button>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Search } from '@lucide/vue'
import { useStockStore } from '@/stores/stock'
import { formatQty } from '@/utils/stockDisplay'
import { isValidQuantity, parseQuantity } from '@/utils/stockRecipes'
import {
  ADJUSTMENT_REASONS,
  MOVEMENT_FILTERS,
  adjustPreview,
  isFutureDate,
  movementRow,
  pageLabel,
  restockPreview,
  todayInRestaurant,
} from '@/utils/stockMovements'

// preset : { ingredientId, mode: 'restock' | 'adjust' } quand on arrive depuis une ligne du tableau de bord
const props = defineProps({ preset: { type: Object, default: null } })
const emit = defineEmits(['consumed'])

const SEARCH_DELAY = 400
const FUTURE_DATE = 'La date ne peut pas être dans le futur.'

const stockStore = useStockStore()
const { ingredients, movements, movementsMeta, movementsLoading, movementsLoaded, savingMovement } = storeToRefs(stockStore)

const today = todayInRestaurant()
const restockCard = ref(null)
const adjustCard = ref(null)
const type = ref('')
const search = ref('')

const restock = reactive({ ingredientId: '', quantity: '', date: today, supplier: '', note: '' })
const adjust = reactive({ ingredientId: '', direction: 'remove', quantity: '', reason: ADJUSTMENT_REASONS[0], date: today, note: '' })

const ingredientsById = computed(() => new Map(ingredients.value.map((item) => [item.id, item])))
const restockIngredient = computed(() => ingredientsById.value.get(restock.ingredientId) ?? null)
const adjustIngredient = computed(() => ingredientsById.value.get(adjust.ingredientId) ?? null)

const restockResult = computed(() => restockPreview(restockIngredient.value, restock.quantity))
const adjustResult = computed(() => adjustPreview(adjustIngredient.value, adjust.direction, adjust.quantity))
const restockDateError = computed(() => (isFutureDate(restock.date, today) ? FUTURE_DATE : ''))
const adjustDateError = computed(() => (isFutureDate(adjust.date, today) ? FUTURE_DATE : ''))
const adjustEmpty = computed(
  () => adjust.direction === 'remove' && adjustIngredient.value !== null && Number(adjustIngredient.value.quantity) <= 0,
)

const canRestock = computed(
  () => restockIngredient.value !== null && isValidQuantity(restock.quantity) && !restockDateError.value && !savingMovement.value,
)
const canAdjust = computed(
  () =>
    adjustIngredient.value !== null &&
    isValidQuantity(adjust.quantity) &&
    !adjustDateError.value &&
    !adjustEmpty.value &&
    !savingMovement.value,
)

const rows = computed(() => movements.value.map(movementRow))

function optionLabel(item) {
  const tag = item.status === 'out' ? ' [RUPTURE]' : item.status === 'low' ? ' [STOCK BAS]' : ''
  return `${item.name} — ${formatQty(item.quantity)} ${item.unit}${tag}`
}

async function submitRestock() {
  if (!canRestock.value) return
  const ok = await stockStore.restockIngredient(restock.ingredientId, {
    quantity: parseQuantity(restock.quantity),
    date: restock.date || null,
    supplier: restock.supplier.trim() || null,
    note: restock.note.trim() || null,
  })
  if (ok) {
    restock.quantity = ''
    restock.note = ''
  }
}

async function submitAdjust() {
  if (!canAdjust.value) return
  const ok = await stockStore.adjustIngredient(adjust.ingredientId, {
    direction: adjust.direction,
    quantity: parseQuantity(adjust.quantity),
    reason: adjust.reason,
    date: adjust.date || null,
    note: adjust.note.trim() || null,
  })
  if (ok) {
    adjust.quantity = ''
    adjust.note = ''
  }
}

function selectType(key) {
  type.value = key
  stockStore.loadMovements({ type: key, page: 1 })
}

let searchTimer = null

function onSearchInput(event) {
  search.value = event.target.value
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => stockStore.loadMovements({ search: search.value.trim(), page: 1 }), SEARCH_DELAY)
}

const goToPage = (page) => stockStore.loadMovements({ page })

// Ingrédient proposé par défaut : le premier à racheter pour le ravitaillement, le premier de la liste pour l'ajustement.
// Sans effet tant que la liste est vide : un choix venu du tableau de bord est conservé.
watch(
  ingredients,
  (list) => {
    if (list.length === 0) return
    if (!list.some((item) => item.id === restock.ingredientId)) {
      restock.ingredientId = (list.find((item) => item.status !== 'ok') ?? list[0]).id
    }
    if (!list.some((item) => item.id === adjust.ingredientId)) {
      adjust.ingredientId = list[0].id
    }
  },
  { immediate: true },
)

// Le fournisseur habituel est proposé à chaque changement d'ingrédient (jamais écrasé par un rechargement)
watch(
  () => restock.ingredientId,
  (id) => {
    restock.supplier = ingredientsById.value.get(id)?.preferred_supplier ?? ''
  },
  { immediate: true },
)

const scrollTo = (target) =>
  nextTick(() => {
    target.value?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  })

watch(
  () => props.preset,
  (preset) => {
    if (!preset) return
    if (preset.mode === 'adjust') {
      adjust.ingredientId = preset.ingredientId
      adjust.quantity = ''
      scrollTo(adjustCard)
    } else {
      restock.ingredientId = preset.ingredientId
      restock.quantity = ''
      scrollTo(restockCard)
    }
    emit('consumed')
  },
  { immediate: true },
)

onMounted(() => {
  stockStore.loadMovements({ type: '', search: '', page: 1 })
  if (!stockStore.loaded) stockStore.loadIngredients()
})

onBeforeUnmount(() => clearTimeout(searchTimer))
</script>

<style scoped>
.mp { display: flex; flex-direction: column; gap: 20px; }
.mp-forms { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; align-items: start; }
.mp-card { display: flex; flex-direction: column; gap: 14px; padding: 18px 20px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.mp-head h2, .mp-history-head h2 { margin: 0; font-size: 14px; }
.mp-head p, .mp-history-head p { margin: 4px 0 0; font-size: 11.5px; color: var(--text-muted); }
.mp-hint { margin: 0; padding: 16px; border: 1px dashed var(--border); border-radius: 12px; background: var(--surface-2); font-size: 12px; color: var(--text-muted); text-align: center; }
.mp-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.mp-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.mp-field label { font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-muted); }
.mp-field input, .mp-field select { min-height: 40px; padding: 8px 11px; box-sizing: border-box; border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); color: var(--text); font: inherit; font-size: 13px; outline: none; }
.mp-field input:focus, .mp-field select:focus { border-color: var(--brand-text); }
.mp-direction { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.mp-dir { min-height: 40px; padding: 0 10px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface-2); color: var(--text-muted); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.mp-dir.is-active.mp-dir--remove { color: #fff; background: var(--danger); border-color: var(--danger); }
.mp-dir.is-active.mp-dir--add { color: #fff; background: var(--success); border-color: var(--success); }
.mp-preview { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; margin: 0; padding: 10px 12px; border-radius: 12px; background: var(--surface-2); border: 1px solid var(--border); font-size: 12.5px; font-variant-numeric: tabular-nums; }
.mp-preview span { font-size: 11.5px; color: var(--text-muted); }
.mp-preview--ok { background: color-mix(in srgb, var(--success) 10%, transparent); border-color: color-mix(in srgb, var(--success) 28%, transparent); }
.mp-error { margin: 0; padding: 10px 12px; border-radius: 12px; font-size: 12.5px; font-weight: 600; color: var(--danger); background: color-mix(in srgb, var(--danger) 10%, transparent); border: 1px solid color-mix(in srgb, var(--danger) 30%, transparent); }
.mp-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 42px; padding: 0 16px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface-2); color: var(--text); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.mp-btn:hover:not(:disabled) { background: var(--bg); }
.mp-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.mp-btn--primary { border-color: var(--brand-button); background: var(--brand-button); color: var(--sidebar-text-active); }
.mp-btn--primary:hover:not(:disabled) { background: var(--brand-hover); }
.mp-history { gap: 0; padding: 0; overflow: hidden; }
.mp-history-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 16px 20px; border-bottom: 1px solid var(--border); }
.mp-controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.mp-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.mp-chip { min-height: 34px; padding: 0 12px; border-radius: 10px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; color: var(--text-muted); background: var(--surface-2); border: 1px solid var(--border); }
.mp-chip:hover { color: var(--text); }
.mp-chip.is-active { color: #fff; background: var(--brand-button); border-color: var(--brand-button); }
.mp-search { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 10px; box-sizing: border-box; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); color: var(--text-muted); }
.mp-search input { width: 150px; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: 12.5px; }
.mp-state { margin: 0; padding: 40px 16px; text-align: center; font-size: 13px; color: var(--text-muted); }
.mp-list { list-style: none; margin: 0; padding: 0; }
.mp-row { display: flex; align-items: center; gap: 12px; padding: 12px 20px; border-bottom: 1px solid var(--border); }
.mp-row:last-child { border-bottom: 0; }
.mp-row:hover { background: var(--surface-2); }
.mp-ico { width: 36px; height: 36px; display: grid; place-items: center; flex-shrink: 0; border-radius: 12px; font-size: 16px; background: var(--surface-2); border: 1px solid var(--border); }
.mp-row-body { flex: 1; min-width: 0; }
.mp-row-title { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px; }
.mp-label { font-size: 11.5px; font-weight: 600; color: var(--text-muted); }
.mp-row-title code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; font-weight: 700; color: var(--brand-text); overflow-wrap: anywhere; }
.mp-row-meta { margin: 2px 0 0; font-size: 11.5px; color: var(--text-muted); }
.mp-row-qty { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; flex-shrink: 0; font-variant-numeric: tabular-nums; }
.mp-row-qty strong { font-size: 14px; }
.mp-row-qty small { font-size: 11px; color: var(--text-muted); }
.delta-plus { color: var(--success); }
.delta-minus { color: var(--danger); }
.mp-pager { display: flex; align-items: center; justify-content: center; gap: 16px; padding: 14px; border-top: 1px solid var(--border); font-size: 13px; color: var(--text-muted); }
.mp-pager button { width: 34px; height: 34px; border-radius: 8px; cursor: pointer; background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.mp-pager button:disabled { opacity: 0.35; cursor: not-allowed; }
.mp-pager small { margin-left: 6px; }
@media (max-width: 1000px) {
  .mp-forms { grid-template-columns: 1fr; }
}
/* ── Téléphone ── */
@media (max-width: 720px) {
  .mp-card { padding: 14px; }
  .mp-grid { grid-template-columns: 1fr; }
  .mp-field input, .mp-field select { min-height: 44px; font-size: 16px; }
  .mp-dir, .mp-btn { min-height: 48px; }
  .mp-history-head { padding: 14px; }
  .mp-controls { width: 100%; flex-direction: column; align-items: stretch; }
  .mp-chips { flex-wrap: nowrap; overflow-x: auto; }
  .mp-chip { min-height: 44px; white-space: nowrap; flex-shrink: 0; }
  .mp-search { width: 100%; height: 44px; }
  .mp-search input { width: 100%; font-size: 16px; }
  .mp-row { flex-wrap: wrap; padding: 12px 14px; }
  .mp-row-qty { width: 100%; flex-direction: row; align-items: baseline; justify-content: space-between; padding-left: 48px; }
  .mp-pager button { width: 44px; height: 44px; }
}
</style>
