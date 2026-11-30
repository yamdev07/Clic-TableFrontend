<template>
  <Transition name="modal">
    <div v-if="open" class="zr-overlay" @click="$emit('close')">
      <div class="zr-modal" role="dialog" aria-modal="true" @click.stop>
        <header class="zr-head">
          <div>
            <p class="zr-eyebrow">{{ restaurantName ? `${restaurantName} · Clôture journalière` : 'Clôture journalière' }}</p>
            <h2>Rapport Z {{ report?.date ? `· ${report.date}` : '' }}</h2>
          </div>
          <div class="zr-head-actions">
            <button v-if="report" type="button" class="zr-btn zr-btn--ghost" @click="exportPdf">
              Exporter PDF
            </button>
            <button type="button" class="zr-close" aria-label="Fermer" @click="$emit('close')">✕</button>
          </div>
        </header>

        <div v-if="report" class="zr-body">
          <div class="zr-status-bar">
            <span class="zr-badge" :class="report.closed ? 'is-closed' : 'is-open'">
              {{ report.closed ? `Clôturé (${report.sequence_code || 'Z'})` : 'Journée non clôturée' }}
            </span>
            <span class="zr-muted">
              Commandes : {{ report.paid_orders ?? 0 }} payées / {{ report.total_orders ?? 0 }} créées
            </span>
          </div>

          <div class="zr-summary">
            <div class="zr-row">
              <span>Chiffre d'affaires (commandes payées)</span>
              <strong>{{ formatMoney(report.total_revenue) }}</strong>
            </div>
            <div class="zr-row">
              <span>Total encaissé (règlements)</span>
              <strong>{{ formatMoney(report.total_paid) }}</strong>
            </div>
            <div class="zr-row">
              <span>En attente (servies non soldées)</span>
              <span>{{ report.unclosed_orders ?? 0 }} ({{ formatMoney(report.unclosed_amount) }})</span>
            </div>
          </div>

          <div class="zr-breakdown">
            <h3>Ventilation par moyen de paiement</h3>
            <div v-for="item in report.payment_breakdown || []" :key="item.key" class="zr-row">
              <span>{{ item.label }} ({{ item.count }})</span>
              <strong>{{ formatMoney(item.amount) }}</strong>
            </div>
          </div>

          <div v-if="!report.closed" class="zr-close-box">
            <label for="zr-counted" class="zr-label">Espèces comptées en caisse (optionnel)</label>
            <input
              id="zr-counted"
              v-model.number="cashCounted"
              type="number"
              min="0"
              step="100"
              placeholder="Laisser vide si non compté"
              class="zr-input"
            />
            <button
              type="button"
              class="zr-btn zr-btn--primary zr-btn--full"
              :disabled="submitting"
              @click="submitClose"
            >
              {{ submitting ? 'Clôture du Z...' : 'Clôturer le Rapport Z' }}
            </button>
          </div>

          <div v-if="closedReports.length" class="zr-history">
            <h3>Dernières clôtures Z</h3>
            <div v-for="z in closedReports" :key="z.id" class="zr-hist-item">
              <span><strong>{{ z.code }}</strong> · {{ z.date }}</span>
              <span class="zr-muted">{{ z.closed_by?.name || '' }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  report: { type: Object, default: null },
  closedReports: { type: Array, default: () => [] },
  restaurantName: { type: String, default: '' },
  submitting: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'close-z'])

const cashCounted = ref(null)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) cashCounted.value = null
  },
)

const formatMoney = (val) => {
  const formatted = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(val || 0))
  return `${formatted.replace(/\u202f/g, ' ')} F CFA`
}

const exportPdf = () => {
  if (!props.report) return
  window.print()
}

const submitClose = () => {
  if (props.submitting || !props.report?.date) return
  emit('close-z', {
    date: props.report.date,
    cash_counted: cashCounted.value !== null && cashCounted.value !== '' ? Number(cashCounted.value) : null,
  })
}
</script>

<style scoped>
.zr-overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px; background: rgba(15, 8, 24, 0.5); }
.zr-modal { width: 100%; max-width: 520px; max-height: 90vh; overflow-y: auto; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 18px; }
.zr-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; padding: 18px 22px; border-bottom: 1px solid var(--border); }
.zr-head-actions { display: flex; align-items: center; gap: 8px; }
.zr-eyebrow { margin: 0 0 2px; font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--text-muted); }
.zr-head h2 { margin: 0; font-size: 19px; }
.zr-close { border: 0; background: transparent; color: var(--text-muted); font-size: 18px; cursor: pointer; }
.zr-body { display: flex; flex-direction: column; gap: 14px; padding: 20px 22px; }
.zr-status-bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
.zr-badge { padding: 4px 10px; border-radius: 99px; font-size: 12px; font-weight: 700; }
.zr-badge.is-open { background: rgba(245, 158, 11, 0.15); color: #b45309; }
.zr-badge.is-closed { background: rgba(5, 150, 105, 0.15); color: #059669; }
.zr-summary, .zr-breakdown, .zr-close-box, .zr-history { display: flex; flex-direction: column; gap: 8px; padding: 14px; border-radius: 12px; background: var(--surface-2); border: 1px solid var(--border); }
.zr-breakdown h3, .zr-history h3 { margin: 0; font-size: 13.5px; }
.zr-row, .zr-hist-item { display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
.zr-label { font-size: 12px; font-weight: 700; color: var(--text-muted); }
.zr-input { padding: 9px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; font-size: 14px; }
.zr-btn { padding: 9px 14px; border-radius: 10px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.zr-btn--full { width: 100%; }
.zr-btn--primary { background: var(--brand-button, #6d28d9); color: #fff; border: 0; }
.zr-btn--ghost { background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.zr-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.zr-muted { color: var(--text-muted); font-size: 12px; }
@media print {
  .zr-overlay { position: static; background: #fff; padding: 0; }
  .zr-modal { max-height: none; box-shadow: none; border: 0; }
  .zr-head-actions, .zr-close-box { display: none; }
}
</style>
