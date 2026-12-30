<template>
  <article class="mic" :class="{ 'is-unavailable': state !== 'available' }">
    <div class="mic-media">
      <img v-if="item.image_url" :src="item.image_url" alt="" class="mic-img" />
      <UtensilsCrossed v-else :size="32" class="mic-placeholder" />
      <span v-if="categoryName" class="mic-category">{{ categoryName }}</span>
      <span v-if="state === 'out_of_stock'" class="mic-tag-out">Épuisé</span>
      <button
        v-else-if="mode === 'manage'"
        type="button"
        class="mic-trash"
        aria-label="Supprimer"
        title="Supprimer du menu"
        :disabled="busy"
        @click="emit('delete', item)"
      >
        <Trash2 :size="14" />
      </button>
    </div>

    <div class="mic-body">
      <div class="mic-title-row">
        <h3 class="mic-name">{{ item.name }}</h3>
        <span class="mic-price">{{ formatPrice(item.price) }}</span>
      </div>
      <p v-if="item.description" class="mic-desc">{{ item.description }}</p>

      <div v-if="state === 'out_of_stock'" class="mic-rupture">
        <div class="mic-rupture-head">
          <span class="mic-rupture-title"><TriangleAlert :size="14" /> Rupture déclarée</span>
          <span class="mic-rupture-date">{{ dateLabel }}</span>
        </div>
        <p v-if="item.out_of_stock_by?.name" class="mic-rupture-line">
          Par : <strong>{{ item.out_of_stock_by.name }}</strong>
        </p>
        <p v-if="item.out_of_stock_reason" class="mic-rupture-reason">« {{ item.out_of_stock_reason }} »</p>
        <button
          v-if="mode === 'manage'"
          type="button"
          class="mic-restock"
          :disabled="busy"
          @click="emit('restock', item)"
        >
          <PackageCheck :size="16" />
          <span>Réapprovisionner &amp; Remettre disponible</span>
        </button>
      </div>
    </div>

    <div class="mic-foot">
      <div class="mic-status">
        <template v-if="mode === 'manage'">
          <button type="button" class="mic-edit" :disabled="busy" @click="emit('edit', item)">
            <Pencil :size="14" />
            <span>Modifier</span>
          </button>
          <span class="mic-switch-label">{{ manageLabel }}</span>
          <button
            type="button"
            role="switch"
            class="mic-switch"
            :class="{ 'is-on': state === 'available' }"
            :aria-checked="state === 'available'"
            :aria-label="'Disponibilité : ' + item.name"
            :disabled="busy || state === 'hidden'"
            @click="onSwitch"
          >
            <span class="mic-switch-knob"></span>
          </button>
        </template>

        <template v-else-if="mode === 'report'">
          <button
            v-if="state === 'available'"
            type="button"
            class="mic-report"
            :disabled="busy"
            @click="emit('report-out-of-stock', item)"
          >
            <TriangleAlert :size="14" />
            <span>Signaler une rupture</span>
          </button>
          <span v-else-if="state === 'out_of_stock'" class="mic-badge mic-badge--amber">Rupture en cours</span>
          <span v-else class="mic-badge mic-badge--muted">Masqué</span>
        </template>

        <template v-else>
          <span v-if="state === 'available'" class="mic-badge mic-badge--green">
            <span class="mic-dot"></span>Disponible en salle
          </span>
          <span v-else-if="state === 'out_of_stock'" class="mic-badge mic-badge--red">
            Épuisé / Non disponible
          </span>
          <span v-else class="mic-badge mic-badge--muted">Masqué</span>
        </template>
      </div>

      <span v-if="ordersLabel" class="mic-orders">
        <ShoppingBag :size="14" />
              <strong title="Commandes des 30 derniers jours">{{ ordersLabel }}</strong>
      </span>
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import { PackageCheck, Pencil, ShoppingBag, Trash2, TriangleAlert, UtensilsCrossed } from '@lucide/vue'
import {
  formatOrdersCount,
  formatOutOfStockDate,
  formatPrice,
  getStockState,
} from '@/utils/menuDisplay'

const props = defineProps({
  item: { type: Object, required: true },
  // 'manage' (gérant, admin), 'report' (cuisinier) ou 'view' (autres) : voir menuMode du store
  mode: { type: String, default: 'view' },
  categoryName: { type: String, default: '' },
  now: { type: Number, required: true },
  busy: { type: Boolean, default: false }, // une action est en cours sur ce plat
})

const emit = defineEmits(['report-out-of-stock', 'restock', 'delete', 'edit'])

const state = computed(() => getStockState(props.item))
const dateLabel = computed(() => formatOutOfStockDate(props.item.out_of_stock_at, props.now))
const ordersLabel = computed(() => formatOrdersCount(props.item.orders_count))
const manageLabel = computed(
  () => ({ available: 'Disponible', out_of_stock: 'Épuisé', hidden: 'Masqué' })[state.value],
)

// Plat disponible : on demande une rupture (avec motif). Plat en rupture : on le remet en vente.
// Un plat masqué ne se change pas ici (l'interrupteur est désactivé).
const onSwitch = () => {
  if (state.value === 'available') emit('report-out-of-stock', props.item)
  else if (state.value === 'out_of_stock') emit('restock', props.item)
}
</script>

<style scoped>
.mic {
  display: flex; flex-direction: column; justify-content: space-between; gap: 16px; padding: 16px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 12px; color: var(--text);
}
.mic.is-unavailable { background: var(--surface-2); }
.mic-media {
  position: relative; height: 176px; display: flex; align-items: center; justify-content: center;
  overflow: hidden; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2);
}
.mic-img { max-width: 85%; max-height: 85%; object-fit: contain; }
.mic.is-unavailable .mic-img { filter: grayscale(40%); opacity: 0.85; }
.mic-placeholder { color: var(--text-muted); opacity: 0.6; }
.mic-category {
  position: absolute; top: 10px; left: 10px; padding: 2px 8px; border: 1px solid var(--border);
  border-radius: 6px; background: var(--surface); color: var(--text-muted); font-size: 11px; font-weight: 600;
}
.mic-tag-out {
  position: absolute; top: 10px; right: 10px; padding: 2px 8px; border-radius: 6px;
  background: #e11d48; color: #fff; font-size: 11px; font-weight: 700;
}
.mic-trash {
  position: absolute; top: 10px; right: 10px; display: flex; padding: 6px; cursor: pointer;
  border: 1px solid var(--border); border-radius: 6px; background: var(--surface); color: var(--text-muted);
}
.mic-trash:hover:not(:disabled) { color: var(--danger); background: var(--bg); }
.mic-trash:disabled { opacity: 0.5; cursor: default; }
.mic-body { display: flex; flex-direction: column; gap: 6px; padding: 0 4px; }
.mic-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.mic-name { margin: 0; min-width: 0; font-size: 16px; font-weight: 700; line-height: 1.3; word-break: break-word; }
.mic-price { flex-shrink: 0; font-size: 16px; font-weight: 700; font-variant-numeric: tabular-nums; }
.mic-desc { margin: 0; font-size: 12px; line-height: 1.5; color: var(--text-muted); }
.mic-rupture {
  display: flex; flex-direction: column; gap: 6px; margin-top: 6px; padding: 10px; font-size: 11px;
  border: 1px solid rgba(245, 158, 11, 0.25); border-radius: 12px;
  background: rgba(245, 158, 11, 0.1); color: #b45309;
}
.mic-rupture-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.mic-rupture-title { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; }
.mic-rupture-date { font-size: 10px; opacity: 0.85; }
.mic-rupture-line { margin: 0; padding-left: 20px; }
.mic-rupture-reason { margin: 0; padding-left: 20px; font-size: 10px; font-style: italic; }
.mic-restock {
  display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%; margin-top: 2px;
  padding: 6px 12px; border: 0; border-radius: 8px; background: #059669; color: #fff;
  font: inherit; font-size: 12px; font-weight: 600; cursor: pointer;
}
.mic-restock:hover:not(:disabled) { background: #047857; }
.mic-restock:disabled { opacity: 0.6; cursor: default; }
.mic-foot {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 16px 4px 0; border-top: 1px solid var(--border);
}
.mic-status { display: flex; align-items: center; gap: 12px; }
.mic-switch-label { font-size: 12px; font-weight: 600; color: var(--text-muted); }
.mic-switch {
  position: relative; width: 44px; height: 24px; padding: 0; cursor: pointer;
  border: 0; border-radius: 999px; background: var(--border); transition: background 0.2s;
}
.mic-switch.is-on { background: var(--brand-button); }
.mic-switch:disabled { opacity: 0.5; cursor: default; }
.mic-switch-knob {
  position: absolute; top: 4px; left: 4px; width: 16px; height: 16px; border-radius: 50%;
  background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2); transition: transform 0.2s;
}
.mic-switch.is-on .mic-switch-knob { transform: translateX(20px); }
.mic-report {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; cursor: pointer;
  border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 8px;
  background: rgba(245, 158, 11, 0.15); color: #b45309; font: inherit; font-size: 12px; font-weight: 600;
}
.mic-report:hover:not(:disabled) { background: #d97706; color: #fff; }
.mic-report:disabled { opacity: 0.6; cursor: default; }
.mic-badge {
  display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px;
  font-size: 12px; font-weight: 600; border: 1px solid transparent;
}
.mic-badge--green { background: rgba(16, 185, 129, 0.15); color: #047857; border-color: rgba(16, 185, 129, 0.25); }
.mic-badge--red { background: rgba(244, 63, 94, 0.15); color: #be123c; border-color: rgba(244, 63, 94, 0.25); }
.mic-badge--amber { background: rgba(245, 158, 11, 0.15); color: #b45309; border-color: rgba(245, 158, 11, 0.25); }
.mic-badge--muted { background: var(--surface-2); color: var(--text-muted); border-color: var(--border); }
.mic-dot { width: 8px; height: 8px; border-radius: 50%; background: #10b981; }
.mic-orders { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; color: var(--text-muted); }
.mic-orders strong { font-size: 12px; color: var(--text); font-variant-numeric: tabular-nums; }
/* ── Téléphone ── */
@media (max-width: 720px) {
  .mic { padding: 12px; gap: 12px; }
  .mic-media { height: 150px; }
  .mic-trash { padding: 12px; }
  .mic-foot { flex-wrap: wrap; }
  .mic-report, .mic-restock { min-height: 44px; }
}
.mic-edit {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; cursor: pointer;
  border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2);
  color: var(--text); font: inherit; font-size: 12px; font-weight: 600;
}
.mic-edit:hover:not(:disabled) { border-color: var(--brand); }
.mic-edit:disabled { opacity: 0.5; cursor: default; }
@media (max-width: 720px) {
  .mic-edit { min-height: 44px; }
}
</style>
