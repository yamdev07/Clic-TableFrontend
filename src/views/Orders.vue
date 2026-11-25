<template>
  <div class="orders-root">
    <div class="main">
      <!-- Topbar -->
      <div class="topbar">
        <div>
          <h1 class="page-title">Commandes de salle</h1>
          <p class="page-sub">Suivi des tickets de salle, progression en cuisine et demandes d'encaissement</p>
        </div>
        <div class="topbar-actions">
          <button class="btn-primary" @click="openNewOrder">
            <Plus :size="16" :stroke-width="2.2" />
            <span>Nouvelle commande</span>
          </button>
        </div>
      </div>

      <!-- Bandeau vert : Appel cuisine au passe (commande prête) -->
      <div v-if="readyOrders.length > 0" class="alert-banner success">
        <div class="alert-banner-left">
          <Bell :size="16" :stroke-width="2" class="alert-icon" />
          <span>
            <strong>Appel cuisine au passe ({{ formatTime(readyOrders[0].updated_at || readyOrders[0].created_at) }}) :</strong>
            la commande <strong>#{{ readyOrders[0].order_number }}</strong>
            ({{ readyOrders[0].table?.number ? `Table ${readyOrders[0].table.number}` : 'À emporter' }}) est prête à être servie.
          </span>
        </div>
        <button class="banner-btn success" @click="updateStatus(readyOrders[0], 'served')">
          Confirmer le service
        </button>
      </div>

      <!-- Bandeau rouge : Plat indisponible bloquant une commande en attente -->
      <div v-if="blockingRuptureAlert" class="alert-banner danger">
        <div class="alert-banner-left">
          <AlertTriangle :size="16" :stroke-width="2" class="alert-icon" />
          <span>
            <strong>Plat indisponible sur #{{ blockingRuptureAlert.order.order_number }} :</strong>
            {{ blockingRuptureAlert.item.item_name || 'Article' }}
            ({{ blockingRuptureAlert.order.table?.number ? `Table ${blockingRuptureAlert.order.table.number}` : 'À emporter' }}).
            Retirez le plat indisponible ou annulez la commande pour débloquer la préparation.
          </span>
        </div>
        <div class="alert-banner-actions">
          <button
            class="banner-btn outline-danger"
            @click="removeOutOfStockItem(blockingRuptureAlert.order, blockingRuptureAlert.item)"
          >
            Retirer {{ blockingRuptureAlert.item.item_name || 'le plat' }}
          </button>
          <button
            v-if="canWaiterCancelOrder(blockingRuptureAlert.order)"
            class="banner-btn solid-danger"
            @click="updateStatus(blockingRuptureAlert.order, 'cancelled')"
          >
            Annuler la commande
          </button>
        </div>
      </div>

      <!-- Bandeau ambre : Information rupture sur commande en préparation -->
      <div v-if="infoRuptureAlert" class="alert-banner warning">
        <div class="alert-banner-left">
          <AlertTriangle :size="16" :stroke-width="2" class="alert-icon" />
          <span>
            <strong>Information rupture (#{{ infoRuptureAlert.order.order_number }}) :</strong>
            {{ infoRuptureAlert.item.item_name || 'Article' }} retiré(s) du total client (non facturé). Les autres plats continuent en cuisine.
          </span>
        </div>
      </div>

      <!-- 4 Cartes KPI -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-body">
            <div class="kpi-label">Commandes en attente</div>
            <div class="kpi-value">{{ padZero(getStatusCount('open')) }}</div>
          </div>
          <span class="kpi-icon kpi-icon--open">
            <Clock :size="18" :stroke-width="2" />
          </span>
        </div>

        <div class="kpi-card">
          <div class="kpi-body">
            <div class="kpi-label">En cours de préparation</div>
            <div class="kpi-value">{{ padZero(getStatusCount('in_progress')) }}</div>
          </div>
          <span class="kpi-icon kpi-icon--preparing">
            <Flame :size="18" :stroke-width="2" />
          </span>
        </div>

        <div class="kpi-card">
          <div class="kpi-body">
            <div class="kpi-label">Prêtes à servir au passe</div>
            <div class="kpi-value">{{ padZero(getStatusCount('ready')) }}</div>
          </div>
          <span class="kpi-icon kpi-icon--ready">
            <Utensils :size="18" :stroke-width="2" />
          </span>
        </div>

        <div class="kpi-card kpi-card-progress">
          <div class="kpi-progress-top">
            <span class="kpi-progress-title">Commandes du jour</span>
            <span class="kpi-progress-total">{{ orders.length }}</span>
          </div>
          <div class="kpi-progress-bar">
            <div class="kpi-progress-fill" :style="{ width: dayProgressPercent + '%' }"></div>
          </div>
          <div class="kpi-progress-foot">
            <span>Service en cours</span>
            <span class="kpi-progress-link">{{ orders.length }} enregistrée{{ orders.length !== 1 ? 's' : '' }}</span>
          </div>
        </div>
      </div>

      <!-- Bloc Commandes Actives -->
      <div class="active-orders-panel">
        <div class="panel-header">
          <div class="panel-title-group">
            <h2 class="panel-title">Commandes Actives (Active Order)</h2>
            <span class="panel-count-badge">{{ filteredOrders.length }}</span>
          </div>

          <div class="panel-controls">
            <div class="search-box">
              <Search :size="15" :stroke-width="2" />
              <input
                v-model="search"
                class="search-input"
                placeholder="Rechercher..."
              />
            </div>

            <div class="view-toggle">
              <button :class="{ active: view === 'grid' }" title="Vue cartes" @click="view = 'grid'">
                <LayoutGrid :size="15" :stroke-width="1.8" />
              </button>
              <button :class="{ active: view === 'list' }" title="Vue liste" @click="view = 'list'">
                <List :size="15" :stroke-width="1.8" />
              </button>
            </div>
          </div>
        </div>

        <!-- Filter chips -->
        <div class="filter-chips">
          <button
            v-for="f in statusFilters"
            :key="f.value"
            type="button"
            class="filter-chip"
            :class="[`filter-chip--${f.value}`, { active: activeFilter === f.value }]"
            @click="activeFilter = f.value"
          >
            <component :is="f.icon" :size="14" :stroke-width="2" />
            <span>{{ f.label }}<template v-if="f.showCount"> ({{ getStatusCount(f.value) }})</template></span>
          </button>
        </div>

        <!-- Loading -->
        <div v-if="loading" class="cards-grid">
          <div v-for="n in 3" :key="n" class="skeleton-card"></div>
        </div>

        <!-- ── VUE CARTES (GRID) ── -->
        <div v-else-if="view === 'grid'" class="cards-grid">
          <div
            v-for="order in filteredOrders"
            :key="order.id"
            class="ticket-card"
            :class="{ 'has-blocking-rupture': order.status === 'open' && (order.items || []).some(isItemRupture) }"
            @click="openDetail(order)"
          >
            <!-- En-tête carte -->
            <div class="ticket-head">
              <span class="ticket-num">#{{ order.order_number }}</span>
              <span class="status-badge" :class="order.status">{{ getStatusLabel(order.status) }}</span>
            </div>

            <!-- Encart Table + Anneau temps -->
            <div class="ticket-meta-box">
              <div class="ticket-meta-info">
                <div v-if="order.type === 'takeaway' || !order.table" class="takeaway-pill">
                  <ShoppingBag :size="13" :stroke-width="2" />
                  <span>À emporter</span>
                </div>
                <div v-else class="table-line">
                  <Grid2X2 :size="14" :stroke-width="2" class="table-icon" />
                  <strong>Table {{ order.table.number }}</strong>
                </div>

                <div class="meta-sub">
                  <Users :size="13" :stroke-width="2" />
                  <span v-if="order.type === 'takeaway' || !order.table">À emporter (Comptoir)</span>
                  <span v-else>{{ order.guest_count || 2 }} personnes à table</span>
                </div>

                <div class="meta-sub">
                  <Clock :size="13" :stroke-width="2" />
                  <span>{{ formatTime(order.created_at) }}</span>
                  <span>·</span>
                  <Clock :size="13" :stroke-width="2" />
                 <span>{{ getEstimatedPrepMinutes(order) }}m</span>
                </div>
              </div>

              <div class="timer-ring" :class="getRingClass(order)" :style="getRingStyle(order)">
                <div class="timer-ring-inner">
                  <span class="timer-val">{{ getElapsedDisplay(order) }}</span>
                  <span class="timer-sub">{{ getRingSubLabel(order) }}</span>
                </div>
              </div>
            </div>

            <!-- Liste des mets -->
            <div class="ticket-items-head">
              <span>METS COMMANDÉS</span>
              <span>MONTANT</span>
            </div>

            <div class="ticket-items-list">
              <div
                v-for="item in (order.items || [])"
                :key="item.id"
                class="ticket-item"
                :class="{ 'is-rupture': isItemRupture(item) }"
              >
                <div class="ticket-item-left">
                  <div class="ticket-item-name" :class="{ strike: isItemRupture(item) && order.status !== 'open' }">
                    {{ item.menu_item?.name || item.item_name || '—' }}
                  </div>
                  <div v-if="isItemRupture(item)" class="rupture-tag">
                    {{ order.status === 'open' ? 'Indisponible' : 'Rupture' }}
                  </div>
                  <div class="ticket-item-qty">
                    Qté {{ item.quantity }}
                    <span v-if="item.special_instructions"> · {{ item.special_instructions }}</span>
                  </div>
                </div>

                <div class="ticket-item-right">
                  <span class="ticket-item-price" :class="{ strike: isItemRupture(item) && order.status !== 'open' }">
                    {{ formatMoney((item.unit_price || 0) * (item.quantity || 1)) }}
                  </span>
                  <button
                    v-if="canRemoveOutOfStockItem(order, item)"
                    type="button"
                    class="trash-btn"
                    title="Retirer (rupture)"
                    @click.stop="removeOutOfStockItem(order, item)"
                  >
                    <Trash2 :size="14" :stroke-width="2" />
                  </button>
                </div>
              </div>

              <div v-if="!order.items || order.items.length === 0" class="ticket-empty">
                Aucun article commandé
              </div>
            </div>

            <!-- Total + Actions bas de carte -->
            <div class="ticket-footer" @click.stop>
              <div class="ticket-total-row">
                <span class="ticket-total-label">TOTAL TTC</span>
                <span class="ticket-total-val">{{ formatMoney(order.total) }}</span>
              </div>

              <!-- Statut ready : Appel cuisine + Plat prêt : Confirmer le service -->
              <template v-if="order.status === 'ready'">
                <div class="card-cta soft-green">
                  <Bell :size="14" :stroke-width="2" />
                  <span>Appel cuisine à {{ formatTime(order.updated_at || order.created_at) }}</span>
                </div>
                <button
                  type="button"
                  class="card-cta solid-green"
                  @click="updateStatus(order, 'served')"
                >
                  <Utensils :size="14" :stroke-width="2" />
                  <span>Plat prêt : Confirmer le service</span>
                </button>
              </template>

              <template v-else-if="order.status === 'served'">
  <div v-if="hasPendingCollectionRequest(order)" class="card-cta soft-amber">
    <span>Demande d'encaissement transmise ⏳</span>
  </div>
  <button
    v-else
    type="button"
    class="card-cta primary"
    @click="requestCollection(order)"
  >
    Demander l'encaissement
  </button>
</template>

              <!-- Statut in_progress : Info préparation -->
              <div v-else-if="order.status === 'in_progress'" class="card-cta soft-purple">
                <Flame :size="14" :stroke-width="2" />
                <span>En cours de préparation par le cuisinier</span>
              </div>

              <!-- Statut open : Annuler la commande (si autorisé) + attente cuisson -->
              <template v-else-if="order.status === 'open'">
                <button
                  v-if="canWaiterCancelOrder(order)"
                  type="button"
                  class="card-cta outline-danger"
                  @click="updateStatus(order, 'cancelled')"
                >
                  <XCircle :size="14" :stroke-width="2" />
                  <span>Annuler la commande</span>
                </button>
                <div class="card-cta muted-box">
                  <Hourglass :size="14" :stroke-width="2" />
                  <span>En attente que le cuisinier lance la cuisson</span>
                </div>
              </template>

              <!-- Statut paid : Commande réglée -->
              <div v-else-if="order.status === 'paid'" class="card-cta soft-green">
                <CheckCircle2 :size="14" :stroke-width="2" />
                <span>Commande réglée</span>
                <Check :size="14" :stroke-width="2" />
              </div>

              <!-- Statut cancelled : Commande annulée -->
              <div v-else-if="order.status === 'cancelled'" class="card-cta soft-danger">
                <XCircle :size="14" :stroke-width="2" />
                <span>Commande annulée</span>
              </div>
            </div>
          </div>

          <div v-if="filteredOrders.length === 0" class="empty-state">
            Aucune commande trouvée
          </div>
        </div>

        <!-- ── VUE LISTE (TABLE) ── -->
        <div v-else class="table-wrap">
          <table class="data-table">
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
              <tr
                v-for="order in filteredOrders"
                :key="order.id"
                class="data-row"
                @click="openDetail(order)"
              >
                <td class="order-num">#{{ order.order_number }}</td>
                <td>
                  <span v-if="order.type === 'takeaway' || !order.table" class="takeaway-link">
                    <ShoppingBag :size="13" :stroke-width="2" />
                    <span>À emporter</span>
                  </span>
                  <span v-else><strong>Table {{ order.table.number }}</strong> · {{ order.guest_count || 2 }} pers.</span>
                </td>
                <td class="order-date">{{ formatDate(order.created_at) }}</td>
                <td>{{ order.user?.name || 'Serveur' }}</td>
                <td class="muted">{{ summarizeItems(order.items) }}</td>
                <td class="order-total">{{ formatMoney(order.total) }}</td>
                <td>
                  <span class="status-badge" :class="order.status">{{ getStatusLabel(order.status) }}</span>
                </td>
                <td @click.stop>
                  <button
                    v-if="order.status === 'ready'"
                    type="button"
                    class="row-cta primary"
                    @click="updateStatus(order, 'served')"
                  >
                    Confirmer le service
                  </button>
                  <template v-else-if="order.status === 'served'">
                    <span v-if="hasPendingCollectionRequest(order)" class="row-hint">
                      Demande transmise ⏳
                    </span>
                    <button
                      v-else
                      type="button"
                      class="row-cta primary"
                      @click="requestCollection(order)"
                    >
                      Demander encaissement
                    </button>
                  </template>
                  <div v-else-if="order.status === 'open'" class="row-open-actions">
                    <button
                      v-if="canWaiterCancelOrder(order)"
                      type="button"
                      class="row-cta outline-danger"
                      @click="updateStatus(order, 'cancelled')"
                    >
                      <XCircle :size="13" :stroke-width="2" />
                      <span>Annuler</span>
                    </button>
                    <span class="row-hint">Attente cuisinier</span>
                  </div>
                  <span v-else-if="order.status === 'paid'" class="paid-check">
                    <span>Payée</span>
                    <Check :size="13" :stroke-width="2.2" />
                  </span>
                  <span v-else class="row-hint">—</span>
                </td>
              </tr>
              <tr v-if="filteredOrders.length === 0">
                <td colspan="8" class="empty-row">Aucune commande trouvée</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ── Modale Détail Commande ── -->
    <Transition name="modal">
      <div v-if="selectedOrder" class="modal-overlay" @click="closeDetail">
        <div class="modal-card" @click.stop>
          <div class="modal-header">
            <div>
              <p class="modal-eyebrow">Commande</p>
              <h2 class="modal-title">#{{ selectedOrder.order_number }}</h2>
            </div>
            <div class="modal-header-right">
              <span class="status-badge" :class="selectedOrder.status">{{ getStatusLabel(selectedOrder.status) }}</span>
              <button type="button" class="modal-close" @click="closeDetail">✕</button>
            </div>
          </div>

          <div class="modal-meta">
            <div class="meta-cell">
              <span class="meta-label">Table</span>
              <span class="meta-val">Table {{ selectedOrder.table?.number || '—' }}</span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Date</span>
              <span class="meta-val">{{ formatDate(selectedOrder.created_at) }}</span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Total</span>
              <span class="meta-val strong">{{ formatMoney(selectedOrder.total) }}</span>
            </div>
          </div>

          <div class="items-section">
            <p class="items-title">Articles commandés</p>
            <div class="items-list">
              <div
                v-for="item in selectedOrder.items"
                :key="item.id"
                class="item-row"
              >
                <div class="item-info">
                  <span class="item-qty">×{{ item.quantity }}</span>
                  <span class="item-name">{{ item.menu_item?.name || item.item_name || '—' }}</span>
                </div>
                <div class="item-right">
                  <button
                    v-if="canRemoveOutOfStockItem(selectedOrder, item)"
                    type="button"
                    class="action-btn danger"
                    @click="removeOutOfStockItem(selectedOrder, item)"
                  >
                    Retirer (rupture)
                  </button>
                  <span class="item-price">{{ formatMoney((item.unit_price || 0) * (item.quantity || 1)) }}</span>
                </div>
              </div>
              <div v-if="!selectedOrder.items || selectedOrder.items.length === 0" class="items-empty">
                Aucun article
              </div>
            </div>
            <div class="items-total">
              <span>Total</span>
              <span class="items-total-val">{{ formatMoney(selectedOrder.total) }}</span>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="action-btn ghost" @click="closeDetail">Fermer</button>
            <button
              v-if="selectedOrder.status === 'ready'"
              type="button"
              class="action-btn primary"
              @click="updateStatus(selectedOrder, 'served')"
            >
              Confirmer le service
            </button>
            <button
              v-if="canWaiterCancelOrder(selectedOrder)"
              type="button"
              class="action-btn danger"
              @click="updateStatus(selectedOrder, 'cancelled')"
            >
              Annuler la commande
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ── Modale Nouvelle Commande ── -->
    <Transition name="modal">
      <div v-if="showNewOrder" class="modal-overlay" @click="showNewOrder = false">
        <div class="modal-card" @click.stop>
          <div class="modal-header">
            <div>
              <p class="modal-eyebrow">Créer</p>
              <h2 class="modal-title">Nouvelle commande</h2>
            </div>
            <button type="button" class="modal-close" @click="showNewOrder = false">✕</button>
          </div>
          <div class="new-order-body">
            <p class="new-order-hint">Sélectionnez une table pour démarrer une nouvelle commande.</p>
            <div class="table-select-grid">
              <button
                v-for="table in availableTables"
                :key="table.id"
                type="button"
                class="table-select-btn"
                :class="{ selected: newOrderTableId === table.id }"
                @click="newOrderTableId = table.id"
              >
                <span class="ts-num">{{ table.number }}</span>
                <span class="ts-cap">{{ table.capacity }}p</span>
              </button>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="action-btn ghost" @click="showNewOrder = false">Annuler</button>
            <button
              type="button"
              class="action-btn primary"
              :disabled="!newOrderTableId"
              @click="createOrder"
            >
              Démarrer la commande
            </button>
          </div>
        </div>
      </div>
    </Transition>
    <!-- ── Modale Demande d'encaissement ── -->
    <CollectionRequestModal
      :order="collectionOrder"
      :current-user-name="authStore.user?.name || ''"
      :submitting="submittingCollection"
      :payment-numbers="paymentNumbers"
      @close="closeCollectionModal"
      @submit="submitCollectionRequest"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  Plus,
  Bell,
  AlertTriangle,
  Clock,
  Flame,
  Utensils,
  Search,
  LayoutGrid,
  List,
  SlidersHorizontal,
  CheckCircle2,
  XCircle,
  ShoppingBag,
  Grid2X2,
  Users,
  Trash2,
  Hourglass,
  Check,
} from '@lucide/vue'
import api from '@/services/api'
import { toast } from '@/composables/useNotif'
import { canWaiterCancelOrder, canRemoveOutOfStockItem, waiterService } from '@/services/waiterService'
import { useAuthStore } from '@/stores/auth'
import CollectionRequestModal from '@/components/orders/CollectionRequestModal.vue'

const collectionOrder = ref(null)
const submittingCollection = ref(false)
const paymentNumbers = ref([])
const pendingCollectionOrderIds = ref(new Set())

const hasPendingCollectionRequest = (order) => {
  if (!order) return false
  return Boolean(
    order.pending_collection_request_id ||
    order.pending_collection_request ||
    order.has_pending_collection_request ||
    pendingCollectionOrderIds.value.has(order.id),
  )
}

const router = useRouter()
const authStore = useAuthStore()

const orders = ref([])
const availableTables = ref([])
const loading = ref(true)
const view = ref('grid')
const search = ref('')
const activeFilter = ref('all')
const selectedOrder = ref(null)
const showNewOrder = ref(false)
const newOrderTableId = ref(null)
const sortKey = ref('created_at')
const sortDir = ref(-1)
let interval = null
let unsubscribeRealtime = null

const statusFilters = [
  { value: 'all',         label: 'Toutes',         icon: SlidersHorizontal, showCount: true },
  { value: 'open',        label: 'En attente',     icon: Clock,             showCount: true },
  { value: 'in_progress', label: 'En préparation', icon: Flame,             showCount: true },
  { value: 'ready',       label: 'Prêtes',         icon: Utensils,          showCount: true },
  { value: 'served',      label: 'Servies',        icon: CheckCircle2,      showCount: false },
  { value: 'paid',        label: 'Payées',         icon: CheckCircle2,      showCount: false },
  { value: 'cancelled',   label: 'Annulées',       icon: XCircle,           showCount: true },
]

const isItemRupture = (item) =>
  Boolean(item?.out_of_stock_at || item?.out_of_stock || item?.status === 'out_of_stock' || item?.kitchen_status === 'out_of_stock')

const readyOrders = computed(() => orders.value.filter(o => o.status === 'ready'))

const blockingRuptureAlert = computed(() => {
  for (const order of orders.value) {
    if (order.status === 'open') {
      const item = (order.items || []).find(isItemRupture)
      if (item) return { order, item }
    }
  }
  return null
})

const infoRuptureAlert = computed(() => {
  for (const order of orders.value) {
    if (order.status === 'in_progress') {
      const item = (order.items || []).find(isItemRupture)
      if (item) return { order, item }
    }
  }
  return null
})

const dayProgressPercent = computed(() => {
  if (!orders.value.length) return 0
  const done = orders.value.filter(o => ['served', 'paid'].includes(o.status)).length
  return Math.min(100, Math.max(15, Math.round((done / orders.value.length) * 100)))
})

const filteredOrders = computed(() => {
  let list = orders.value
  if (activeFilter.value !== 'all') list = list.filter(o => o.status === activeFilter.value)
  if (search.value) {
    const q = search.value.toLowerCase()
    list = list.filter(o =>
      o.order_number?.toString().toLowerCase().includes(q) ||
      o.table?.number?.toString().toLowerCase().includes(q)
    )
  }
  return [...list].sort((a, b) => {
    const va = a[sortKey.value], vb = b[sortKey.value]
    return va < vb ? sortDir.value : va > vb ? -sortDir.value : 0
  })
})

const getStatusCount = (status) =>
  status === 'all' ? orders.value.length : orders.value.filter(o => o.status === status).length

const padZero = (n) => String(n).padStart(2, '0')

const loadOrders = async () => {
  loading.value = true
  try {
    const res = await api.get('/orders')
    orders.value = res.data.data || res.data || []
  } catch (e) {
    console.error('Erreur commandes', e)
  } finally {
    loading.value = false
  }
}

const loadTables = async () => {
  try {
    const res = await api.get('/tables')
    const list = res.data.data || res.data || []
    availableTables.value = list.filter(t => t.status === 'free')
  } catch {
    toast.error('Impossible de charger les tables')
  }
}

const statusLabels = {
  open: 'En attente',
  in_progress: 'En préparation',
  ready: 'Prêt',
  served: 'Servie',
  paid: 'Payée ✓',
  cancelled: 'Annulée',
}

const getStatusLabel = (s) => statusLabels[s] || s

const updateStatus = async (order, newStatus) => {
  const oldStatus = order.status
  order.status = newStatus
  if (selectedOrder.value?.id === order.id) selectedOrder.value.status = newStatus
  try {
    await api.patch(`/orders/${order.id}/status`, { status: newStatus })
    if (newStatus === 'cancelled') {
      toast.success(`Commande #${order.order_number} annulée`)
    } else if (newStatus === 'served') {
      toast.success(`Service confirmé pour #${order.order_number}`)
    } else {
      toast.success(`Commande #${order.order_number} → ${getStatusLabel(newStatus)}`)
    }
    await loadOrders()
  } catch (e) {
    order.status = oldStatus
    if (selectedOrder.value?.id === order.id) selectedOrder.value.status = oldStatus
    toast.error('Impossible de changer le statut', { description: e.response?.data?.message })
  }
}

async function removeOutOfStockItem(order, item) {
  if (!order || !item || !canRemoveOutOfStockItem(order, item)) return
  try {
    await waiterService.removeOrderItem(order.id, item.id)
    toast.success(`"${item.item_name || 'Article'}" retiré de la commande`)
    await loadOrders()
    const updated = orders.value.find((o) => o.id === order.id)
    if (updated) selectedOrder.value = updated
  } catch (e) {
    toast.error(e.response?.data?.message || 'Impossible de retirer cet article')
  }
}


const openDetail = (order) => { selectedOrder.value = order }
const closeDetail = () => { selectedOrder.value = null }

const openNewOrder = async () => {
  await loadTables()
  newOrderTableId.value = null
  showNewOrder.value = true
}

const createOrder = () => {
  if (!newOrderTableId.value) return
  showNewOrder.value = false
  router.push(`/new-order/${newOrderTableId.value}`)
}

const sortBy = (key) => {
  if (sortKey.value === key) sortDir.value *= -1
  else { sortKey.value = key; sortDir.value = -1 }
}

const formatMoney = (amount) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XOF', minimumFractionDigits: 0 }).format(amount || 0)

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

const formatTime = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

const summarizeItems = (items = []) => {
  if (!items.length) return '0 article'
  return items.map(i => `${i.quantity}x ${i.menu_item?.name || i.item_name || 'Article'}`).join(', ')
}

const nowTick = ref(Date.now())
let clockTickInterval = null

const toMsSafe = (value) => {
  if (!value) return null
  const ms = typeof value === 'number' ? value : Date.parse(value)
  return Number.isFinite(ms) ? ms : null
}

const getEstimatedPrepMinutes = (order) => {
  const fromBackend = Number(order?.estimated_prep_time)
  if (Number.isFinite(fromBackend) && fromBackend > 0) {
    return Math.round(fromBackend)
  }
  const items = order?.items || []
  if (!items.length) return 15
  const times = items
    .map((item) =>
      Number(
        item.prep_time ??
          item.preparation_time ??
          item.menu_item?.prep_time ??
          item.menu_item?.preparation_time ??
          0,
      ),
    )
    .filter((n) => Number.isFinite(n) && n > 0)
  return times.length ? Math.max(...times) : 15
}

const getEarliestItemStartMs = (order) => {
  const times = (order?.items || [])
    .map((item) => toMsSafe(item.started_at))
    .filter((t) => t !== null)
  return times.length ? Math.min(...times) : null
}

const getLatestItemReadyMs = (order) => {
  const times = (order?.items || [])
    .map((item) => toMsSafe(item.ready_at))
    .filter((t) => t !== null)
  return times.length ? Math.max(...times) : null
}

const getTimerStartMs = (order) => {
  if (order?.status === 'in_progress') {
    return (
      getEarliestItemStartMs(order) ??
      toMsSafe(order?.started_at) ??
      toMsSafe(order?.preparing_at) ??
      toMsSafe(order?.updated_at) ??
      toMsSafe(order?.created_at)
    )
  }
  return toMsSafe(order?.created_at) ?? toMsSafe(order?.confirmed_at)
}

const getTimerEndMs = (order) => {
  const status = order?.status
  if (status === 'open' || status === 'in_progress') {
    return nowTick.value
  }
  if (status === 'ready') {
    return (
      getLatestItemReadyMs(order) ??
      toMsSafe(order?.ready_at) ??
      toMsSafe(order?.updated_at) ??
      nowTick.value
    )
  }
  if (status === 'served') {
    return (
      toMsSafe(order?.served_at) ??
      getLatestItemReadyMs(order) ??
      toMsSafe(order?.updated_at) ??
      nowTick.value
    )
  }
  if (status === 'paid') {
    return (
      toMsSafe(order?.paid_at) ??
      toMsSafe(order?.updated_at) ??
      nowTick.value
    )
  }
  if (status === 'cancelled') {
    return (
      toMsSafe(order?.cancelled_at) ??
      toMsSafe(order?.updated_at) ??
      nowTick.value
    )
  }
  return toMsSafe(order?.updated_at) ?? nowTick.value
}

const getElapsedSeconds = (order) => {
  const startMs = getTimerStartMs(order)
  const endMs = getTimerEndMs(order)
  if (startMs === null || endMs === null) return 0
  return Math.max(0, Math.floor((endMs - startMs) / 1000))
}

const formatMmSs = (totalSeconds) => {
  const safe = Math.max(0, Math.floor(totalSeconds || 0))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${padZero(mins)}:${padZero(secs)}`
}

const isOrderLate = (order) => {
  if (!['open', 'in_progress'].includes(order?.status)) return false
  const limitSeconds = getEstimatedPrepMinutes(order) * 60
  return limitSeconds > 0 && getElapsedSeconds(order) > limitSeconds
}

const getElapsedDisplay = (order) => {
  if (order?.status === 'cancelled') return '--:--'
  return formatMmSs(getElapsedSeconds(order))
}

const getRingSubLabel = (order) => {
  switch (order?.status) {
    case 'open':
      return isOrderLate(order) ? 'Retard' : 'Attente'
    case 'in_progress':
      return isOrderLate(order) ? 'Retard' : 'Cuisson'
    case 'ready':
      return 'Prêt'
    case 'served':
      return 'Servi'
    case 'paid':
      return 'Payé ✓'
    case 'cancelled':
      return 'Annulé'
    default:
      return ''
  }
}

const getRingClass = (order) => {
  const status = order?.status
  if (status === 'cancelled') return 'cancelled'
  if (status === 'ready' || status === 'paid') return 'green'
  if (status === 'served') return 'served'
  if (isOrderLate(order)) return 'danger late'
  if (status === 'open') return 'waiting'
  if (status === 'in_progress') return 'cooking'
  return 'waiting'
}

const getRingStyle = (order) => {
  const status = order?.status
  if (['ready', 'served', 'paid'].includes(status) || isOrderLate(order)) {
    return { '--progress': '100%' }
  }
  if (status === 'cancelled') {
    return { '--progress': '0%' }
  }
  const limitSeconds = Math.max(1, getEstimatedPrepMinutes(order) * 60)
  const ratio = Math.min(1, getElapsedSeconds(order) / limitSeconds)
  const minPct = status === 'open' ? 10 : 15
  const pct = Math.max(minPct, Math.min(100, Math.round(ratio * 100)))
  return { '--progress': `${pct}%` }
}
const requestCollection = (order) => {
  collectionOrder.value = order
}

const closeCollectionModal = () => {
  if (!submittingCollection.value) {
    collectionOrder.value = null
  }
}

const submitCollectionRequest = async (payload) => {
  if (!collectionOrder.value || submittingCollection.value) return
  submittingCollection.value = true
  const targetOrder = collectionOrder.value
  try {
    await waiterService.createCollectionRequest(payload)
    const nextSet = new Set(pendingCollectionOrderIds.value)
    for (const id of payload.order_ids || [targetOrder.id]) {
      nextSet.add(id)
    }
    pendingCollectionOrderIds.value = nextSet
    toast.success(`Demande d'encaissement transmise pour #${targetOrder.order_number}`)
    collectionOrder.value = null
    await loadOrders()
  } catch (e) {
    toast.error("Impossible d'envoyer la demande d'encaissement", {
      description: e.response?.data?.message,
    })
  } finally {
    submittingCollection.value = false
  }
}

function stopRealtime() {
  if (typeof unsubscribeRealtime === 'function') {
    unsubscribeRealtime()
    unsubscribeRealtime = null
  }
}

watch(
  () => authStore.user?.restaurant_id,
  (restaurantId) => {
    stopRealtime()
    if (restaurantId) {
      unsubscribeRealtime = waiterService.subscribeWaiterRealtimeEvents(restaurantId, () => {
        loadOrders()
      })
    }
  },
  { immediate: true },
)

onUnmounted(() => {
  stopRealtime()
})

onMounted(() => {
  loadOrders()
  clockTickInterval = setInterval(() => {
    nowTick.value = Date.now()
  }, 1000)
  interval = setInterval(loadOrders, 30000)
})

onBeforeUnmount(() => {
  clearInterval(interval)
  clearInterval(clockTickInterval)
})
</script>

<style scoped>
.orders-root {
  min-height: 100vh;
  font-family: var(--font-sans);
  background: var(--bg);
  color: var(--text);
}

.main {
  padding: 28px 32px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.topbar {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
}

.page-title {
  font-family: var(--font-serif);
  font-size: 28px;
  font-weight: 700;
  color: var(--text);
  margin: 0 0 4px;
}

.page-sub {
  font-size: 13px;
  color: var(--text-muted);
  margin: 0;
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 11px 18px;
  background: var(--brand-button);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
}
.btn-primary:hover { background: var(--brand-hover); }

/* Bandeaux d'alerte */
.alert-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 14px 18px;
  border-radius: 12px;
  font-size: 13px;
  border: 1px solid var(--border);
}
.alert-banner.success {
  background: rgba(5, 150, 105, 0.08);
  border-color: rgba(5, 150, 105, 0.35);
  color: var(--success);
}
.alert-banner.danger {
  background: rgba(220, 38, 38, 0.07);
  border-color: rgba(220, 38, 38, 0.3);
  color: var(--danger);
}
.alert-banner.warning {
  background: rgba(217, 119, 6, 0.08);
  border-color: rgba(217, 119, 6, 0.3);
  color: #b45309;
}
.alert-banner-left {
  display: flex;
  align-items: center;
  gap: 10px;
}
.alert-icon {
  flex-shrink: 0;
}
.alert-banner-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.banner-btn {
  padding: 8px 14px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.banner-btn.success {
  background: var(--success);
  color: #fff;
  border: none;
}
.banner-btn.outline-danger {
  background: var(--surface);
  color: var(--danger);
  border: 1px solid rgba(220, 38, 38, 0.35);
}
.banner-btn.solid-danger {
  background: var(--danger);
  color: #fff;
  border: none;
}

/* KPI Grid */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.kpi-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 18px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}
.kpi-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.kpi-icon--open {
  background: rgba(245, 158, 11, 0.12);
  color: #b45309;
}
.kpi-icon--preparing {
  background: rgba(234, 88, 12, 0.12);
  color: var(--kitchen-preparing);
}
.kpi-icon--ready {
  background: rgba(21, 128, 61, 0.12);
  color: var(--kitchen-ready);
}
.kpi-value {
  font-size: 28px;
  font-weight: 700;
  line-height: 1.1;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12.5px;
  color: var(--text-muted);
  margin-bottom: 4px;
}
.kpi-card-progress {
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: 10px;
}
.kpi-progress-top,
.kpi-progress-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.kpi-progress-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}
.kpi-progress-total {
  font-size: 22px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.kpi-progress-bar {
  height: 6px;
  border-radius: 99px;
  background: var(--gauge-track);
  overflow: hidden;
}
.kpi-progress-fill {
  height: 100%;
  background: var(--brand);
  border-radius: 99px;
}
.kpi-progress-foot {
  font-size: 12px;
  color: var(--text-muted);
}
.kpi-progress-link {
  color: var(--brand-text);
  font-weight: 600;
}

/* Panel Commandes Actives */
.active-orders-panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.panel-title-group {
  display: flex;
  align-items: center;
  gap: 10px;
}
.panel-title {
  font-family: var(--font-serif);
  font-size: 20px;
  font-weight: 700;
  margin: 0;
}
.panel-count-badge {
  background: var(--brand-soft);
  color: var(--brand-text);
  font-size: 12px;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 99px;
}
.panel-controls {
  display: flex;
  align-items: center;
  gap: 10px;
}
.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 8px 12px;
  color: var(--text-muted);
}
.search-input {
  border: none;
  background: transparent;
  outline: none;
  font-size: 13px;
  color: var(--text);
  width: 190px;
}
.view-toggle {
  display: flex;
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow: hidden;
  background: var(--surface);
}
.view-toggle button {
  padding: 8px 11px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.view-toggle button.active {
  background: var(--text);
  color: var(--surface);
}

.filter-chips {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 4px;
  border-top: 1px solid var(--border);
}
.filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 99px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-muted);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.filter-chip.active,
.filter-chip.active.filter-chip--all {
  background: var(--text);
  color: var(--surface);
  border-color: var(--text);
}
.filter-chip.active.filter-chip--open,
.filter-chip.active.filter-chip--in_progress {
  background: var(--kitchen-preparing);
  color: #fff;
  border-color: var(--kitchen-preparing);
}
.filter-chip.active.filter-chip--ready,
.filter-chip.active.filter-chip--paid {
  background: var(--kitchen-ready);
  color: #fff;
  border-color: var(--kitchen-ready);
}
.filter-chip.active.filter-chip--served {
  background: var(--brand);
  color: #fff;
  border-color: var(--brand);
}
.filter-chip.active.filter-chip--cancelled {
  background: var(--danger);
  color: #fff;
  border-color: var(--danger);
}

/* Cards Grid */
.cards-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}
.ticket-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  cursor: pointer;
}
.card-cta.soft-amber {
  background: #fffbeb;
  color: #d97706;
  border: 1px solid #fde68a;
  cursor: default;
  justify-content: center;
  font-weight: 600;
}
.ticket-card.has-blocking-rupture {
  border-color: var(--brand);
}
.ticket-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.ticket-num {
  font-weight: 700;
  font-size: 14px;
  color: var(--text);
}
.status-badge {
  padding: 3px 10px;
  border-radius: 99px;
  font-size: 11.5px;
  font-weight: 600;
  border: 1px solid var(--border);
}
.status-badge.open {
  background: rgba(245, 158, 11, 0.12);
  color: #b45309;
  border-color: rgba(245, 158, 11, 0.35);
}
.status-badge.in_progress {
  background: rgba(234, 88, 12, 0.1);
  color: var(--kitchen-preparing);
  border-color: rgba(234, 88, 12, 0.35);
}
.status-badge.ready,
.status-badge.paid {
  background: rgba(5, 150, 105, 0.12);
  color: var(--success);
  border-color: rgba(5, 150, 105, 0.35);
}
.status-badge.served {
  background: var(--brand-soft);
  color: var(--brand-text);
  border-color: rgba(75, 0, 130, 0.25);
}
.status-badge.cancelled {
  background: rgba(220, 38, 38, 0.1);
  color: var(--danger);
  border-color: rgba(220, 38, 38, 0.3);
}

.ticket-meta-box {
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}
.ticket-meta-info {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  color: var(--text-muted);
}
.table-line {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text);
  font-size: 13px;
}
.takeaway-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 8px;
  background: #e0f2fe;
  color: #0369a1;
  font-weight: 600;
  font-size: 12px;
  width: fit-content;
}
.meta-sub {
  display: flex;
  align-items: center;
  gap: 6px;
}

.timer-ring {
  --progress: 100%;
  --ring-color: #f97316;
  --ring-track: #ffedd5;
  width: 68px;
  height: 68px;
  border-radius: 50%;
  padding: 5px;
  background: conic-gradient(var(--ring-color) var(--progress), var(--ring-track) 0);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.timer-ring-inner {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  line-height: 1.1;
}

/* En attente : orange vif */
.timer-ring.waiting {
  --ring-color: #f97316;
  --ring-track: #ffedd5;
}
.timer-ring.waiting .timer-sub {
  color: #ea580c;
  font-weight: 700;
}

/* En préparation : ambre / jaune-orangé */
.timer-ring.cooking {
  --ring-color: #eab308;
  --ring-track: #fef9c3;
}
.timer-ring.cooking .timer-sub {
  color: #ca8a04;
  font-weight: 700;
}

/* Retard (open ou in_progress après délai) : rouge + texte clignotant */
.timer-ring.danger,
.timer-ring.late {
  --ring-color: #dc2626;
  --ring-track: #fee2e2;
}
.timer-ring.late .timer-val,
.timer-ring.late .timer-sub {
  color: #dc2626;
  font-weight: 700;
  animation: timer-blink 1s step-start infinite;
}

/* Prête ou Payée : cercle plein vert émeraude */
.timer-ring.green {
  --ring-color: #10b981;
  --ring-track: #10b981;
}
.timer-ring.green .timer-sub {
  color: #059669;
  font-weight: 700;
}

/* Servie : cercle plein violet */
.timer-ring.served {
  --ring-color: #8b5cf6;
  --ring-track: #8b5cf6;
}
.timer-ring.served .timer-sub {
  color: #7c3aed;
  font-weight: 700;
}

/* Annulée : cercle gris ardoise */
.timer-ring.cancelled {
  --ring-color: #94a3b8;
  --ring-track: #e2e8f0;
}
.timer-ring.cancelled .timer-val,
.timer-ring.cancelled .timer-sub {
  color: #64748b;
  font-weight: 600;
}

@keyframes timer-blink {
  50% {
    opacity: 0.25;
  }
}
.timer-val {
  display: block;
  font-size: 11px;
  font-weight: 700;
  color: var(--text);
}
.timer-ring.danger .timer-val {
  color: var(--danger);
}
.timer-sub {
  display: block;
  font-size: 9.5px;
  color: var(--text-muted);
}

.ticket-items-head {
  display: flex;
  justify-content: space-between;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--text-muted);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border);
}
.ticket-items-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 90px;
}
.ticket-item {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  font-size: 12.5px;
}
.ticket-item.is-rupture {
  background: rgba(220, 38, 38, 0.07);
  border: 1px solid rgba(220, 38, 38, 0.25);
  border-radius: 8px;
  padding: 8px 10px;
}
.ticket-item-name {
  font-weight: 600;
  color: var(--text);
}
.ticket-item.is-rupture .ticket-item-name {
  color: var(--danger);
}
.strike {
  text-decoration: line-through;
}
.rupture-tag {
  display: inline-block;
  margin-top: 3px;
  padding: 1px 7px;
  border-radius: 5px;
  background: var(--danger);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
}
.ticket-item-qty {
  font-size: 11.5px;
  color: var(--text-muted);
  margin-top: 2px;
}
.ticket-item-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.ticket-item-price {
  font-weight: 700;
  color: var(--text);
}
.trash-btn {
  background: none;
  border: none;
  color: var(--danger);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  padding: 2px;
}

.ticket-footer {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ticket-total-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}
.ticket-total-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
}
.ticket-total-val {
  font-size: 18px;
  font-weight: 700;
  color: var(--text);
}
.card-cta {
  width: 100%;
  padding: 11px 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  text-align: center;
  border: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
}
.takeaway-pill,
.takeaway-link,
.paid-check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.card-cta.primary {
  background: var(--brand-button);
  color: #fff;
  cursor: pointer;
}
.card-cta.primary:hover {
  background: var(--brand-hover);
}
.card-cta.solid-green {
  background: var(--kitchen-ready);
  color: #fff;
  cursor: pointer;
}
.card-cta.solid-green:hover {
  filter: brightness(0.95);
}
.card-cta.soft-purple {
  background: var(--brand-soft);
  color: var(--brand-text);
}
.card-cta.outline-danger {
  background: var(--surface);
  color: var(--danger);
  border: 1px solid rgba(220, 38, 38, 0.45);
  cursor: pointer;
}
.card-cta.muted-box {
  background: var(--surface-2);
  color: var(--text-muted);
  border: 1px solid var(--border);
  font-weight: 500;
}
.card-cta.soft-green {
  background: rgba(5, 150, 105, 0.1);
  color: var(--success);
  border: 1px solid rgba(5, 150, 105, 0.3);
}
.card-cta.soft-danger {
  background: rgba(220, 38, 38, 0.08);
  color: var(--danger);
  border: 1px solid rgba(220, 38, 38, 0.28);
}

/* Table vue liste */
.table-wrap {
  overflow-x: auto;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.data-table th {
  text-align: left;
  padding: 12px 14px;
  font-size: 11px;
  color: var(--text-muted);
  background: var(--surface-2);
  border-bottom: 1px solid var(--border);
}
.data-table td {
  padding: 14px;
  border-bottom: 1px solid var(--border);
}
.data-row:hover td {
  background: var(--surface-2);
  cursor: pointer;
}
.row-cta {
  padding: 7px 12px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.row-cta.primary {
  background: var(--brand-button);
  color: #fff;
  border: none;
}
.row-cta.outline-danger {
  background: var(--surface);
  color: var(--danger);
  border: 1px solid rgba(220, 38, 38, 0.45);
}
.row-open-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.row-hint {
  font-size: 11.5px;
  color: var(--text-muted);
}
.paid-check {
  color: var(--success);
  font-weight: 600;
}

/* Modales */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 8, 24, 0.45);
  display: grid;
  place-items: center;
  z-index: 50;
  padding: 16px;
}
.modal-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  width: 100%;
  max-width: 520px;
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.modal-eyebrow {
  font-size: 11px;
  text-transform: uppercase;
  color: var(--text-muted);
  margin: 0;
}
.modal-title {
  font-size: 20px;
  font-weight: 700;
  margin: 2px 0 0;
}
.modal-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.modal-close {
  background: none;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 5px 9px;
  cursor: pointer;
}
.modal-meta {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  background: var(--surface-2);
  padding: 12px;
  border-radius: 10px;
}
.meta-label {
  display: block;
  font-size: 11px;
  color: var(--text-muted);
}
.meta-val {
  font-size: 13px;
  font-weight: 600;
}
.items-title {
  font-size: 12px;
  font-weight: 700;
  margin: 0 0 8px;
}
.items-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.item-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
}
.item-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.items-total {
  display: flex;
  justify-content: space-between;
  font-weight: 700;
  padding-top: 10px;
  border-top: 1px solid var(--border);
  margin-top: 10px;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.action-btn {
  padding: 9px 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.action-btn.ghost {
  background: var(--surface);
  border: 1px solid var(--border);
}
.action-btn.primary {
  background: var(--brand-button);
  color: #fff;
  border: none;
}
.action-btn.danger {
  background: var(--danger);
  color: #fff;
  border: none;
}
.table-select-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.table-select-btn {
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
  cursor: pointer;
}
.table-select-btn.selected {
  border-color: var(--brand);
  background: var(--brand-soft);
}
.skeleton-card {
  height: 260px;
  border-radius: 16px;
  background: var(--surface-2);
}
.empty-state,
.empty-row {
  text-align: center;
  padding: 28px;
  color: var(--text-muted);
}

@media (max-width: 1100px) {
  .kpi-grid { grid-template-columns: repeat(2, 1fr); }
  .cards-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 720px) {
  .kpi-grid, .cards-grid { grid-template-columns: 1fr; }
}
</style>
