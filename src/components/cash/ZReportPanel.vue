<template>
  <section class="zp-panel">
    <div class="zp-head">
      <div class="zp-title">
        <span class="zp-ico"><CashIcon name="receipt" :size="20" /></span>
        <div>
          <div class="zp-line">
            <h3>Rapport Z · Clôture Fiscale en Direct</h3>
            <span v-if="view" class="zp-badge" data-test="badge">{{ view.badge }}</span>
          </div>
          <p v-if="view" data-test="identity">{{ view.identity }}</p>
        </div>
      </div>
      <div class="zp-actions">
        <button type="button" class="zp-btn" :disabled="!view || pdfBusy" data-test="pdf" @click="exportPdf">
          <CashIcon name="receipt" :size="14" />
          <span>{{ pdfBusy ? 'Génération…' : 'Exporter en PDF' }}</span>
        </button>
        <button type="button" class="zp-btn zp-btn--primary" :disabled="!view" data-test="open" @click="$emit('open')">
          Ouvrir le Rapport Z
        </button>
      </div>
    </div>

    <p v-if="!view" class="zp-empty">Chargement du rapport Z…</p>

    <template v-else>
      <div class="zp-cards">
        <article v-for="card in view.cards" :key="card.key" class="zp-card" :class="`is-${card.key}`" :data-test="`card-${card.key}`">
          <div class="zp-card-title">{{ card.title }}</div>
          <div class="zp-card-value">{{ card.value }}<small v-if="card.suffix"> {{ card.suffix }}</small></div>
          <div class="zp-card-caption">{{ card.caption }}</div>
        </article>
      </div>

      <div class="zp-channels-head">
        <span class="zp-channels-title"><CashIcon name="cash" :size="15" /> Répartition des encaissements par canal</span>
        <span class="zp-status" :class="`is-${view.drawerStatus.tone}`" data-test="drawer-status">{{ view.drawerStatus.label }}</span>
      </div>

      <div class="zp-channels">
        <div v-for="channel in view.channels" :key="channel.key" class="zp-channel" :data-test="`channel-${channel.key}`">
          <div class="zp-channel-left">
            <OperatorLogo v-if="channel.isOperator" :operator="channel.key" size="sm" />
            <span v-else class="zp-channel-ico"><CashIcon :name="channel.key === 'card' ? 'card' : 'cash'" :size="16" /></span>
            <div>
              <strong>{{ channel.label }}</strong>
              <small>{{ channel.count }} ticket(s)</small>
            </div>
          </div>
          <div class="zp-channel-right">
            <strong>{{ channel.amount }}</strong>
            <small>{{ channel.percentLabel }}</small>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup>
import CashIcon from '@/components/cash/CashIcons.vue'
import OperatorLogo from '@/components/cash/OperatorLogo.vue'

const props = defineProps({
  view: { type: Object, default: null },
  pdfBusy: { type: Boolean, default: false },
})

const emit = defineEmits(['open', 'pdf'])

const exportPdf = () => {
  if (!props.view || props.pdfBusy) return
  emit('pdf', { format: 'a4', date: props.view.dateRaw, code: props.view.code })
}
</script>

<style scoped>
.zp-panel { display: flex; flex-direction: column; gap: 18px; padding: 22px; border-radius: 16px; background: var(--surface); border: 1px solid var(--border); }
.zp-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding-bottom: 14px; border-bottom: 1px solid var(--border); }
.zp-title { display: flex; align-items: center; gap: 12px; }
.zp-ico { width: 44px; height: 44px; display: grid; place-items: center; flex-shrink: 0; border-radius: 12px; background: var(--brand-button); color: var(--gold); }
.zp-line { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.zp-panel h3 { margin: 0; font-family: var(--font-serif); font-size: 16px; color: var(--brand-text); }
.zp-title p { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); }
.zp-badge { padding: 2px 10px; border-radius: 8px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; font-weight: 700; background: color-mix(in srgb, var(--gold) 15%, transparent); color: var(--gold-text); border: 1px solid color-mix(in srgb, var(--gold) 30%, transparent); }
.zp-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.zp-btn { display: inline-flex; align-items: center; gap: 6px; padding: 9px 14px; border-radius: 12px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; background: var(--surface-2); color: var(--text); border: 1px solid var(--border); }
.zp-btn--primary { background: var(--brand-button); border-color: var(--brand-button); color: #fff; }
.zp-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.zp-empty { margin: 0; padding: 20px; text-align: center; font-size: 13px; color: var(--text-muted); }
.zp-cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.zp-card { display: flex; flex-direction: column; gap: 4px; padding: 16px; border-radius: 14px; background: var(--surface-2); border: 1px solid var(--border); }
.zp-card-title { font-size: 12px; font-weight: 700; }
.zp-card-value { font-size: 20px; font-weight: 800; font-variant-numeric: tabular-nums; }
.zp-card-value small { font-size: 12px; font-weight: 400; color: var(--text-muted); }
.zp-card-caption { font-size: 11px; color: var(--text-muted); }
.zp-card.is-total { background: var(--brand-button); border-color: var(--brand-button); color: #fff; }
.zp-card.is-total .zp-card-caption { color: var(--gold); font-weight: 600; }
.zp-card.is-ht { background: var(--brand-soft); border-color: color-mix(in srgb, var(--brand-text) 25%, transparent); }
.zp-card.is-ht .zp-card-title, .zp-card.is-ht .zp-card-caption { color: var(--brand-text); }
.zp-card.is-cash { background: color-mix(in srgb, var(--success) 8%, transparent); border-color: color-mix(in srgb, var(--success) 30%, transparent); }
.zp-card.is-cash .zp-card-title, .zp-card.is-cash .zp-card-value { color: var(--success); }
.zp-card.is-mobile { background: color-mix(in srgb, var(--gold) 10%, transparent); border-color: color-mix(in srgb, var(--gold) 35%, transparent); }
.zp-card.is-mobile .zp-card-title { color: var(--gold-text); }
.zp-channels-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; font-size: 12px; }
.zp-channels-title { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; }
.zp-status { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; font-weight: 700; color: var(--text-muted); }
.zp-status.is-ok { color: var(--success); }
.zp-status.is-missing { color: var(--danger); }
.zp-status.is-surplus { color: var(--gold-text); }
.zp-channels { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 12px; }
.zp-channel { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px; border-radius: 12px; background: var(--surface-2); border: 1px solid var(--border); }
.zp-channel-left { display: flex; align-items: center; gap: 10px; }
.zp-channel-left strong, .zp-channel-right strong { display: block; font-size: 12px; }
.zp-channel small { display: block; font-size: 11px; color: var(--text-muted); }
.zp-channel-right { text-align: right; font-variant-numeric: tabular-nums; }
.zp-channel-ico { width: 32px; height: 32px; display: grid; place-items: center; border-radius: 8px; background: color-mix(in srgb, var(--success) 12%, transparent); color: var(--success); }
@media (max-width: 900px) { .zp-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
