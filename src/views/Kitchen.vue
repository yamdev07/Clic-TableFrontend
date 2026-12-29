<template>
  <div class="kitchen-view">
    <header class="kv-header">
      <div>
        <div class="kv-title-row">
          <h1>Écran Cuisine (KDS)</h1>
          <span v-if="restaurantName" class="kv-restaurant">{{ restaurantName }}</span>
        </div>
        <p class="kv-date">{{ todayLabel }}</p>
      </div>

      <label class="kv-search">
        <Search :size="16" />
        <input v-model="search" type="search" placeholder="Rechercher plat, table…" />
      </label>
    </header>

    <section class="kv-stats">
      <div class="kv-stat">
        <div>
          <span class="kv-stat-label">Nouvelles commandes</span>
          <strong class="kv-stat-value">{{ pad(counts.pending) }}</strong>
        </div>
        <span class="kv-stat-icon kv-stat-icon--pending"><Receipt :size="18" /></span>
      </div>
      <div class="kv-stat">
        <div>
          <span class="kv-stat-label">En préparation</span>
          <strong class="kv-stat-value">{{ pad(counts.preparing) }}</strong>
        </div>
        <span class="kv-stat-icon kv-stat-icon--preparing"><Flame :size="18" /></span>
      </div>
      <div class="kv-stat">
        <div>
          <span class="kv-stat-label">Commandes prêtes au passe</span>
          <strong class="kv-stat-value">{{ pad(counts.ready) }}</strong>
        </div>
        <span class="kv-stat-icon kv-stat-icon--ready"><CircleCheck :size="18" /></span>
      </div>
    </section>

    <div class="kv-toolbar">
      <div class="kv-filters">
        <button
          v-for="filter in filters"
          :key="filter.key"
          type="button"
          class="kv-chip"
          :class="[`kv-chip--${filter.key}`, { 'is-active': activeFilter === filter.key }]"
          @click="activeFilter = filter.key"
        >
          <component :is="filter.icon" :size="14" />
          <span>{{ filter.label }} ({{ filter.count }})</span>
        </button>
      </div>
      <div class="kv-toolbar-actions">
        <button type="button" class="kv-btn" :disabled="refreshing" @click="refresh">
          <RefreshCw :size="14" :class="{ spinning: refreshing }" />
          <span>Actualiser</span>
        </button>
        <router-link v-if="canSeeDashboard" to="/" class="kv-btn kv-btn--outline">
          <span>Tableau de bord</span>
          <ChevronRight :size="14" />
        </router-link>
      </div>
    </div>

    <div v-if="loading" class="kv-grid" aria-busy="true">
      <div v-for="n in 3" :key="n" class="kv-column">
        <div class="kv-skeleton">
          <div class="sk sk-btn sk-full"></div>
          <div class="sk sk-big sk-full"></div>
          <div class="sk sk-big sk-full"></div>
        </div>
      </div>
    </div>

    <div v-else class="kv-grid">
      <section v-for="column in columns" :key="column.key" class="kv-column">
        <header class="kv-column-header" :class="`kv-column-header--${column.key}`">
          <h2>
            <component :is="column.icon" :size="16" />
            {{ column.title }}
          </h2>
          <span class="kv-count">{{ column.orders.length }}</span>
        </header>
        <div class="kv-column-body">
          <p v-if="column.orders.length === 0" class="kv-empty">{{ column.empty }}</p>
                    <KitchenOrderCard
            v-for="order in column.orders"
            :key="order.id"
            :order="order"
            :now="now"
            :busy="busyOrderIds.includes(order.id)"
            :waiter-called-at="calledAt[order.id] ?? null"
            @start="onStart"
            @ready="onReady"
            @call-waiter="onCallWaiter"
            @report-out-of-stock="(item) => onReportOutOfStock(order, item)"
          />
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import {
  ChevronRight,
  CircleCheck,
  Flame,
  Receipt,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Utensils,
} from '@lucide/vue'
import KitchenOrderCard from '@/components/kitchen/KitchenOrderCard.vue'
import { useAuthStore } from '@/stores/auth'
import { useKitchenStore } from '@/stores/kitchen'
import { useEcho } from '@/composables/useEcho'
import { RESTAURANT_TIMEZONE, matchesSearch } from '@/utils/kitchenDisplay'

const authStore = useAuthStore()
const kitchenStore = useKitchenStore()
const { counts, loading, busyOrderIds } = storeToRefs(kitchenStore)
const search = ref('')
const activeFilter = ref('all')
const refreshing = ref(false)
const now = ref(Date.now())

const restaurantName = computed(() => authStore.user?.restaurant?.name ?? '')
const canSeeDashboard = computed(() => authStore.canAccess('Dashboard'))

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: RESTAURANT_TIMEZONE,
})
const todayLabel = computed(() => {
  const text = dateFormatter.format(now.value)
  return text.charAt(0).toUpperCase() + text.slice(1)
})

const pad = (n) => String(n).padStart(2, '0')

const filters = computed(() => [
  { key: 'all', label: 'Toutes', icon: SlidersHorizontal, count: counts.value.all },
  { key: 'pending', label: 'En attente', icon: Receipt, count: counts.value.pending },
  { key: 'preparing', label: 'En préparation', icon: Flame, count: counts.value.preparing },
  { key: 'ready', label: 'Prêtes', icon: Utensils, count: counts.value.ready },
])

const visible = (orders) => orders.filter((order) => matchesSearch(order, search.value))

const columns = computed(() =>
  [
    {
      key: 'pending',
      title: 'En attente (Queued)',
      icon: Receipt,
      orders: visible(kitchenStore.pendingOrders),
      empty: 'Aucune commande en attente de lancement',
    },
    {
      key: 'preparing',
      title: 'En préparation (Preparing)',
      icon: Flame,
      orders: visible(kitchenStore.preparingOrders),
      empty: 'Aucune préparation en cours',
    },
    {
      key: 'ready',
      title: 'Prêtes au passe (Ready)',
      icon: Utensils,
      orders: visible(kitchenStore.readyOrders),
      empty: 'Aucune commande prête au passe',
    },
  ].filter((column) => activeFilter.value === 'all' || activeFilter.value === column.key),
)
// Heure du dernier appel au serveur, par commande (seulement affichage : rien n'est enregistré)
const calledAt = ref({})

const onStart = (order) => kitchenStore.startOrder(order.id)
const onReady = (order) => kitchenStore.markOrderReady(order.id)

async function onCallWaiter(order) {
  const ok = await kitchenStore.callWaiter(order.id)
  if (ok) calledAt.value = { ...calledAt.value, [order.id]: Date.now() }
}

async function onReportOutOfStock(order, item) {
  const confirmed = window.confirm(
    `Signaler la rupture de « ${item.item_name} » ?\n\n` +
      'Le plat sera retiré du menu pour tout le restaurant et de cette commande. ' +
      'La cuisine ne peut pas annuler cette action.',
  )
  if (!confirmed) return
  await kitchenStore.reportOutOfStock(order.id, item.id)
}

async function refresh() {
  refreshing.value = true
  await kitchenStore.loadOrders()
  now.value = Date.now()
  refreshing.value = false
}

// ── Temps réel : abonnement dès que le restaurant de l'utilisateur est connu ──
const { subscribeKitchen, disconnect: disconnectEcho } = useEcho()

const restaurantId = computed(() => authStore.user?.restaurant_id ?? null)

watch(
  restaurantId,
  async (id) => {
    disconnectEcho() // abandonne l'abonnement précédent, ou celui encore en cours d'ouverture
    if (!id) return

    const channel = await subscribeKitchen(id, {
      'kitchen.order.updated': (order) => kitchenStore.handleOrderUpdated(order),
      'order.cancelled': (payload) => kitchenStore.handleOrderCancelled(payload),
      'order.received': () => kitchenStore.handleOrderReceived(),
    })

    // Des événements ont pu partir avant que l'abonnement soit actif : on se resynchronise une fois
    if (channel) kitchenStore.loadOrders()
  },
  { immediate: true },
)

let clockTimer = null
let refreshTimer = null

onMounted(() => {
  kitchenStore.loadOrders()
  // Les minutes écoulées et les retards se mettent à jour toutes les 30 secondes
  clockTimer = setInterval(() => {
    now.value = Date.now()
  }, 30000)
  // Rechargement de secours toutes les 15 s, au cas où un événement temps réel serait perdu
  refreshTimer = setInterval(() => kitchenStore.loadOrders(), 15000)
})

onBeforeUnmount(() => {
  clearInterval(clockTimer)
  clearInterval(refreshTimer)
  disconnectEcho()
})
</script>

<style scoped>
.kitchen-view {
  min-height: 100vh;
  padding: 24px 32px 40px;
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-sans);
}
.kv-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 20px; }
.kv-title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.kv-title-row h1 { margin: 0; font-family: var(--font-serif); font-size: 28px; font-weight: 400; color: var(--text); }
.kv-restaurant { padding: 2px 10px; border-radius: 999px; background: var(--brand-soft); color: var(--brand-text); font-size: 12px; font-weight: 600; }
.kv-date { margin: 4px 0 0; font-size: 13px; color: var(--text-muted); }
.kv-search {
  display: flex; align-items: center; gap: 8px; flex: 0 1 380px; min-width: 240px; height: 40px; padding: 0 12px;
  border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); color: var(--text-muted);
}
.kv-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: 13px; }

.kv-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 20px; }
.kv-stat {
  display: flex; align-items: center; justify-content: space-between; padding: 16px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
}
.kv-stat-label { display: block; font-size: 12px; font-weight: 600; color: var(--text-muted); }
.kv-stat-value { display: block; margin-top: 4px; font-size: 28px; font-weight: 700; font-variant-numeric: tabular-nums; }
.kv-stat-icon { display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 10px; }
.kv-stat-icon--pending { background: rgba(107, 33, 168, 0.12); color: var(--kitchen-queued); }
.kv-stat-icon--preparing { background: rgba(234, 88, 12, 0.12); color: var(--kitchen-preparing); }
.kv-stat-icon--ready { background: rgba(21, 128, 61, 0.12); color: var(--kitchen-ready); }

.kv-toolbar {
  display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  padding-bottom: 14px; margin-bottom: 20px; border-bottom: 1px solid var(--border);
}
.kv-filters { display: flex; gap: 8px; flex-wrap: wrap; }
.kv-chip {
  display: inline-flex; align-items: center; gap: 8px; min-height: 38px; padding: 0 14px;
  border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--text-muted);
  font: inherit; font-size: 12px; font-weight: 600; cursor: pointer;
}
.kv-chip:hover { color: var(--text); }
.kv-chip.is-active { color: #fff; }
.kv-chip.is-active.kv-chip--all,
.kv-chip.is-active.kv-chip--preparing { background: var(--kitchen-preparing); border-color: var(--kitchen-preparing); }
.kv-chip.is-active.kv-chip--pending { background: var(--kitchen-queued); border-color: var(--kitchen-queued); }
.kv-chip.is-active.kv-chip--ready { background: var(--kitchen-ready); border-color: var(--kitchen-ready); }
.kv-toolbar-actions { display: flex; gap: 10px; }
.kv-btn {
  display: inline-flex; align-items: center; gap: 6px; min-height: 38px; padding: 0 12px;
  border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--text);
  font: inherit; font-size: 12px; font-weight: 600; text-decoration: none; cursor: pointer;
}
.kv-btn:hover:not(:disabled) { background: var(--surface-2); }
.kv-btn:disabled { opacity: 0.6; cursor: default; }
.kv-btn--outline { border-color: var(--brand-text); color: var(--brand-text); }
.kv-btn--outline:hover { background: var(--brand-soft); }
.spinning { animation: kv-spin 0.9s linear infinite; }
@keyframes kv-spin { to { transform: rotate(360deg); } }

.kv-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 24px; align-items: start; }
.kv-column {
  min-width: 0; display: flex; flex-direction: column; overflow: hidden;
  border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2);
}
.kv-column-header { display: flex; align-items: center; justify-content: space-between; padding: 14px; color: #fff; }
.kv-column-header h2 { display: flex; align-items: center; gap: 10px; margin: 0; font-family: var(--font-sans); font-size: 14px; font-weight: 700; }
.kv-column-header--pending { background: var(--kitchen-queued); }
.kv-column-header--preparing { background: var(--kitchen-preparing); }
.kv-column-header--ready { background: var(--kitchen-ready); }
.kv-count {
  min-width: 24px; padding: 2px 8px; border-radius: 999px; background: rgba(255, 255, 255, 0.2);
  font-size: 12px; font-weight: 800; text-align: center; font-variant-numeric: tabular-nums;
}
.kv-column-body { display: flex; flex-direction: column; gap: 12px; padding: 8px; min-height: 320px; }
.kv-skeleton { padding: 12px; }
.kv-empty { margin: 0; padding: 32px 12px; text-align: center; font-size: 12px; font-style: italic; color: var(--text-muted); }
/* ── Téléphone ── */
@media (max-width: 720px) {
  .kitchen-view { padding: 16px 12px 32px; }
  .kv-title-row h1 { font-size: 22px; }
  .kv-search { flex: 1 1 100%; min-width: 0; height: 44px; }
  .kv-stats { grid-template-columns: 1fr; gap: 10px; }
  .kv-grid { grid-template-columns: 1fr; gap: 16px; }
  .kv-column-body { min-height: 120px; }
  .kv-chip, .kv-btn { min-height: 44px; }
  .kv-toolbar-actions { width: 100%; }
  .kv-toolbar-actions .kv-btn { flex: 1; justify-content: center; }
}
/* ── Mode sombre : fond crème, cartes et colonnes foncées (cet onglet seulement) ── */
:global([data-theme="dark"] .kitchen-view) { background: #F3EBDD; }
:global([data-theme="dark"] .kitchen-view .kv-title-row h1) { color: #1F3D2B; }
:global([data-theme="dark"] .kitchen-view .kv-date) { color: #5C665F; }
:global([data-theme="dark"] .kitchen-view .kv-toolbar) { border-bottom-color: rgba(31, 61, 43, 0.16); }
:global([data-theme="dark"] .kitchen-view .kv-btn--outline) {
  border-color: #1F3D2B;
  color: #1F3D2B;
  background: transparent;
}
:global([data-theme="dark"] .kitchen-view .kv-btn--outline:hover) {
  background: rgba(31, 61, 43, 0.08);
}
</style>
