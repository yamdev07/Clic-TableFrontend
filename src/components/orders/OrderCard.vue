<template>
  <article class="oc">
    <div class="oc-head">
      <span class="oc-num">#{{ order.order_number }}</span>
      <span class="oc-badge" :class="`oc-badge--${status}`">{{ STATUS_LABELS[status] }}</span>
    </div>

    <div class="oc-meta">
      <div class="oc-meta-info">
        <span v-if="takeaway" class="oc-takeaway"><ShoppingBag :size="13" /> À emporter</span>
        <strong v-else class="oc-table"><Grid2X2 :size="14" /> Table {{ order.table.number }}<template v-if="order.table.space"> · {{ order.table.space }}</template></strong>
        <span v-if="takeaway" class="oc-sub"><Users :size="13" /> À emporter (Comptoir)</span>
        <span v-else-if="order.guest_count" class="oc-sub">
          <Users :size="13" /> {{ order.guest_count }} personnes à table
        </span>
        <span class="oc-sub">
          <Clock :size="13" /> {{ formatClock(order.created_at) }}
          <template v-if="estimate"> · <Timer :size="13" /> {{ estimate }}m</template>
        </span>
      </div>
      <div
        v-if="timer"
        class="oc-ring"
        :class="`oc-ring--${timer.tone}`"
        :style="{ '--progress': Math.round(timer.progress * 100) + '%' }"
      >
        <div class="oc-ring-inner">
          <span v-if="timer.value" class="oc-ring-val">{{ timer.value }}</span>
          <span class="oc-ring-sub">{{ timer.label }}</span>
        </div>
      </div>
    </div>

    <div class="oc-items-head"><span>METS COMMANDÉS</span><span>MONTANT</span></div>
    <ul class="oc-items">
      <li v-for="item in order.items" :key="item.id" class="oc-item" :class="{ 'is-out': unavailable(item) }">
        <div class="oc-item-main">
          <span class="oc-item-name" :class="{ 'is-struck': isStruck(item) }">{{ item.item_name }}</span>
          <span v-if="isStruck(item)" class="oc-tag">Rupture</span>
          <span v-else-if="unavailable(item)" class="oc-tag">Indisponible</span>
          <span class="oc-item-qty">
            Qté {{ item.quantity }}<template v-if="notes(item)"> · {{ notes(item) }}</template>
          </span>
        </div>
        <div class="oc-item-right">
          <span class="oc-item-price" :class="{ 'is-struck': isStruck(item) }">
            {{ formatPrice(item.total_price) }}
          </span>
          <button
           v-if="!readOnly && canRemoveItem(order, item, menuOutIds)"
            type="button"
            class="oc-trash"
            aria-label="Retirer"
            title="Retirer le plat indisponible"
            :disabled="busy"
            @click="emit('remove', order, item)"
          >
            <Trash2 :size="14" />
          </button>
        </div>
      </li>
      <li v-if="!order.items?.length" class="oc-empty">Aucun article commandé</li>
    </ul>

    <div class="oc-foot">
      <div class="oc-total">
        <span>TOTAL TTC</span>
        <strong>{{ formatPrice(order.total) }}</strong>
      </div>

      <template v-if="status === 'ready'">
        <div class="oc-cta oc-cta--green-soft"><Bell :size="14" /><span>Commande prête au passe</span></div>
              <button v-if="!readOnly" type="button" class="oc-cta oc-cta--green" :disabled="busy" @click="emit('serve', order)">
          <Utensils :size="14" /><span>Plat prêt : Confirmer le service</span>
        </button>
      </template>

      <template v-else-if="status === 'served'">
        <div v-if="order.pending_collection_request_id" class="oc-cta oc-cta--amber">
          <span>Demande d'encaissement transmise ⏳</span>
        </div>
          <button v-else-if="!readOnly" type="button" class="oc-cta oc-cta--primary" :disabled="busy" @click="emit('collect', order)">
          Demander l'encaissement
        </button>
      </template>

      <div v-else-if="status === 'paid'" class="oc-cta oc-cta--green-soft">
        <CheckCircle2 :size="14" /><span>Commande réglée ✓</span>
      </div>

      <div v-else-if="status === 'cancelled'" class="oc-cta oc-cta--red-soft">
        <XCircle :size="14" /><span>Commande annulée</span>
      </div>

      <template v-else>
        <button
          v-if="cancellable"
          type="button"
          class="oc-cta oc-cta--outline-danger"
          :disabled="busy"
          @click="emit('cancel', order)"
        >
          <XCircle :size="14" /><span>Annuler la commande</span>
        </button>
        <div v-if="status === 'in_progress' && !cancellable" class="oc-cta oc-cta--purple">
          <Flame :size="14" /><span>En cours de préparation par le cuisinier</span>
        </div>
        <div v-else-if="status === 'draft'" class="oc-cta oc-cta--muted">
          <Hourglass :size="14" /><span>Pas encore envoyée en cuisine</span>
        </div>
        <div v-else-if="status === 'open'" class="oc-cta oc-cta--muted">
          <Hourglass :size="14" /><span>En attente que le cuisinier lance la cuisson</span>
        </div>
      </template>
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import {
  Bell,
  CheckCircle2,
  Clock,
  Flame,
  Grid2X2,
  Hourglass,
  ShoppingBag,
  Timer,
  Trash2,
  Users,
  Utensils,
  XCircle,
} from '@lucide/vue'
import { formatClock } from '@/utils/kitchenDisplay'
import { formatPrice } from '@/utils/menuDisplay'
import {
  STATUS_LABELS,
  canRemoveItem,
  canShowCancel,
  displayStatus,
  estimatedMinutes,
  getTimer,
  isStruck,
  isTakeaway,
  isUnavailable,
} from '@/utils/ordersDisplay'

const props = defineProps({
  order: { type: Object, required: true },
  now: { type: Number, required: true },
  menuOutIds: { type: Set, default: () => new Set() }, // plats en rupture dans le menu
  busy: { type: Boolean, default: false }, // une action est en cours sur cette commande
    readOnly: { type: Boolean, default: false }, // consultation seule : aucun bouton d'action
})

const emit = defineEmits(['serve', 'cancel', 'remove', 'collect'])

const status = computed(() => displayStatus(props.order))
const takeaway = computed(() => isTakeaway(props.order))
const timer = computed(() => getTimer(props.order, props.now))
const estimate = computed(() => estimatedMinutes(props.order))
const cancellable = computed(() => !props.readOnly && canShowCancel(props.order))

const unavailable = (item) => isUnavailable(item, props.menuOutIds)
const notes = (item) =>
  [...(item.options ?? []).map((option) => option.name), item.special_instructions]
    .filter(Boolean)
    .join(' · ')
</script>

<style scoped>
.oc {
  --oc-amber: #f59e0b;
  display: flex; flex-direction: column; gap: 14px; padding: 18px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 16px; color: var(--text);
}
.oc-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.oc-num { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14px; font-weight: 700; }
.oc-badge { padding: 3px 10px; border: 1px solid var(--border); border-radius: 99px; font-size: 11.5px; font-weight: 600; }
.oc-badge--draft { background: var(--surface-2); color: var(--text-muted); }
.oc-badge--open { background: rgba(245, 158, 11, 0.12); color: var(--gold-text); border-color: rgba(245, 158, 11, 0.35); }
.oc-badge--in_progress { background: rgba(234, 88, 12, 0.1); color: var(--kitchen-preparing); border-color: rgba(234, 88, 12, 0.35); }
.oc-badge--ready, .oc-badge--paid { background: rgba(5, 150, 105, 0.12); color: var(--success); border-color: rgba(5, 150, 105, 0.35); }
.oc-badge--served { background: var(--brand-soft); color: var(--brand-text); }
.oc-badge--cancelled { background: rgba(220, 38, 38, 0.1); color: var(--danger); border-color: rgba(220, 38, 38, 0.3); }

.oc-meta {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 14px;
  background: var(--surface-2); border: 1px solid var(--border); border-radius: 12px;
}
.oc-meta-info { display: flex; flex-direction: column; gap: 5px; font-size: 12px; color: var(--text-muted); }
.oc-table { display: inline-flex; align-items: center; gap: 6px; color: var(--text); font-size: 13px; }
.oc-takeaway {
  display: inline-flex; align-items: center; gap: 5px; width: fit-content; padding: 3px 9px; border-radius: 8px;
  background: var(--brand-soft); color: var(--brand-text); font-size: 12px; font-weight: 600;
}
.oc-sub { display: inline-flex; align-items: center; gap: 6px; }

.oc-ring {
  --progress: 100%;
  --ring-color: var(--kitchen-preparing);
  flex-shrink: 0; display: flex; align-items: center; justify-content: center; width: 68px; height: 68px; padding: 5px;
  border-radius: 50%; background: conic-gradient(var(--ring-color) var(--progress), var(--gauge-track) 0);
}
.oc-ring-inner {
  display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; height: 100%;
  border-radius: 50%; background: var(--surface); line-height: 1.1;
}
.oc-ring-val { font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums; }
.oc-ring-sub { font-size: 9.5px; font-weight: 700; color: var(--text-muted); }
.oc-ring--waiting { --ring-color: var(--kitchen-preparing); }
.oc-ring--waiting .oc-ring-sub { color: var(--kitchen-preparing); }
.oc-ring--cooking { --ring-color: var(--oc-amber); }
.oc-ring--cooking .oc-ring-sub { color: var(--gold-text); }
.oc-ring--late { --ring-color: var(--danger); }
.oc-ring--late .oc-ring-val, .oc-ring--late .oc-ring-sub { color: var(--danger); animation: oc-blink 1s step-start infinite; }
.oc-ring--green { --ring-color: var(--kitchen-ready); }
.oc-ring--green .oc-ring-sub { color: var(--kitchen-ready); }
.oc-ring--grey { --ring-color: var(--text-muted); }
@keyframes oc-blink { 50% { opacity: 0.25; } }

.oc-items-head {
  display: flex; justify-content: space-between; padding-bottom: 6px; border-bottom: 1px solid var(--border);
  font-size: 10.5px; font-weight: 700; letter-spacing: 0.05em; color: var(--text-muted);
}
.oc-items { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; min-height: 60px; }
.oc-item { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; font-size: 12.5px; }
.oc-item.is-out { padding: 8px 10px; border: 1px solid rgba(220, 38, 38, 0.25); border-radius: 8px; background: rgba(220, 38, 38, 0.07); }
.oc-item-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.oc-item-name { font-weight: 600; word-break: break-word; }
.oc-item.is-out .oc-item-name { color: var(--danger); }
.is-struck { text-decoration: line-through; }
.oc-tag { align-self: flex-start; padding: 1px 7px; border-radius: 5px; background: var(--danger); color: #fff; font-size: 10px; font-weight: 700; }
.oc-item-qty { font-size: 11.5px; color: var(--text-muted); }
.oc-item-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.oc-item-price { font-weight: 700; font-variant-numeric: tabular-nums; }
.oc-trash { display: inline-flex; padding: 2px; border: 0; background: none; color: var(--danger); cursor: pointer; }
.oc-trash:disabled { opacity: 0.5; cursor: default; }
.oc-empty { text-align: center; font-size: 12px; color: var(--text-muted); }

.oc-foot { display: flex; flex-direction: column; gap: 10px; margin-top: auto; padding-top: 12px; border-top: 1px solid var(--border); }
.oc-total { display: flex; align-items: baseline; justify-content: space-between; }
.oc-total span { font-size: 11px; font-weight: 700; color: var(--text-muted); }
.oc-total strong { font-size: 18px; font-variant-numeric: tabular-nums; }
.oc-cta {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px; width: 100%; padding: 11px 14px;
  border: 0; border-radius: 10px; font: inherit; font-size: 13px; font-weight: 600; text-align: center; box-sizing: border-box;
}
button.oc-cta { cursor: pointer; }
.oc-cta:disabled { opacity: 0.6; cursor: default; }
.oc-cta--primary { background: var(--brand-button); color: #fff; }
.oc-cta--primary:hover:not(:disabled) { background: var(--brand-hover); }
.oc-cta--green { background: var(--kitchen-ready); color: #fff; }
.oc-cta--green:hover:not(:disabled) { filter: brightness(0.95); }
.oc-cta--green-soft { background: rgba(5, 150, 105, 0.1); color: var(--success); border: 1px solid rgba(5, 150, 105, 0.3); }
.oc-cta--red-soft { background: rgba(220, 38, 38, 0.08); color: var(--danger); border: 1px solid rgba(220, 38, 38, 0.28); }
.oc-cta--outline-danger { background: var(--surface); color: var(--danger); border: 1px solid rgba(220, 38, 38, 0.45); }
.oc-cta--purple { background: var(--brand-soft); color: var(--brand-text); }
.oc-cta--amber { background: rgba(245, 158, 11, 0.1); color: var(--gold-text); border: 1px solid rgba(245, 158, 11, 0.3); }
.oc-cta--muted { background: var(--surface-2); color: var(--text-muted); border: 1px solid var(--border); font-weight: 500; }
/* ── Téléphone ── */
@media (max-width: 720px) {
  .oc { padding: 14px; }
  .oc-cta { min-height: 44px; }
  .oc-trash { min-width: 44px; min-height: 44px; align-items: center; justify-content: center; }
}
/* ── Mode sombre : carte OrderCard en crème (cet onglet / composant) ── */
:global([data-theme="dark"] .oc) {
  background: #F3EBDD;
  border-color: rgba(31, 61, 43, 0.18);
  color: #1F3D2B;
}
:global([data-theme="dark"] .oc .oc-meta),
:global([data-theme="dark"] .oc .oc-ring-inner) {
  background: #FAF6EE;
  border-color: rgba(31, 61, 43, 0.14);
}
:global([data-theme="dark"] .oc .oc-table),
:global([data-theme="dark"] .oc .oc-num),
:global([data-theme="dark"] .oc .oc-total strong) {
  color: #1F3D2B;
}
:global([data-theme="dark"] .oc .oc-meta-info),
:global([data-theme="dark"] .oc .oc-items-head),
:global([data-theme="dark"] .oc .oc-item-qty),
:global([data-theme="dark"] .oc .oc-total span),
:global([data-theme="dark"] .oc .oc-empty) {
  color: #5C665F;
}
:global([data-theme="dark"] .oc .oc-items-head),
:global([data-theme="dark"] .oc .oc-foot) {
  border-color: rgba(31, 61, 43, 0.14);
}
:global([data-theme="dark"] .oc .oc-cta--muted) {
  background: #FAF6EE;
  border-color: rgba(31, 61, 43, 0.18);
  color: #5C665F;
}
:global([data-theme="dark"] .oc .oc-cta--outline-danger) {
  background: #FAF6EE;
}
:global([data-theme="dark"] .oc .oc-cta--green-soft) {
  background: rgba(21, 128, 61, 0.16);
  border-color: rgba(21, 128, 61, 0.45);
  color: #14532D;
}
</style>
