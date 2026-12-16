<template>
  <header class="ch-head">
    <div class="ch-title-block">
      <div class="ch-icon-box"><CashIcon name="wallet" :size="20" /></div>
      <div>
        <div class="ch-title-row">
          <h1>Caisse &amp; <span>Encaissements</span></h1>
          <span class="ch-badge" data-test="pending-badge">{{ labels.pending }}</span>
        </div>
        <p>Validation en temps réel · Espèces, MTN MoMo, Moov Money &amp; Celtiis Cash</p>
      </div>
    </div>

    <div class="ch-actions">
      <button type="button" class="ch-btn" data-test="mobile-money" @click="$emit('open-mobile-money')">
        <CashIcon name="phone" :size="15" class="ch-gold" />
        <span>Numéros Mobile Money</span>
      </button>

      <button
        type="button"
        class="ch-btn"
        :class="openSessionsCount > 0 ? 'is-ok' : 'is-danger'"
        :disabled="!drawerAvailable"
        :title="drawerAvailable ? '' : 'Bientôt disponible'"
        data-test="drawer"
        @click="$emit('open-drawer')"
      >
        <CashIcon name="coins" :size="15" />
        <span>{{ labels.drawer }}</span>
      </button>

      <button type="button" class="ch-btn ch-btn--primary" data-test="z-report" @click="$emit('open-z')">
        <CashIcon name="receipt" :size="15" class="ch-gold-light" />
        <span>Rapport Z (Clôture)</span>
      </button>

      <button type="button" class="ch-btn ch-btn--muted" :disabled="loading" data-test="refresh" @click="$emit('refresh')">
        <CashIcon name="refresh" :size="15" />
        <span>Actualiser</span>
      </button>
    </div>
  </header>
</template>

<script setup>
import { computed } from 'vue'
import CashIcon from '@/components/cash/CashIcons.vue'
import { headerLabels } from '@/utils/cashDisplay'

const props = defineProps({
  pendingCount: { type: Number, default: 0 },
  openSessionsCount: { type: Number, default: 0 },
  loading: { type: Boolean, default: false },
  drawerAvailable: { type: Boolean, default: true },
})

defineEmits(['open-mobile-money', 'open-drawer', 'open-z', 'refresh'])

const labels = computed(() => headerLabels(props.pendingCount, props.openSessionsCount))
</script>

<style scoped>
.ch-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.ch-title-block { display: flex; align-items: center; gap: 14px; }
.ch-icon-box { width: 44px; height: 44px; display: grid; place-items: center; flex-shrink: 0; border-radius: 16px; background: var(--brand-soft); color: var(--brand-text); border: 1px solid color-mix(in srgb, var(--brand-text) 25%, transparent); }
.ch-title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.ch-head h1 { margin: 0; font-family: var(--font-serif); font-size: 26px; font-weight: 700; color: var(--text); }
.ch-head h1 span { color: var(--brand-text); }
.ch-head p { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); }
.ch-badge { padding: 2px 10px; border-radius: 10px; font-size: 12px; font-weight: 700; background: var(--brand-soft); color: var(--brand-text); border: 1px solid color-mix(in srgb, var(--brand-text) 25%, transparent); }
.ch-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ch-btn { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 12px; font: inherit; font-size: 12px; font-weight: 600; white-space: nowrap; cursor: pointer; background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.ch-btn.is-ok { background: color-mix(in srgb, var(--success) 10%, transparent); border-color: color-mix(in srgb, var(--success) 30%, transparent); color: var(--success); }
.ch-btn.is-danger { background: color-mix(in srgb, var(--danger) 10%, transparent); border-color: color-mix(in srgb, var(--danger) 30%, transparent); color: var(--danger); }
.ch-btn--primary { background: var(--brand-button); border-color: var(--brand-button); color: #fff; }
.ch-btn--primary:hover:not(:disabled) { background: var(--brand-hover); }
.ch-btn--muted { color: var(--text-muted); }
.ch-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.ch-gold { color: var(--gold-text); }
.ch-gold-light { color: var(--gold); }
/* ── Téléphone ── */
@media (max-width: 720px) {
  .ch-title-block { align-items: flex-start; }
  .ch-head h1 { font-size: 20px; }
  .ch-actions { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .ch-btn { min-height: 44px; justify-content: center; white-space: normal; text-align: center; }
}
</style>
