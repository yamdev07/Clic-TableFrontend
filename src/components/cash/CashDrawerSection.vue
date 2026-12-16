<template>
  <section class="cd-panel">
    <div class="cd-head">
      <div class="cd-title">
        <span class="cd-ico" :class="`is-${summary.tone}`">
          <CashIcon :name="summary.openCount > 0 ? 'unlock' : 'lock'" :size="20" />
        </span>
        <div>
          <div class="cd-line">
            <h3>Fond de Caisse &amp; Tiroirs Physiques</h3>
            <span v-if="summary.badge" class="cd-badge" :class="`is-${summary.tone}`" data-test="drawer-badge">
              {{ summary.badge }}
            </span>
          </div>
          <p v-if="summary.subtitle" data-test="drawer-subtitle">{{ summary.subtitle }}</p>
        </div>
      </div>

      <button
        type="button"
        class="cd-manage"
        :disabled="manageDisabled"
        :title="manageDisabled ? 'Bientôt disponible' : ''"
        data-test="manage"
        @click="$emit('manage')"
      >
        <CashIcon name="coins" :size="16" />
        <span>Gérer le Fond de caisse &amp; Rapports</span>
      </button>
    </div>

    <p v-if="!registers.length" class="cd-empty">Aucune caisse configurée pour ce restaurant.</p>

    <div v-else class="cd-grid">
      <button
        v-for="reg in registers"
        :key="reg.id"
        type="button"
        class="cd-reg"
        :class="{ 'is-open': reg.isOpen }"
        :disabled="manageDisabled"
        data-test="register"
        @click="$emit('open-register', reg.id)"
      >
        <div class="cd-reg-top">
          <span class="cd-reg-name">
            <CashIcon name="store" :size="16" />
            <strong>{{ reg.name }}</strong>
          </span>
          <span class="cd-reg-status">{{ reg.statusLabel }}</span>
        </div>

        <template v-if="reg.isOpen">
          <div class="cd-reg-balance">
            <span>Solde théorique</span>
            <strong>{{ reg.balance }}</strong>
          </div>
          <div class="cd-reg-meta">
            <span>Fond : {{ reg.opening }}</span>
            <span class="cd-moves">
              <span class="cd-in">↙ {{ reg.movementsIn }}</span>
              <span class="cd-out">↗ {{ reg.movementsOut }}</span>
            </span>
          </div>
        </template>
        <div v-else class="cd-reg-meta">
          <span>{{ reg.location }} · <span class="cd-open-link">Ouvrir</span></span>
        </div>
      </button>
    </div>
  </section>
</template>

<script setup>
import CashIcon from '@/components/cash/CashIcons.vue'

defineProps({
  summary: { type: Object, required: true },
  registers: { type: Array, default: () => [] },
  manageDisabled: { type: Boolean, default: false },
})

defineEmits(['manage', 'open-register'])
</script>

<style scoped>
.cd-panel { display: flex; flex-direction: column; gap: 16px; padding: 20px; border-radius: 16px; background: var(--surface); border: 1px solid var(--border); }
.cd-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding-bottom: 14px; border-bottom: 1px solid var(--border); }
.cd-title { display: flex; align-items: center; gap: 12px; }
.cd-ico { width: 40px; height: 40px; display: grid; place-items: center; flex-shrink: 0; border-radius: 12px; background: var(--surface-2); color: var(--text-muted); border: 1px solid var(--border); }
.cd-ico.is-ok { background: color-mix(in srgb, var(--success) 12%, transparent); color: var(--success); border-color: color-mix(in srgb, var(--success) 30%, transparent); }
.cd-ico.is-danger { background: color-mix(in srgb, var(--danger) 12%, transparent); color: var(--danger); border-color: color-mix(in srgb, var(--danger) 30%, transparent); }
.cd-ico.is-warn { background: color-mix(in srgb, var(--gold) 15%, transparent); color: var(--gold-text); border-color: color-mix(in srgb, var(--gold) 30%, transparent); }
.cd-line { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.cd-panel h3 { margin: 0; font-family: var(--font-serif); font-size: 16px; font-weight: 700; color: var(--brand-text); }
.cd-title p { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); }
.cd-badge { padding: 2px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; }
.cd-badge.is-ok { background: color-mix(in srgb, var(--success) 12%, transparent); color: var(--success); border: 1px solid color-mix(in srgb, var(--success) 25%, transparent); }
.cd-badge.is-danger { background: color-mix(in srgb, var(--danger) 12%, transparent); color: var(--danger); border: 1px solid color-mix(in srgb, var(--danger) 25%, transparent); }
.cd-badge.is-warn { background: color-mix(in srgb, var(--gold) 15%, transparent); color: var(--gold-text); border: 1px solid color-mix(in srgb, var(--gold) 30%, transparent); }
.cd-manage { display: inline-flex; align-items: center; gap: 8px; padding: 8px 16px; border-radius: 12px; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap; background: var(--brand-soft); color: var(--brand-text); border: 1px solid color-mix(in srgb, var(--brand-text) 25%, transparent); }
.cd-manage:hover:not(:disabled) { background: var(--brand-button); color: #fff; }
.cd-manage:disabled, .cd-reg:disabled { opacity: 0.6; cursor: not-allowed; }
.cd-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
.cd-reg { display: flex; flex-direction: column; gap: 10px; padding: 14px; text-align: left; font: inherit; color: var(--text); cursor: pointer; border-radius: 12px; background: var(--surface-2); border: 1px solid var(--border); }
.cd-reg:hover:not(:disabled) { border-color: color-mix(in srgb, var(--brand-text) 50%, transparent); }
.cd-reg.is-open { border-color: color-mix(in srgb, var(--success) 35%, transparent); }
.cd-reg-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cd-reg-name { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 12px; }
.cd-reg-status { padding: 2px 8px; border-radius: 6px; font-size: 10px; font-weight: 700; background: var(--surface); color: var(--text-muted); border: 1px solid var(--border); }
.cd-reg.is-open .cd-reg-status { background: color-mix(in srgb, var(--success) 15%, transparent); color: var(--success); border-color: transparent; }
.cd-reg-balance { display: flex; align-items: baseline; justify-content: space-between; font-size: 11px; color: var(--text-muted); }
.cd-reg-balance strong { font-size: 14px; font-weight: 800; color: var(--success); font-variant-numeric: tabular-nums; }
.cd-reg-meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.cd-moves { display: flex; gap: 8px; font-weight: 600; }
.cd-in { color: var(--brand-text); }
.cd-out { color: var(--danger); }
.cd-open-link { color: var(--brand-text); font-weight: 600; }
.cd-empty { margin: 0; padding: 12px; text-align: center; font-size: 13px; color: var(--text-muted); }
/* ── Téléphone ── */
@media (max-width: 720px) {
  .cd-panel { padding: 14px; }
  .cd-manage { width: 100%; justify-content: center; white-space: normal; text-align: center; min-height: 44px; }
  .cd-grid { grid-template-columns: 1fr; }
}
</style>
