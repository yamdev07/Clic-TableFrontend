<template>
  <div class="orders-view">
    <header class="or-header">
      <div>
        <h1>Commandes de salle</h1>
        <p>Suivi des tickets de salle, progression en cuisine et demandes d'encaissement</p>
      </div>
                <span v-if="readOnly" class="or-readonly" data-test="read-only-badge">Lecture seule</span>
      <button v-else type="button" class="or-new" data-test="new-order" @click="openNewOrder">
        <Plus :size="16" />
        <span>Nouvelle commande</span>
      </button>
    </header>

    <OrderAlerts v-if="!readOnly" :alerts="alerts" @serve="onServe" @remove="onRemove" @cancel="cancelTarget = $event" />

    <section class="or-kpis">
      <div class="or-kpi">
        <div>
          <span class="or-kpi-label">Commandes en attente</span>
          <strong class="or-kpi-value">{{ pad(counts.open) }}</strong>
        </div>
        <span class="or-kpi-icon or-kpi-icon--open"><Clock :size="18" /></span>
      </div>
      <div class="or-kpi">
        <div>
          <span class="or-kpi-label">En cours de préparation</span>
          <strong class="or-kpi-value">{{ pad(counts.in_progress) }}</strong>
        </div>
        <span class="or-kpi-icon or-kpi-icon--preparing"><Flame :size="18" /></span>
      </div>
      <div class="or-kpi">
        <div>
          <span class="or-kpi-label">Prêtes à servir au passe</span>
          <strong class="or-kpi-value">{{ pad(counts.ready) }}</strong>
        </div>
        <span class="or-kpi-icon or-kpi-icon--ready"><Utensils :size="18" /></span>
      </div>
      <div class="or-kpi or-kpi--day">
        <div class="or-kpi-top">
          <span class="or-kpi-label">Commandes du jour</span>
          <strong class="or-kpi-total">{{ today.total }}</strong>
        </div>
        <div class="or-bar"><div class="or-bar-fill" :style="{ width: today.percent + '%' }"></div></div>
        <div class="or-kpi-foot">
          <span>Service en cours</span>
          <span class="or-kpi-link">{{ today.total }} enregistrée{{ today.total !== 1 ? 's' : '' }}</span>
        </div>
      </div>
    </section>

    <section class="or-panel">
      <div class="or-panel-head">
        <div class="or-panel-title">
          <h2>Commandes Actives (Active Order)</h2>
          <span class="or-count">{{ filteredOrders.length }}</span>
        </div>
        <div class="or-controls">
          <label class="or-search">
            <Search :size="15" />
            <input v-model="search" type="search" placeholder="Rechercher…" />
          </label>
          <div class="or-toggle">
            <button
              type="button"
              :class="{ active: view === 'grid' }"
              aria-label="Vue cartes"
              title="Vue cartes"
              @click="view = 'grid'"
            >
              <LayoutGrid :size="15" />
            </button>
            <button
              type="button"
              :class="{ active: view === 'list' }"
              aria-label="Vue liste"
              title="Vue liste"
              @click="view = 'list'"
            >
              <List :size="15" />
            </button>
          </div>
        </div>
      </div>

      <div class="or-chips">
        <button
          v-for="filter in FILTERS"
          :key="filter.key"
          type="button"
          class="or-chip"
          :class="[`or-chip--${filter.key}`, { active: activeFilter === filter.key }]"
          :aria-pressed="activeFilter === filter.key"
          @click="activeFilter = filter.key"
        >
          <component :is="filter.icon" :size="14" />
          <span>{{ filter.label }}<template v-if="filter.count"> ({{ counts[filter.key] }})</template></span>
        </button>
      </div>

      <div v-if="loading" class="or-grid" aria-busy="true">
        <div v-for="n in 3" :key="n" class="sk sk-big sk-full"></div>
      </div>
      <p v-else-if="filteredOrders.length === 0" class="or-empty">Aucune commande trouvée</p>
      <div v-else-if="view === 'grid'" class="or-grid">
        <OrderCard
          v-for="order in filteredOrders"
          :key="order.id"
          :order="order"
          :now="now"
          :menu-out-ids="menuOutSet"
          :busy="busyOrderIds.includes(order.id)"
          :read-only="readOnly"
          @serve="onServe"
          @cancel="cancelTarget = $event"
          @remove="onRemove"
          @collect="openCollection"
        />
      </div>
      <div v-else class="or-table-wrap">
        <table class="or-table">
          <thead>
            <tr>
              <th class="sortable" @click="sortBy('order_number')">N° TICKET</th>
              <th>TABLE / SERVICE</th>
              <th class="sortable" @click="sortBy('created_at')">HEURE</th>
              <th>SERVEUR</th>
              <th>ARTICLES</th>
              <th class="sortable" @click="sortBy('total')">TOTAL</th>
              <th>STATUT</th>
              <th>ACTION</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="order in filteredOrders" :key="order.id">
              <td class="or-mono">#{{ order.order_number }}</td>
              <td>
                <span v-if="isTakeaway(order)" class="or-takeaway"><ShoppingBag :size="13" /> À emporter</span>
                <span v-else>
                                    <strong>Table {{ order.table.number }}<template v-if="order.table.space"> · {{ order.table.space }}</template></strong
                  ><template v-if="order.guest_count"> · {{ order.guest_count }} pers.</template>
                </span>
              </td>
              <td>{{ formatDateTime(order.created_at) }}</td>
              <td>{{ order.user?.name }}</td>
              <td class="or-muted">{{ summarizeItems(order.items) }}</td>
              <td class="or-strong">{{ formatPrice(order.total) }}</td>
              <td>
                <span class="or-badge" :class="`or-badge--${displayStatus(order)}`">
                  {{ STATUS_LABELS[displayStatus(order)] }}
                </span>
              </td>
                           <td>
                <span v-if="readOnly" class="or-hint">—</span>
                <button
                  v-else-if="order.status === 'ready'"
                  type="button"
                  class="or-row-btn or-row-btn--primary"
                  @click="onServe(order)"
                >
                  Confirmer le service
                </button>
                <template v-else-if="order.status === 'served'">
                  <span v-if="order.pending_collection_request_id" class="or-hint">Demande transmise ⏳</span>
                  <button v-else type="button" class="or-row-btn or-row-btn--primary" @click="openCollection(order)">
                    Demander encaissement
                  </button>
                </template>
                <div v-else-if="canShowCancel(order)" class="or-row-actions">
                  <button type="button" class="or-row-btn or-row-btn--danger" @click="cancelTarget = order">
                    <XCircle :size="13" /><span>Annuler</span>
                  </button>
                  <span class="or-hint">
                    {{ displayStatus(order) === 'draft' ? 'Non envoyée' : 'Attente cuisinier' }}
                  </span>
                </div>
                <span v-else-if="order.status === 'paid'" class="or-paid">Payée <Check :size="13" /></span>
                <span v-else class="or-hint">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <div v-if="showNewOrder" class="or-overlay">
      <div class="or-modal" role="dialog" aria-modal="true" aria-labelledby="or-new-title">
        <header class="or-modal-head">
          <div>
            <p class="or-eyebrow">Créer</p>
            <h2 id="or-new-title">Nouvelle commande</h2>
          </div>
          <button type="button" class="or-close" aria-label="Fermer" @click="showNewOrder = false">
            <X :size="18" />
          </button>
        </header>
        <p class="or-hint">Sélectionnez une table pour démarrer une nouvelle commande.</p>
        <p v-if="tables.length === 0" class="or-empty">Aucune table trouvée</p>
        <div v-else class="or-tables">
          <button
            v-for="table in tables"
            :key="table.id"
            type="button"
            class="or-table-btn"
            :class="{ selected: newOrderTableId === table.id }"
            @click="newOrderTableId = table.id"
          >
            <strong>{{ table.number }}</strong>
            <span>{{ table.capacity }}p</span>
            <em v-if="table.status === 'occupied'">Occupée</em>
          </button>
        </div>
        <footer class="or-modal-foot">
          <button type="button" class="or-btn or-btn--ghost" @click="showNewOrder = false">Annuler</button>
          <button type="button" class="or-btn or-btn--primary" :disabled="!newOrderTableId" @click="startOrder">
            Démarrer la commande
          </button>
        </footer>
      </div>
    </div>

    <CancelOrderModal
      v-if="cancelTarget"
      :order="cancelTarget"
      :busy="busyOrderIds.includes(cancelTarget.id)"
      @confirm="confirmCancel"
      @cancel="cancelTarget = null"
    />

    <CollectionRequestModal
      :order="collectionOrder"
      :current-user-name="authStore.userName"
      :submitting="submittingCollection"
      :payment-numbers="paymentNumbers"
      @close="closeCollection"
      @submit="submitCollection"
    />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import {
  Check,
  CheckCircle2,
  Clock,
  Flame,
  LayoutGrid,
  List,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Utensils,
  X,
  XCircle,
} from '@lucide/vue'
import OrderAlerts from '@/components/orders/OrderAlerts.vue'
import OrderCard from '@/components/orders/OrderCard.vue'
import CancelOrderModal from '@/components/orders/CancelOrderModal.vue'
import CollectionRequestModal from '@/components/orders/CollectionRequestModal.vue'
import { toast } from '@/composables/useNotif'
import { useEcho } from '@/composables/useEcho'
import { useAuthStore } from '@/stores/auth'
import { useWaiterStore } from '@/stores/waiter'
import { canActOnOrders } from '@/utils/orderAccess'
import { formatPrice } from '@/utils/menuDisplay'
import {
  STATUS_LABELS,
  canShowCancel,
  countByStatus,
  deriveAlerts,
  displayStatus,
  formatDateTime,
  isTakeaway,
  matchesSearch,
  sortOrders,
  summarizeItems,
  todayStats,
} from '@/utils/ordersDisplay'

const router = useRouter()
const authStore = useAuthStore()
const waiterStore = useWaiterStore()
// Le caissier consulte les commandes sans pouvoir agir dessus
const readOnly = computed(() => !canActOnOrders(authStore.user?.role))
const { orders, tables, paymentNumbers, loading, busyOrderIds, submittingCollection, menuOutSet } =
  storeToRefs(waiterStore)

const FILTERS = [
  { key: 'all', label: 'Toutes', icon: SlidersHorizontal, count: true },
  { key: 'open', label: 'En attente', icon: Clock, count: true },
  { key: 'in_progress', label: 'En préparation', icon: Flame, count: true },
  { key: 'ready', label: 'Prêtes', icon: Utensils, count: true },
  { key: 'served', label: 'Servies', icon: CheckCircle2, count: false },
  { key: 'paid', label: 'Payées', icon: CheckCircle2, count: false },
  { key: 'cancelled', label: 'Annulées', icon: XCircle, count: true },
]

const view = ref('grid')
const search = ref('')
const activeFilter = ref('all')
const sortKey = ref('created_at')
const sortDir = ref(-1)
const now = ref(Date.now())
const cancelTarget = ref(null)
const collectionOrder = ref(null)
const showNewOrder = ref(false)
const newOrderTableId = ref(null)

const pad = (n) => String(n).padStart(2, '0')

const alerts = computed(() => deriveAlerts(orders.value, menuOutSet.value))
const counts = computed(() => countByStatus(orders.value))
const today = computed(() => todayStats(orders.value, now.value))

const filteredOrders = computed(() => {
  const list = orders.value.filter(
    (order) =>
      (activeFilter.value === 'all' || displayStatus(order) === activeFilter.value) &&
      matchesSearch(order, search.value),
  )
  return sortOrders(list, sortKey.value, sortDir.value)
})

function sortBy(key) {
  if (sortKey.value === key) sortDir.value = -sortDir.value
  else {
    sortKey.value = key
    sortDir.value = -1
  }
}

// api.js affiche déjà les erreurs : ici seulement les messages de réussite
async function onServe(order) {
  const ok = await waiterStore.markServed(order.id)
  if (ok) toast.success(`Service confirmé pour #${order.order_number}`)
}

async function onRemove(order, item) {
  const ok = await waiterStore.removeItem(order.id, item.id)
  if (ok) toast.success(`« ${item.item_name} » retiré de la commande`)
}

async function confirmCancel() {
  const order = cancelTarget.value
  if (!order) return
  const ok = await waiterStore.cancelOrder(order.id)
  cancelTarget.value = null
  if (ok) toast.success(`Commande #${order.order_number} annulée`)
}

function openCollection(order) {
  collectionOrder.value = order
  waiterStore.loadPaymentNumbers()
}

function closeCollection() {
  if (!submittingCollection.value) collectionOrder.value = null
}

async function submitCollection(payload) {
  const order = collectionOrder.value
  if (!order) return
  const ok = await waiterStore.createCollectionRequest(payload)
  if (ok) {
    toast.success(`Demande d'encaissement transmise pour #${order.order_number}`)
    collectionOrder.value = null
  }
}

function openNewOrder() {
  newOrderTableId.value = null
  showNewOrder.value = true
  waiterStore.loadTables()
}

function startOrder() {
  if (!newOrderTableId.value) return
  const tableId = newOrderTableId.value
  showNewOrder.value = false
  router.push(`/orders/new/${tableId}`)
}

// ── Temps réel : abonnement dès que le restaurant de l'utilisateur est connu ──
const { subscribeRestaurant, disconnect: disconnectEcho } = useEcho()
const restaurantId = computed(() => authStore.user?.restaurant_id ?? null)

watch(
  restaurantId,
  async (id) => {
    disconnectEcho() // abandonne l'abonnement précédent, ou celui encore en cours d'ouverture
    if (!id) return

    const reload = () => waiterStore.handleRealtimeEvent()
    const channel = await subscribeRestaurant(id, {
      'order.status.changed': reload,
      'waiter.call.requested': reload,
      'order.item.out_of_stock': reload,
      'menu.item.out_of_stock': reload,
      'order.received': reload,
    })

    // Des événements ont pu partir avant que l'abonnement soit actif : on se resynchronise une fois
    if (channel) waiterStore.refresh()
  },
  { immediate: true },
)

let clockTimer = null
let reloadTimer = null

onMounted(() => {
  waiterStore.refresh()
  // Les chronos avancent chaque seconde ; rechargement de secours toutes les 30 s
  clockTimer = setInterval(() => {
    now.value = Date.now()
  }, 1000)
  reloadTimer = setInterval(() => waiterStore.refresh(), 30000)
})

onBeforeUnmount(() => {
  clearInterval(clockTimer)
  clearInterval(reloadTimer)
  disconnectEcho()
})
</script>

<style scoped>
.orders-view {
  display: flex; flex-direction: column; gap: 18px; min-height: 100vh; padding: 28px 32px;
  background: var(--bg); color: var(--text); font-family: var(--font-sans);
}
.or-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.or-header h1 { margin: 0 0 4px; font-family: var(--font-serif); font-size: 28px; font-weight: 400; }
.or-header p { margin: 0; font-size: 13px; color: var(--text-muted); }
.or-new {
  display: inline-flex; align-items: center; gap: 8px; padding: 11px 18px; border: 0; border-radius: 10px;
  background: var(--brand-button); color: #fff; font: inherit; font-size: 13.5px; font-weight: 600; cursor: pointer;
}
.or-new:hover { background: var(--brand-hover); }

.or-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.or-kpi {
  display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 18px 20px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 14px;
}
.or-kpi-label { display: block; margin-bottom: 4px; font-size: 12.5px; color: var(--text-muted); }
.or-kpi-value { display: block; font-size: 28px; line-height: 1.1; font-variant-numeric: tabular-nums; }
.or-kpi-icon { display: grid; place-items: center; flex-shrink: 0; width: 38px; height: 38px; border-radius: 10px; }
.or-kpi-icon--open { background: rgba(245, 158, 11, 0.12); color: var(--gold-text); }
.or-kpi-icon--preparing { background: rgba(234, 88, 12, 0.12); color: var(--kitchen-preparing); }
.or-kpi-icon--ready { background: rgba(21, 128, 61, 0.12); color: var(--kitchen-ready); }
.or-kpi--day { flex-direction: column; align-items: stretch; justify-content: center; gap: 10px; }
.or-kpi-top, .or-kpi-foot { display: flex; align-items: center; justify-content: space-between; }
.or-kpi-top .or-kpi-label { margin: 0; font-weight: 600; color: var(--text); }
.or-kpi-total { font-size: 22px; font-variant-numeric: tabular-nums; }
.or-bar { height: 6px; overflow: hidden; border-radius: 99px; background: var(--gauge-track); }
.or-bar-fill { height: 100%; border-radius: 99px; background: var(--brand); }
.or-kpi-foot { font-size: 12px; color: var(--text-muted); }
.or-kpi-link { color: var(--brand-text); font-weight: 600; }

.or-panel { display: flex; flex-direction: column; gap: 16px; padding: 22px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.or-panel-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.or-panel-title { display: flex; align-items: center; gap: 10px; }
.or-panel-title h2 { margin: 0; font-family: var(--font-serif); font-size: 20px; font-weight: 400; }
.or-count { padding: 2px 9px; border-radius: 99px; background: var(--brand-soft); color: var(--brand-text); font-size: 12px; font-weight: 700; }
.or-controls { display: flex; align-items: center; gap: 10px; }
.or-search {
  display: flex; align-items: center; gap: 8px; padding: 8px 12px; background: var(--surface-2);
  border: 1px solid var(--border); border-radius: 10px; color: var(--text-muted);
}
.or-search input { width: 190px; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: 13px; }
.or-toggle { display: flex; overflow: hidden; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); }
.or-toggle button { display: inline-flex; padding: 8px 11px; border: 0; background: transparent; color: var(--text-muted); cursor: pointer; }
.or-toggle button.active { background: var(--text); color: var(--surface); }

.or-chips { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 4px; border-top: 1px solid var(--border); }
.or-chip {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; border: 1px solid var(--border); border-radius: 99px;
  background: var(--surface); color: var(--text-muted); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer;
}
.or-chip.active { background: var(--text); color: var(--surface); border-color: var(--text); }
.or-chip.active.or-chip--open, .or-chip.active.or-chip--in_progress { background: var(--kitchen-preparing); border-color: var(--kitchen-preparing); color: #fff; }
.or-chip.active.or-chip--ready, .or-chip.active.or-chip--paid { background: var(--kitchen-ready); border-color: var(--kitchen-ready); color: #fff; }
.or-chip.active.or-chip--served { background: var(--brand); border-color: var(--brand); color: #fff; }
.or-chip.active.or-chip--cancelled { background: var(--danger); border-color: var(--danger); color: #fff; }

.or-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; align-items: start; }
.or-empty { margin: 0; padding: 28px; text-align: center; color: var(--text-muted); }

.or-table-wrap { overflow-x: auto; }
.or-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.or-table th { padding: 12px 14px; background: var(--surface-2); border-bottom: 1px solid var(--border); color: var(--text-muted); font-size: 11px; text-align: left; }
.or-table th.sortable { cursor: pointer; }
.or-table td { padding: 14px; border-bottom: 1px solid var(--border); vertical-align: middle; }
.or-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 700; }
.or-muted { color: var(--text-muted); max-width: 260px; }
.or-strong { font-weight: 700; font-variant-numeric: tabular-nums; }
.or-readonly { padding: 7px 14px; border-radius: 99px; font-size: 12px; font-weight: 700; background: var(--surface-2); color: var(--text-muted); border: 1px solid var(--border); }
.or-takeaway { display: inline-flex; align-items: center; gap: 5px; color: var(--brand-text); font-weight: 600; }
.or-badge { padding: 3px 10px; border: 1px solid var(--border); border-radius: 99px; font-size: 11.5px; font-weight: 600; white-space: nowrap; }
.or-badge--open { background: rgba(245, 158, 11, 0.12); color: var(--gold-text); border-color: rgba(245, 158, 11, 0.35); }
.or-badge--in_progress { background: rgba(234, 88, 12, 0.1); color: var(--kitchen-preparing); border-color: rgba(234, 88, 12, 0.35); }
.or-badge--ready, .or-badge--paid { background: rgba(5, 150, 105, 0.12); color: var(--success); border-color: rgba(5, 150, 105, 0.35); }
.or-badge--served { background: var(--brand-soft); color: var(--brand-text); }
.or-badge--cancelled { background: rgba(220, 38, 38, 0.1); color: var(--danger); border-color: rgba(220, 38, 38, 0.3); }
.or-row-btn { display: inline-flex; align-items: center; gap: 5px; padding: 7px 12px; border-radius: 8px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
.or-row-btn--primary { background: var(--brand-button); color: #fff; border: 0; }
.or-row-btn--danger { background: var(--surface); color: var(--danger); border: 1px solid rgba(220, 38, 38, 0.45); }
.or-row-actions { display: flex; align-items: center; gap: 8px; }
.or-hint { margin: 0; font-size: 11.5px; color: var(--text-muted); }
.or-paid { display: inline-flex; align-items: center; gap: 4px; color: var(--success); font-weight: 600; }

.or-overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px; background: rgba(15, 8, 24, 0.5); }
.or-modal {
  display: flex; flex-direction: column; gap: 16px; width: 100%; max-width: 480px; padding: 22px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 16px; box-shadow: 0 20px 40px rgba(0, 0, 0, 0.25);
}
.or-modal-head { display: flex; align-items: center; justify-content: space-between; }
.or-modal-head h2 { margin: 2px 0 0; font-size: 20px; }
.or-eyebrow { margin: 0; font-size: 11px; text-transform: uppercase; color: var(--text-muted); }
.or-close { display: flex; padding: 4px; border: 0; border-radius: 8px; background: transparent; color: var(--text-muted); cursor: pointer; }
.or-close:hover { background: var(--surface-2); color: var(--text); }
.or-tables { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.or-table-btn {
  display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px; border: 1px solid var(--border);
  border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; cursor: pointer;
}
.or-table-btn span, .or-table-btn em { font-size: 11px; font-style: normal; color: var(--text-muted); }
.or-table-btn.selected { border-color: var(--brand); background: var(--brand-soft); }
.or-modal-foot { display: flex; justify-content: flex-end; gap: 10px; }
.or-btn { padding: 9px 14px; border-radius: 8px; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
.or-btn--ghost { background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.or-btn--primary { background: var(--brand-button); color: #fff; border: 0; }
.or-btn--primary:disabled { opacity: 0.5; cursor: default; }

@media (max-width: 1100px) {
  .or-kpis { grid-template-columns: repeat(2, 1fr); }
  .or-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 720px) {
  .orders-view { padding: 20px 16px; }
  .or-kpis, .or-grid { grid-template-columns: 1fr; }
}
/* ── Téléphone ── */
@media (max-width: 720px) {
  .orders-view { padding: 12px 12px 32px; }
  .or-header { flex-direction: column; align-items: stretch; }
  .or-header h1 { font-size: 22px; }
  .or-new { width: 100%; justify-content: center; min-height: 44px; }
  .or-kpi { padding: 14px; }
  .or-panel { padding: 14px; }
  .or-controls { width: 100%; }
  .or-search { flex: 1; min-height: 44px; }
  .or-search input { width: 100%; font-size: 16px; }
  .or-toggle button { min-width: 44px; min-height: 44px; justify-content: center; align-items: center; }
  .or-chip { min-height: 44px; }
  .or-row-btn { min-height: 44px; }
  .or-table { min-width: 760px; }

  .or-overlay { padding: 0; place-items: stretch; }
  .or-modal { max-width: none; max-height: 100vh; max-height: 100dvh; height: 100vh; height: 100dvh; border-radius: 0; border-width: 0; overflow-y: auto; }
  .or-close { min-width: 44px; min-height: 44px; align-items: center; justify-content: center; }
  .or-tables { grid-template-columns: repeat(3, 1fr); }
  .or-table-btn { min-height: 56px; }
  .or-btn { min-height: 44px; flex: 1; }
}
/* ── Mode sombre : fond crème, cartes foncées (cet onglet seulement) ── */
:global([data-theme="dark"] .orders-view) { background: #F3EBDD; }
:global([data-theme="dark"] .orders-view .or-header h1) { color: #1F3D2B; }
:global([data-theme="dark"] .orders-view .or-header p) { color: #5C665F; }
</style>
