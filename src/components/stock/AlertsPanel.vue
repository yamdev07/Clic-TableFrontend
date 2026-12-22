<template>
  <div class="ap" data-test="alerts-panel">
    <section class="ap-card ap-head">
      <div>
        <h2>Alertes de ravitaillement · Gérant et Administrateur</h2>
        <p>Créées automatiquement dès qu’un ingrédient atteint ou passe sous son seuil minimum.</p>
      </div>
      <div class="ap-controls">
        <div class="ap-chips">
          <button
            v-for="filter in ALERT_FILTERS"
            :key="filter.key"
            type="button"
            class="ap-chip"
            :class="{ 'is-active': alertsFilter === filter.key }"
            :aria-pressed="alertsFilter === filter.key"
            :data-test="`alert-filter-${filter.key}`"
            @click="selectFilter(filter.key)"
          >
            {{ alertFilterLabel(filter, alertCounts) }}
          </button>
        </div>
        <button
          v-if="alertCounts.unread > 0"
          type="button"
          class="ap-btn"
          :disabled="markingAllAlerts"
          data-test="alerts-read-all"
          @click="stockStore.markAllAlertsRead()"
        >
          Tout marquer lu
        </button>
      </div>
    </section>

    <p v-if="alertsLoading && !alertsLoaded" class="ap-state" data-test="alerts-loading">Chargement des alertes…</p>
    <p v-else-if="!alertsLoaded" class="ap-state" data-test="alerts-error">Impossible de charger les alertes.</p>
    <div v-else-if="rows.length === 0" class="ap-state" data-test="alerts-empty">
      <strong>{{ empty.title }}</strong>
      <span v-if="empty.hint">{{ empty.hint }}</span>
    </div>

    <ul v-else class="ap-list">
      <li v-for="row in rows" :key="row.id" class="ap-row" :class="[`tone-${row.tone}`, { 'is-new': row.isNew }]" data-test="alert-row">
        <span class="ap-ico" aria-hidden="true">{{ row.icon }}</span>

        <div class="ap-body">
          <div class="ap-meta">
            <span class="ap-tag">{{ row.label }}</span>
            <span v-if="row.isNew" class="ap-new" data-test="alert-new">Nouvelle alerte</span>
            <span class="ap-time">{{ row.isResolved ? `Levée : ${row.resolvedAt}` : row.time }}</span>
          </div>
          <p class="ap-message">{{ row.message }}</p>
          <p class="ap-detail">{{ row.detail }}</p>
        </div>

        <div v-if="!row.isResolved" class="ap-actions">
          <button
            v-if="row.isNew"
            type="button"
            class="ap-btn"
            :disabled="busyAlertIds.includes(row.id)"
            :data-test="`alert-read-${row.id}`"
            @click="stockStore.markAlertRead(row.id)"
          >
            Marquer lu
          </button>
          <button type="button" class="ap-btn ap-btn--primary" :data-test="`alert-restock-${row.id}`" @click="onRestock(row)">
            Ravitailler
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useStockStore } from '@/stores/stock'
import { ALERT_FILTERS, alertFilterLabel, alertRow, emptyAlerts } from '@/utils/stockAlerts'

const RELOAD_DELAY = 30000

const emit = defineEmits(['restock'])

const stockStore = useStockStore()
const { alerts, alertCounts, alertsFilter, alertsLoading, alertsLoaded, busyAlertIds, markingAllAlerts } = storeToRefs(stockStore)

const rows = computed(() => alerts.value.map(alertRow))
const empty = computed(() => emptyAlerts(alertsFilter.value))

const selectFilter = (key) => stockStore.loadAlerts(key)

// Ravitailler une alerte la marque lue, puis ouvre le formulaire avec l'ingrédient déjà choisi
function onRestock(row) {
  if (row.isNew) stockStore.markAlertRead(row.id)
  emit('restock', { id: row.ingredientId })
}

let reloadTimer = null

onMounted(() => {
  stockStore.loadAlerts()
  // Rechargement toutes les 30 s : le stock baisse pendant le service
  reloadTimer = setInterval(() => stockStore.loadAlerts(), RELOAD_DELAY)
})

onBeforeUnmount(() => clearInterval(reloadTimer))
</script>

<style scoped>
.ap { display: flex; flex-direction: column; gap: 16px; }
.ap-card { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.ap-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 16px 20px; }
.ap-head h2 { margin: 0; font-size: 14px; }
.ap-head p { margin: 4px 0 0; font-size: 11.5px; color: var(--text-muted); }
.ap-controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.ap-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.ap-chip { min-height: 36px; padding: 0 12px; border-radius: 10px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; color: var(--text-muted); background: var(--surface-2); border: 1px solid var(--border); }
.ap-chip:hover { color: var(--text); }
.ap-chip.is-active { color: #fff; background: var(--brand-button); border-color: var(--brand-button); }
.ap-state { display: flex; flex-direction: column; align-items: center; gap: 6px; margin: 0; padding: 44px 16px; text-align: center; font-size: 13px; color: var(--text-muted); background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.ap-state strong { color: var(--text); font-size: 14px; }
.ap-list { list-style: none; display: flex; flex-direction: column; gap: 12px; margin: 0; padding: 0; }
.ap-row { display: flex; align-items: center; gap: 14px; padding: 16px 18px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.ap-row.is-new.tone-danger { border-color: color-mix(in srgb, var(--danger) 45%, var(--border)); }
.ap-row.is-new.tone-warning { border-color: color-mix(in srgb, var(--warning, #d97706) 45%, var(--border)); }
.ap-ico { width: 40px; height: 40px; display: grid; place-items: center; flex-shrink: 0; border-radius: 12px; font-size: 18px; background: var(--surface-2); }
.ap-body { flex: 1; min-width: 0; }
.ap-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ap-tag { padding: 2px 8px; border-radius: 8px; font-size: 11px; font-weight: 700; background: var(--surface-2); }
.tone-danger .ap-tag { color: var(--danger); background: color-mix(in srgb, var(--danger) 12%, transparent); }
.tone-warning .ap-tag { color: var(--warning, #d97706); background: color-mix(in srgb, var(--warning, #d97706) 14%, transparent); }
.tone-success .ap-tag { color: var(--success); background: color-mix(in srgb, var(--success) 12%, transparent); }
.ap-new { font-size: 10.5px; font-weight: 700; color: var(--brand-text); }
.ap-time { font-size: 11.5px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.ap-message { margin: 6px 0 0; font-size: 13px; font-weight: 600; line-height: 1.45; }
.ap-detail { margin: 4px 0 0; font-size: 11.5px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.ap-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.ap-btn { min-height: 40px; padding: 0 14px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface-2); color: var(--text); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.ap-btn:hover:not(:disabled) { background: var(--bg); }
.ap-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.ap-btn--primary { border-color: var(--brand-button); background: var(--brand-button); color: var(--sidebar-text-active); }
.ap-btn--primary:hover:not(:disabled) { background: var(--brand-hover); }
@media (max-width: 860px) {
  .ap-row { flex-wrap: wrap; }
  .ap-actions { width: 100%; }
  .ap-actions .ap-btn { flex: 1; }
}
/* ── Téléphone ── */
@media (max-width: 720px) {
  .ap-head { padding: 14px; }
  .ap-controls { width: 100%; flex-direction: column; align-items: stretch; }
  .ap-chips { flex-wrap: nowrap; overflow-x: auto; }
  .ap-chip { min-height: 44px; white-space: nowrap; flex-shrink: 0; }
  .ap-row { padding: 14px; }
  .ap-btn { min-height: 48px; }
}
</style>
