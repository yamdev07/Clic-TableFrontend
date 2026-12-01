<template>
  <section class="ck-grid">
    <article
      v-for="card in cards"
      :key="card.key"
      class="ck-card"
      :class="`is-${card.tone}`"
      :data-test="`kpi-${card.key}`"
    >
      <div>
        <div class="ck-title">{{ card.title }}</div>
        <div class="ck-value">{{ card.value || '—' }}</div>
        <div class="ck-caption">{{ card.caption }}</div>
      </div>
      <div class="ck-icon"><CashIcon :name="ICONS[card.key]" :size="20" /></div>
    </article>
  </section>
</template>

<script setup>
import CashIcon from '@/components/cash/CashIcons.vue'

defineProps({
  cards: { type: Array, default: () => [] },
})

const ICONS = { sales: 'wallet', collected: 'check', pending: 'clock' }
</script>

<style scoped>
.ck-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.ck-card { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px; border-radius: 14px; background: var(--surface); border: 1px solid var(--border); }
.ck-title { font-size: 12px; font-weight: 700; }
.ck-value { margin-top: 4px; font-size: 24px; font-weight: 800; letter-spacing: -0.01em; color: var(--text); font-variant-numeric: tabular-nums; }
.ck-caption { margin-top: 4px; min-height: 16px; font-size: 11px; color: var(--text-muted); }
.ck-icon { width: 48px; height: 48px; display: grid; place-items: center; flex-shrink: 0; border-radius: 12px; }
.ck-card.is-brand { border-color: color-mix(in srgb, var(--brand-text) 25%, transparent); }
.ck-card.is-brand .ck-title { color: var(--brand-text); }
.ck-card.is-brand .ck-icon { background: var(--brand-soft); color: var(--brand-text); }
.ck-card.is-success { border-color: color-mix(in srgb, var(--success) 30%, transparent); }
.ck-card.is-success .ck-title, .ck-card.is-success .ck-value { color: var(--success); }
.ck-card.is-success .ck-icon { background: color-mix(in srgb, var(--success) 12%, transparent); color: var(--success); }
.ck-card.is-gold { border-color: color-mix(in srgb, var(--gold) 35%, transparent); }
.ck-card.is-gold .ck-title { color: var(--gold-text); }
.ck-card.is-gold .ck-icon { background: color-mix(in srgb, var(--gold) 15%, transparent); color: var(--gold-text); }
@media (max-width: 900px) { .ck-grid { grid-template-columns: 1fr; } }
</style>
