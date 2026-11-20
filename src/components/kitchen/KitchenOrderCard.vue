<template>
  <article class="koc">
    <div class="koc-head">
      <span class="koc-number">#{{ order.order_number }}</span>
      <div class="koc-head-right">
        <span v-if="isTakeaway" class="koc-takeaway-tag">
          <ShoppingBag :size="14" />
          À emporter
        </span>
        <span v-else class="koc-table">{{ tableLabel }}</span>
        <span
          v-if="stage === 'preparing' && timing.estimatedMinutes > 0"
          class="koc-badge koc-badge--amber"
        >
          <Timer :size="12" />
          {{ timing.estimatedMinutes }}m
        </span>
      </div>
    </div>

    <div v-if="isTakeaway" class="koc-takeaway">
      <ShoppingBag :size="18" />
      <div>
        <strong>À emporter (à emballer)</strong>
        <span>À emballer en boîtes et sacs isothermes étanches</span>
      </div>
    </div>

    <div v-if="stage !== 'ready' && targetLabel" class="koc-timing">
      <span class="koc-timing-text">
        <Clock :size="14" />
        Prêt visé à <strong>{{ targetLabel }}</strong>
      </span>
      <span class="koc-badge" :class="timing.isLate ? 'koc-badge--red' : 'koc-badge--amber'">
        <template v-if="timing.isLate">En retard</template>
        <template v-else-if="stage === 'preparing' && timing.elapsedMinutes !== null">
          {{ timing.elapsedMinutes }}/{{ timing.estimatedMinutes }}m
        </template>
        <template v-else>Max {{ timing.estimatedMinutes }} min</template>
      </span>
    </div>
    <div v-else-if="stage === 'ready' && readyLabel" class="koc-timing">
      <span class="koc-timing-text">
        Prêt au passe à <strong>{{ readyLabel }}</strong>
      </span>
    </div>

    <div
      v-if="stage === 'preparing' && trackedItems.length > 0"
      class="koc-progress"
      title="Mémo local : non enregistré, perdu au rechargement"
    >
      <div class="koc-progress-row">
        <span>Progression</span>
        <span class="koc-progress-value">{{ progress }}%</span>
      </div>
      <div class="koc-progress-track">
        <div class="koc-progress-bar" :style="{ width: progress + '%' }"></div>
      </div>
    </div>

    <ul class="koc-items">
      <li
        v-for="item in order.items"
        :key="item.id"
        class="koc-item"
        :class="{ 'is-out': item.out_of_stock }"
      >
        <button
          v-if="stage === 'preparing' && !item.out_of_stock"
          type="button"
          class="koc-check"
          :class="{ 'is-done': checked[item.id] }"
          :aria-pressed="!!checked[item.id]"
          @click="toggle(item.id)"
        >
          <Check v-if="checked[item.id]" :size="11" />
        </button>
        <CircleCheck
          v-else-if="stage === 'ready' && !item.out_of_stock"
          :size="15"
          class="koc-ok"
        />

        <div class="koc-item-main">
          <span class="koc-item-line" :class="{ 'is-done': checked[item.id] }">
            <strong class="koc-qty">{{ item.quantity }}x</strong> {{ item.item_name }}
          </span>
                   <span v-if="item.out_of_stock" class="koc-badge koc-badge--red">Rupture</span>
          <span v-if="item.menu_out_of_stock" class="koc-badge koc-badge--red">Indisponible</span>
          <span v-if="optionsLabel(item)" class="koc-item-note">{{ optionsLabel(item) }}</span>
          <span v-if="item.special_instructions" class="koc-item-note koc-item-note--instr">
            <StickyNote :size="12" />
            {{ item.special_instructions }}
          </span>
        </div>

        <button
          v-if="canReport(item)"
          type="button"
          class="koc-rupture"
          title="Signaler une rupture"
          @click.stop="emit('report-out-of-stock', item)"
        >
          <Ban :size="14" />
        </button>
      </li>
    </ul>

        <p v-if="allOutOfStock" class="koc-warning">
      Tous les plats sont en rupture : le serveur doit annuler la commande.
    </p>
    <p v-if="menuBlocked" class="koc-warning">
      Plat indisponible : le serveur doit modifier ou annuler la commande avant son lancement.
    </p>

    <div v-if="primaryAction" class="koc-actions">
      <button
               v-if="primaryAction === 'start'"
        type="button"
        class="koc-btn koc-btn--dark"
        :disabled="busy || menuBlocked"
        :title="menuBlocked ? 'Un plat est indisponible : en attente du serveur' : undefined"
        @click="emit('start', order)"
      >
        <Flame :size="16" class="koc-flame" />
        <span>Lancer la préparation (Start Preparing)</span>
      </button>
      <button
        v-else-if="primaryAction === 'ready'"
        type="button"
        class="koc-btn koc-btn--green"
        :disabled="busy"
        @click="emit('ready', order)"
      >
        <Utensils :size="16" />
        <span>Marquer tous les plats prêts</span>
      </button>
      <button
        v-else
        type="button"
        class="koc-btn koc-btn--brand"
        :disabled="busy"
        @click="emit('call-waiter', order)"
      >
                <Bell :size="16" />
        <span v-if="waiterCalledAt">Serveur prévenu à {{ formatClock(waiterCalledAt) }} (Rappeler)</span>
        <span v-else>Servir en salle (Appeler serveur)</span>
      </button>
    </div>
  </article>
</template>

<script setup>
import { computed, ref } from 'vue'
import { Ban, Bell, Check, CircleCheck, Clock, Flame, ShoppingBag, StickyNote, Timer, Utensils } from '@lucide/vue'
import { formatClock, getReadyAt, getTiming } from '@/utils/kitchenDisplay'

const props = defineProps({
  order: { type: Object, required: true },
  now: { type: Number, required: true },
   busy: { type: Boolean, default: false },
  waiterCalledAt: { type: Number, default: null }, // heure du dernier appel au serveur
})

const emit = defineEmits(['start', 'ready', 'call-waiter', 'report-out-of-stock'])

// Mémo local des plats cochés : non enregistré, aucune route backend par plat
const checked = ref({})
const toggle = (id) => {
  checked.value = { ...checked.value, [id]: !checked.value[id] }
}

const stage = computed(() => props.order.kitchen_stage)
const items = computed(() => props.order.items ?? [])
const trackedItems = computed(() => items.value.filter((item) => !item.out_of_stock))

const isTakeaway = computed(() => props.order.type === 'takeaway' || !props.order.table)
const tableLabel = computed(() => {
  const guests = props.order.guest_count
  return `Table ${props.order.table?.number}` + (guests ? ` · ${guests} pers.` : '')
})

const timing = computed(() => getTiming(props.order, props.now))
const targetLabel = computed(() => (timing.value.targetAt ? formatClock(timing.value.targetAt) : ''))
const readyLabel = computed(() => formatClock(getReadyAt(props.order)))

const progress = computed(() => {
  if (trackedItems.value.length === 0) return 0
  const done = trackedItems.value.filter((item) => checked.value[item.id]).length
  return Math.round((done / trackedItems.value.length) * 100)
})

const pendingCount = computed(() => trackedItems.value.filter((i) => i.kitchen_status === 'pending').length)
const cookingCount = computed(() => trackedItems.value.filter((i) => i.kitchen_status === 'cooking').length)

// Le bouton affiché correspond à ce que le backend accepte ; s'il refuse, son message s'affiche.
const primaryAction = computed(() => {
  if (stage.value === 'ready') return 'call'
  if (pendingCount.value > 0) return 'start'
  if (cookingCount.value > 0) return 'ready'
  return null
})

const allOutOfStock = computed(
  () => items.value.length > 0 && items.value.every((item) => item.out_of_stock),
)
// Un plat pas encore lancé est déclaré en rupture dans le menu : le backend refuse le lancement
const menuBlocked = computed(() => items.value.some((item) => item.menu_out_of_stock))

const canReport = (item) =>
  props.order.status === 'in_progress' &&
  !item.out_of_stock &&
  ['pending', 'cooking'].includes(item.kitchen_status)

// Noms des options seulement : la cuisine n'affiche jamais de prix
const optionsLabel = (item) => (item.options ?? []).map((option) => option.name).join(', ')
</script>

<style scoped>
.koc {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
  color: var(--text);
}
.koc-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.koc-number { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; font-weight: 700; }
.koc-head-right { display: flex; align-items: center; gap: 8px; }
.koc-table { font-size: 12px; font-weight: 700; }
.koc-takeaway-tag { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 800; color: #0284c7; }
.koc-takeaway {
  display: flex; align-items: center; gap: 10px; padding: 10px;
  border: 1px solid rgba(14, 165, 233, 0.3); border-radius: 12px;
  background: rgba(14, 165, 233, 0.1); color: #0369a1;
}
.koc-takeaway strong { display: block; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; }
.koc-takeaway span { font-size: 10px; color: var(--text-muted); }
.koc-timing {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px;
  border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2);
  font-size: 11px; color: var(--text-muted);
}
.koc-timing-text { display: inline-flex; align-items: center; gap: 6px; }
.koc-badge {
  display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 6px;
  font-size: 10px; font-weight: 700; white-space: nowrap;
}
.koc-badge--amber { background: rgba(245, 158, 11, 0.12); color: #b45309; border: 1px solid rgba(245, 158, 11, 0.25); }
.koc-badge--red { background: rgba(220, 38, 38, 0.1); color: var(--danger); border: 1px solid rgba(220, 38, 38, 0.25); }
.koc-progress-row { display: flex; justify-content: space-between; margin-bottom: 4px; font-size: 11px; font-weight: 600; color: var(--text-muted); }
.koc-progress-value { color: var(--kitchen-preparing); font-weight: 700; font-variant-numeric: tabular-nums; }
.koc-progress-track { height: 8px; border-radius: 999px; background: var(--surface-2); border: 1px solid var(--border); overflow: hidden; }
.koc-progress-bar { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #f59e0b, var(--kitchen-preparing)); transition: width 0.3s; }
.koc-items {
  list-style: none; margin: 0; padding: 10px 0 0; border-top: 1px solid var(--border);
  display: flex; flex-direction: column; gap: 8px; font-size: 13px;
}
.koc-item { display: flex; align-items: flex-start; gap: 10px; }
.koc-item-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.koc-item-main .koc-badge { align-self: flex-start; }
.koc-item-line { font-weight: 600; word-break: break-word; }
.koc-item-line.is-done,
.koc-item.is-out .koc-item-line { text-decoration: line-through; color: var(--text-muted); }
.koc-qty { color: var(--kitchen-preparing); margin-right: 2px; }
.koc-item-note { font-size: 11px; color: var(--text-muted); }
.koc-item-note--instr { display: inline-flex; align-items: center; gap: 4px; font-style: italic; color: #b45309; }
.koc-check {
  flex-shrink: 0; width: 18px; height: 18px; margin-top: 1px; padding: 0;
  display: flex; align-items: center; justify-content: center;
  border: 2px solid var(--border); border-radius: 50%; background: transparent; color: #fff; cursor: pointer;
}
.koc-check.is-done { background: var(--kitchen-preparing); border-color: var(--kitchen-preparing); }
.koc-ok { flex-shrink: 0; margin-top: 1px; color: var(--success); }
.koc-rupture {
  flex-shrink: 0; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px;
  border: 1px solid rgba(220, 38, 38, 0.25); border-radius: 8px;
  background: rgba(220, 38, 38, 0.08); color: var(--danger); cursor: pointer;
}
.koc-rupture:hover { background: rgba(220, 38, 38, 0.16); }
.koc-warning { margin: 0; padding: 8px 10px; border-radius: 8px; background: rgba(220, 38, 38, 0.08); color: var(--danger); font-size: 12px; font-weight: 600; }
.koc-actions { padding-top: 4px; }
.koc-btn {
  width: 100%; min-height: 40px; display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 8px 12px; border: 0; border-radius: 12px; color: #fff;
  font: inherit; font-size: 12px; font-weight: 700; cursor: pointer;
}
.koc-btn:disabled { opacity: 0.6; cursor: default; }
.koc-btn--dark { background: #0f172a; }
.koc-btn--dark:hover:not(:disabled) { background: #000; }
.koc-flame { color: #fbbf24; }
.koc-btn--green { background: var(--kitchen-ready); }
.koc-btn--brand { background: var(--brand-button); }
.koc-btn--brand:hover:not(:disabled) { background: var(--brand-hover); }
</style>
