<template>
  <div class="com-overlay">
    <div class="com" role="dialog" aria-modal="true" aria-labelledby="com-title">
      <header class="com-head">
        <span class="com-icon"><XCircle :size="22" /></span>
        <div>
          <h2 id="com-title">Annuler la commande #{{ order.order_number }} ?</h2>
          <p>{{ place }} · {{ order.items?.length ?? 0 }} plat(s)</p>
        </div>
      </header>

      <section class="com-check">
        <div class="com-check-head">
          <strong>Contrôle de sécurité cuisine :</strong>
          <span class="com-flag" :class="started ? 'com-flag--warn' : 'com-flag--ok'">
            {{ started ? 'Des plats sont déjà lancés' : '✓ Tous les plats en attente' }}
          </span>
        </div>
        <p class="com-text">
          {{
            started
              ? "L'annulation sera refusée tant qu'un plat est commencé en cuisine."
              : "Le cuisinier n'a pas encore lancé la cuisson. La commande sera immédiatement retirée de l'écran cuisine."
          }}
        </p>
        <ul class="com-items">
          <li v-for="item in order.items" :key="item.id">
            <span>{{ item.quantity }}x {{ item.item_name }}</span>
            <span class="com-pill" :class="`com-pill--${pillTone(item)}`">{{ itemStatusLabel(item) }}</span>
          </li>
        </ul>
      </section>

      <footer class="com-actions">
        <button type="button" class="com-btn com-btn--ghost" @click="emit('cancel')">Conserver la commande</button>
        <button type="button" class="com-btn com-btn--danger" :disabled="busy" @click="emit('confirm')">
          <XCircle :size="16" /><span>Confirmer l'annulation</span>
        </button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { XCircle } from '@lucide/vue'
import { hasStartedItem, isStruck, isTakeaway, itemStatusLabel } from '@/utils/ordersDisplay'

const props = defineProps({
  order: { type: Object, required: true },
  busy: { type: Boolean, default: false }, // annulation en cours
})

const emit = defineEmits(['confirm', 'cancel'])

const place = computed(() =>
  isTakeaway(props.order)
    ? 'Commande à emporter'
    : `Table ${props.order.table.number}${props.order.table.space ? ' · ' + props.order.table.space : ''}`,
)
const started = computed(() => hasStartedItem(props.order))
const pillTone = (item) => (isStruck(item) ? 'red' : item.kitchen_status === 'pending' ? 'amber' : 'green')
</script>

<style scoped>
.com-overlay {
  position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px;
  background: rgba(15, 8, 24, 0.5);
}
.com {
  display: flex; flex-direction: column; gap: 16px; width: 100%; max-width: 440px; padding: 24px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 16px; color: var(--text);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.25);
}
.com-head { display: flex; align-items: flex-start; gap: 12px; }
.com-icon {
  flex-shrink: 0; display: flex; align-items: center; justify-content: center; width: 40px; height: 40px;
  border: 1px solid rgba(220, 38, 38, 0.3); border-radius: 12px; background: rgba(220, 38, 38, 0.1); color: var(--danger);
}
.com-head h2 { margin: 0; font-size: 17px; font-weight: 700; word-break: break-word; }
.com-head p { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); }
.com-check { display: flex; flex-direction: column; gap: 10px; padding: 14px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); }
.com-check-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; }
.com-flag { font-weight: 700; }
.com-flag--ok { color: var(--success); }
.com-flag--warn { color: #b45309; }
.com-text { margin: 0; font-size: 12px; line-height: 1.5; color: var(--text-muted); }
.com-items { list-style: none; margin: 0; padding: 10px 0 0; display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--border); font-size: 12.5px; }
.com-items li { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.com-pill { padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; }
.com-pill--amber { background: rgba(245, 158, 11, 0.15); color: #b45309; }
.com-pill--green { background: rgba(5, 150, 105, 0.12); color: var(--success); }
.com-pill--red { background: rgba(220, 38, 38, 0.1); color: var(--danger); }
.com-actions { display: flex; justify-content: flex-end; gap: 8px; }
.com-btn { display: inline-flex; align-items: center; gap: 6px; padding: 10px 16px; border-radius: 10px; font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.com-btn--ghost { background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.com-btn--danger { background: var(--danger); color: #fff; border: 0; }
.com-btn--danger:disabled { opacity: 0.6; cursor: default; }
/* ── Téléphone ── */
@media (max-width: 720px) {
  .com-overlay { padding: 12px; }
  .com { padding: 16px; max-height: 100%; overflow-y: auto; }
  .com-check-head { flex-direction: column; align-items: flex-start; }
  .com-actions { flex-direction: column-reverse; }
  .com-btn { min-height: 48px; width: 100%; justify-content: center; }
}
</style>
