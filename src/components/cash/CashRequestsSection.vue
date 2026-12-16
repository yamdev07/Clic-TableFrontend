<template>
  <section class="cr-panel">
    <div class="cr-head">
      <span class="cr-ico"><CashIcon name="zap" :size="20" /></span>
      <div>
        <div class="cr-line">
          <h3>Demandes d’encaissement en temps réel</h3>
          <span class="cr-pill-count" data-test="count">{{ queue.length }} active(s)</span>
        </div>
        <p>Transmises par les serveurs en salle · Vérification caisse</p>
      </div>
    </div>

    <p v-if="!queue.length" class="cr-empty">Aucune commande servie ni demande d’encaissement en attente.</p>

    <div v-else class="cr-grid">
      <article
        v-for="item in queue"
        :key="item.key"
        class="cr-card"
        :data-test="item.kind === 'request' ? 'request-card' : 'awaiting-card'"
      >
        <div class="cr-top">
          <div>
            <div class="cr-tags">
              <span v-for="order in item.orders" :key="order.id" class="cr-ticket">#{{ order.order_number }}</span>
              <strong>{{ placeLabel(item.table) }}</strong>
            </div>
            <div v-if="item.serverName" class="cr-muted">Serveur : <strong>{{ item.serverName }}</strong></div>
          </div>
          <div class="cr-right">
            <strong class="cr-amount">{{ formatMoney(item.amount) }}</strong>
            <span class="cr-muted">TTC</span>
          </div>
        </div>

        <template v-if="item.kind === 'awaiting_server'">
          <div class="cr-method">
            <div class="cr-method-row">
              <span>Moyen choisi</span>
              <em class="cr-wait">En attente choix serveur</em>
            </div>
          </div>
          <button type="button" class="cr-btn cr-btn--locked" disabled>
            <CashIcon name="lock" :size="14" />
            <span>En attente du choix serveur</span>
          </button>
        </template>

        <template v-else>
          <div class="cr-method">
            <div class="cr-method-row">
              <span>Moyen choisi</span>
              <strong class="cr-method-val">{{ methodLabel(item.method) }}</strong>
            </div>
            <div v-if="item.method === 'mobile_money'" class="cr-mm">
              <span class="cr-op">
                <OperatorLogo :operator="item.operator" size="xs" />
                <strong>{{ operatorLabel(item.operator) }}</strong>
              </span>
              <span v-if="item.phoneNumber" class="cr-muted">{{ item.phoneNumber }}</span>
            </div>
          </div>
          <button
            type="button"
            class="cr-btn cr-btn--primary"
            :disabled="submitting"
            data-test="collect"
            @click="$emit('validate', item.request)"
          >
            <CashIcon name="card" :size="15" />
            <span>Encaisser {{ formatMoney(item.amount) }}</span>
          </button>
        </template>
      </article>
    </div>
  </section>
</template>

<script setup>
import CashIcon from '@/components/cash/CashIcons.vue'
import OperatorLogo from '@/components/cash/OperatorLogo.vue'
import { formatMoney, methodLabel, operatorLabel, placeLabel } from '@/utils/cashDisplay'

defineProps({
  queue: { type: Array, default: () => [] },
  submitting: { type: Boolean, default: false },
})

defineEmits(['validate'])
</script>

<style scoped>
.cr-panel { display: flex; flex-direction: column; gap: 16px; padding: 22px; border-radius: 16px; background: var(--surface); border: 1px solid var(--border); }
.cr-head { display: flex; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid var(--border); }
.cr-ico { width: 40px; height: 40px; display: grid; place-items: center; flex-shrink: 0; border-radius: 12px; background: color-mix(in srgb, var(--gold) 15%, transparent); color: var(--gold-text); border: 1px solid color-mix(in srgb, var(--gold) 30%, transparent); }
.cr-line { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.cr-panel h3 { margin: 0; font-family: var(--font-serif); font-size: 16px; font-weight: 700; color: var(--brand-text); }
.cr-head p { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); }
.cr-pill-count { padding: 2px 8px; border-radius: 8px; font-size: 11px; font-weight: 700; background: color-mix(in srgb, var(--gold) 15%, transparent); color: var(--gold-text); border: 1px solid color-mix(in srgb, var(--gold) 30%, transparent); }
.cr-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
.cr-card { display: flex; flex-direction: column; gap: 12px; padding: 16px; border-radius: 12px; background: var(--surface-2); border: 1px solid color-mix(in srgb, var(--brand-text) 25%, transparent); }
.cr-card:hover { border-color: var(--brand-text); }
.cr-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.cr-tags { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 4px; font-size: 12px; }
.cr-ticket { padding: 2px 8px; border-radius: 6px; background: var(--brand-soft); color: var(--brand-text); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; font-weight: 700; }
.cr-right { display: flex; flex-direction: column; text-align: right; }
.cr-amount { font-size: 16px; font-weight: 800; color: var(--text); font-variant-numeric: tabular-nums; }
.cr-muted { font-size: 11px; color: var(--text-muted); }
.cr-method { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 8px; background: var(--surface); border: 1px solid var(--border); font-size: 12px; }
.cr-method-row { display: flex; align-items: center; justify-content: space-between; }
.cr-method-row > span { font-size: 11px; color: var(--text-muted); }
.cr-method-val { color: var(--brand-text); }
.cr-wait { color: var(--gold-text); font-weight: 600; }
.cr-mm { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 8px; border-top: 1px solid var(--border); }
.cr-op { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; }
.cr-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: 100%; padding: 10px; border-radius: 12px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
.cr-btn--primary { background: var(--brand-button); color: #fff; border: 0; }
.cr-btn--primary:hover:not(:disabled) { background: var(--brand-hover); }
.cr-btn--locked { background: var(--surface); color: var(--text-muted); border: 1px solid var(--border); cursor: not-allowed; opacity: 0.85; }
.cr-btn:disabled { opacity: 0.6; }
.cr-empty { margin: 0; padding: 24px; text-align: center; border-radius: 12px; background: var(--surface-2); border: 1px solid var(--border); font-size: 13px; color: var(--text-muted); }
/* ── Téléphone ── */
@media (max-width: 720px) {
  .cr-panel { padding: 14px; }
  .cr-grid { grid-template-columns: 1fr; }
  .cr-btn { min-height: 44px; }
}
</style>
