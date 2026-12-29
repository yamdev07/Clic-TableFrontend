<template>
  <div class="oa">
    <div v-if="ready" class="oa-banner oa-banner--success">
      <span class="oa-text">
        <Bell :size="16" />
        <span>
          <strong>Commande prête au passe :</strong>
          <strong>#{{ ready.order.order_number }}</strong> ({{ placeLabel(ready.order) }}) est prête à être
          servie.<template v-if="extra('ready')"> +{{ extra('ready') }} autre(s).</template>
        </span>
      </span>
      <button type="button" class="oa-btn oa-btn--success" @click="emit('serve', ready.order)">
        Confirmer le service
      </button>
    </div>

    <div v-if="blocking" class="oa-banner oa-banner--danger">
      <span class="oa-text">
        <AlertTriangle :size="16" />
        <span>
          <strong>Plat indisponible sur #{{ blocking.order.order_number }} :</strong>
          {{ names(blocking) }} ({{ placeLabel(blocking.order) }}). Retirez le plat indisponible ou annulez la
          commande pour débloquer la préparation.<template v-if="extra('blocking')">
            +{{ extra('blocking') }} autre(s) commande(s).</template
          >
        </span>
      </span>
      <span class="oa-actions">
        <button
          type="button"
          class="oa-btn oa-btn--outline"
          @click="emit('remove', blocking.order, blocking.items[0])"
        >
          Retirer {{ blocking.items[0].item_name }}
        </button>
        <button type="button" class="oa-btn oa-btn--danger" @click="emit('cancel', blocking.order)">
          Annuler la commande
        </button>
      </span>
    </div>

    <div v-if="allOut" class="oa-banner oa-banner--danger">
      <span class="oa-text">
        <AlertTriangle :size="16" />
        <span>
          <strong>Tous les plats en rupture sur #{{ allOut.order.order_number }} :</strong>
          {{ names(allOut) }} ({{ placeLabel(allOut.order) }}). Veuillez annuler cette commande pour la retirer
          de l'écran cuisine.<template v-if="extra('allOut')"> +{{ extra('allOut') }} autre(s) commande(s).</template>
        </span>
      </span>
      <button type="button" class="oa-btn oa-btn--danger" @click="emit('cancel', allOut.order)">
        Annuler la commande
      </button>
    </div>

    <div v-if="info" class="oa-banner oa-banner--warning">
      <span class="oa-text">
        <AlertTriangle :size="16" />
        <span>
          <strong>Information rupture (#{{ info.order.order_number }}) :</strong>
          {{ names(info) }} retiré(s) du total client (non facturé). Les autres plats continuent en
          cuisine.<template v-if="extra('info')"> +{{ extra('info') }} autre(s) commande(s).</template>
        </span>
      </span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { AlertTriangle, Bell } from '@lucide/vue'
import { placeLabel } from '@/utils/ordersDisplay'

const props = defineProps({
  alerts: { type: Object, default: () => ({ ready: [], blocking: [], allOut: [], info: [] }) },
})

const emit = defineEmits(['serve', 'remove', 'cancel'])

const first = (key) => props.alerts[key]?.[0] ?? null
const ready = computed(() => first('ready'))
const blocking = computed(() => first('blocking'))
const allOut = computed(() => first('allOut'))
const info = computed(() => first('info'))

// Une seule bannière par type : les autres commandes concernées sont comptées
const extra = (key) => Math.max(0, (props.alerts[key]?.length ?? 0) - 1)
const names = (entry) => entry.items.map((item) => item.item_name).join(', ')
</script>

<style scoped>
.oa { display: flex; flex-direction: column; gap: 10px; }
.oa:empty { display: none; }
.oa-banner {
  display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 18px;
  border: 1px solid var(--border); border-radius: 12px; font-size: 13px;
}
.oa-banner--success { background: rgba(5, 150, 105, 0.08); border-color: rgba(5, 150, 105, 0.35); color: var(--success); }
.oa-banner--danger { background: rgba(220, 38, 38, 0.07); border-color: rgba(220, 38, 38, 0.3); color: var(--danger); }
.oa-banner--warning { background: rgba(217, 119, 6, 0.08); border-color: rgba(217, 119, 6, 0.3); color: #b45309; }
.oa-text { display: flex; align-items: center; gap: 10px; min-width: 0; }
.oa-text > svg { flex-shrink: 0; }
.oa-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.oa-btn { padding: 8px 14px; border-radius: 8px; font: inherit; font-size: 12.5px; font-weight: 600; white-space: nowrap; cursor: pointer; }
.oa-btn--success { background: var(--success); color: #fff; border: 0; }
.oa-btn--outline { background: var(--surface); color: var(--danger); border: 1px solid rgba(220, 38, 38, 0.35); }
.oa-btn--danger { background: var(--danger); color: #fff; border: 0; }
@media (max-width: 720px) {
  .oa-banner { flex-direction: column; align-items: stretch; }
  .oa-actions { flex-wrap: wrap; }
}
/* ── Téléphone ── */
@media (max-width: 720px) {
  .oa-btn { min-height: 44px; white-space: normal; text-align: center; }
  .oa-actions { flex-direction: column; align-items: stretch; width: 100%; }
}
/* ── Mode sombre : bannières pleines foncées sur fond crème ── */
:global([data-theme="dark"] .oa-banner--success) {
  background: #0F2E22;
  border-color: #22C55E;
  color: #DCFCE7;
}
:global([data-theme="dark"] .oa-banner--danger) {
  background: #331116;
  border-color: #EF4444;
  color: #FEE2E2;
}
:global([data-theme="dark"] .oa-banner--warning) {
  background: #33220A;
  border-color: #F59E0B;
  color: #FEF3C7;
}
:global([data-theme="dark"] .oa-btn--outline) {
  background: #1A1416;
  border-color: #F87171;
  color: #FCA5A5;
}
:global([data-theme="dark"] .oa-btn--success) { background: #15803D; }
:global([data-theme="dark"] .oa-btn--danger) { background: #B91C1C; }
</style>
