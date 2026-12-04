<template>
  <div class="dashboard">
    <!-- Top bar -->
    <div class="topbar">
      <div>
        <h1 class="page-title">Tableau de bord</h1>
        <p class="page-sub">{{ dateLabel }}</p>
      </div>
      <div class="topbar-right">
        <div class="refresh-chip" @click="loadStats">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
            <path d="M1 4v6h6M23 20v-6h-6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
          Actualiser
        </div>
      </div>
    </div>

    <!-- Skeleton chargement -->
    <div v-if="loading" class="kpi-grid">
      <div v-for="n in 4" :key="n" class="sk sk-kpi sk-full"></div>
    </div>
    <div v-if="loading" style="margin-top:24px; display:flex; flex-direction:column; gap:10px;">
      <div class="sk sk-title sk-md"></div>
      <div v-for="n in 5" :key="n" class="sk sk-row sk-full"></div>
    </div>

    <!-- KPI strip -->
    <div v-if="!loading" class="kpi-grid">
      <div class="kpi-card kpi-tables">
        <div class="kpi-top">
          <div class="kpi-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <rect x="2" y="7" width="20" height="2" rx="1" fill="currentColor" opacity="0.7"/>
              <rect x="2" y="15" width="20" height="2" rx="1" fill="currentColor" opacity="0.7"/>
              <line x1="6"  y1="7" x2="6"  y2="17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              <line x1="18" y1="7" x2="18" y2="17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
          </div>
          <span class="kpi-badge" :class="occupancyPct > 70 ? 'badge-red' : 'badge-green'">
            {{ occupancyPct }}%
          </span>
        </div>
        <div class="kpi-value">{{ stats.occupiedTables }}<span class="kpi-total">/{{ stats.tables }}</span></div>
        <div class="kpi-label">Tables occupées</div>
        <div class="kpi-bar-track">
          <div class="kpi-bar-fill" :style="{ width: occupancyPct + '%' }"></div>
        </div>
      </div>

      <div class="kpi-card kpi-orders">
        <div class="kpi-top">
          <div class="kpi-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              <rect x="9" y="3" width="6" height="4" rx="1" stroke="currentColor" stroke-width="1.8"/>
              <path d="M9 12h6M9 16h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
          </div>
          <span v-if="stats.activeOrders > 0" class="kpi-badge badge-blue">Actif</span>
        </div>
        <div class="kpi-value">{{ stats.activeOrders }}</div>
        <div class="kpi-label">Commandes actives</div>
        <div class="kpi-foot">en cours de préparation</div>
      </div>

      <div class="kpi-card kpi-revenue">
        <div class="kpi-top">
          <div class="kpi-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <rect x="2" y="5" width="20" height="14" rx="2" stroke="currentColor" stroke-width="1.8"/>
              <path d="M2 10h20" stroke="currentColor" stroke-width="1.8"/>
              <path d="M6 15h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
          </div>
          <span class="kpi-badge badge-purple">Aujourd'hui</span>
        </div>
        <div class="kpi-value kpi-money">{{ formatMoney(stats.todayRevenue) }}</div>
        <div class="kpi-label">Chiffre d'affaires</div>
        <div class="kpi-foot">{{ stats.todayOrders }} commande{{ stats.todayOrders !== 1 ? 's' : '' }} ce jour</div>
      </div>
    </div>

    <!-- Quick actions -->
    <div v-if="!loading" class="section-header">
      <h2 class="section-title">Accès rapide</h2>
    </div>
    <div class="actions-grid">
      <router-link to="/tables" class="action-card">
        <div class="action-icon-wrap">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M3 6h18M3 18h18M6 6v12M18 6v12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </div>
        <div class="action-body">
          <span class="action-title">Tables</span>
          <span class="action-desc">Gérer les tables du restaurant</span>
        </div>
        <svg class="action-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      </router-link>

      <router-link to="/menu" class="action-card">
        <div class="action-icon-wrap">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" stroke="currentColor" stroke-width="1.5"/>
            <rect x="9" y="3" width="6" height="4" rx="1" stroke="currentColor" stroke-width="1.5"/>
            <path d="M9 12h6M9 16h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </div>
        <div class="action-body">
          <span class="action-title">Menu</span>
          <span class="action-desc">Gérer les plats et catégories</span>
        </div>
        <svg class="action-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      </router-link>

      <router-link to="/orders" class="action-card">
        <div class="action-icon-wrap">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <circle cx="9" cy="21" r="1" stroke="currentColor" stroke-width="1.5"/>
            <circle cx="20" cy="21" r="1" stroke="currentColor" stroke-width="1.5"/>
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </div>
        <div class="action-body">
          <span class="action-title">Commandes</span>
          <span class="action-desc">Prendre et gérer les commandes</span>
        </div>
        <svg class="action-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      </router-link>

      <router-link to="/payments" class="action-card">
        <div class="action-icon-wrap">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="2" stroke="currentColor" stroke-width="1.5"/>
            <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" stroke="currentColor" stroke-width="1.5"/>
            <path d="M18 8h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </div>
        <div class="action-body">
          <span class="action-title">Paiements</span>
          <span class="action-desc">Gérer les encaissements</span>
        </div>
        <svg class="action-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      </router-link>

      <router-link v-if="authStore.isKitchen" to="/kitchen" class="action-card">
        <div class="action-icon-wrap">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M6 2v6a3 3 0 0 0 6 0V2M9 2v6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            <path d="M18 2c0 0 0 6-3 6s-3-6-3-6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            <path d="M3 14h18v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z" stroke="currentColor" stroke-width="1.5"/>
          </svg>
        </div>
        <div class="action-body">
          <span class="action-title">Cuisine</span>
          <span class="action-desc">Gérer la production en cuisine</span>
        </div>
        <svg class="action-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      </router-link>
    </div>

    <!-- Recent orders -->
    <div v-if="!loading" class="section-header">
      <h2 class="section-title">Commandes récentes</h2>
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>N° commande</th>
            <th>Table</th>
            <th>Total</th>
            <th>Statut</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="order in recentOrders" :key="order.id" class="data-row">
            <td class="order-num">#{{ order.order_number }}</td>
            <td>Table {{ order.table?.number }}</td>
            <td class="order-total">{{ formatMoney(order.total) }}</td>
            <td>
              <span class="status-pill" :class="order.status">
                {{ getStatusLabel(order.status) }}
              </span>
            </td>
            <td class="order-date">{{ formatDate(order.created_at) }}</td>
          </tr>
          <tr v-if="recentOrders.length === 0">
            <td colspan="5" class="empty-row">Aucune commande récente</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useAuthStore } from '@/stores/auth'
import api from '@/services/api'

const authStore = useAuthStore()

const loading = ref(true)
const stats = ref({
  tables: 0,
  occupiedTables: 0,
  activeOrders: 0,
  todayRevenue: 0,
  todayOrders: 0,
})
const recentOrders = ref([])

const occupancyPct = computed(() => {
  if (!stats.value.tables) return 0
  return Math.round((stats.value.occupiedTables / stats.value.tables) * 100)
})

const dateLabel = computed(() => {
  return new Date().toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  })
})

const loadStats = async () => {
  loading.value = true
  try {
    // 2 appels parallèles : /stats (caché 15 s) + /orders paginé pour les recents
    const [statsRes, ordersRes] = await Promise.all([
      api.get('/stats'),
      api.get('/orders?per_page=10'),
    ])

    Object.assign(stats.value, statsRes.data)
    recentOrders.value = ordersRes.data.data || ordersRes.data
  } catch (error) {
    console.error('Erreur chargement stats', error)
  } finally {
    loading.value = false
  }
}

const formatMoney = (amount) =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'XOF',
    minimumFractionDigits: 0,
  }).format(amount || 0)

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  })
}

const getStatusLabel = (status) => ({
  open: 'Ouvert',
  in_progress: 'En préparation',
  ready: 'Prêt',
  served: 'Servi',
  paid: 'Payé',
  cancelled: 'Annulé',
}[status] || status)

let refreshInterval = null

onMounted(() => {
  loadStats()
  refreshInterval = setInterval(loadStats, 30000)
})

onBeforeUnmount(() => {
  clearInterval(refreshInterval)
})
</script>

<style scoped>

.dashboard {
  min-height: 100vh;
  background: var(--bg);
  font-family: var(--font-sans);
  color: var(--text);
  padding: 32px 36px;
}

/* ── Topbar ── */
.topbar {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 28px;
}

.page-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
  margin: 0 0 3px;
  letter-spacing: -0.03em;
}

.page-sub {
  font-size: 13px;
  color: var(--text-muted);
  margin: 0;
  text-transform: capitalize;
}

.topbar-right { display: flex; align-items: center; gap: 10px; }

.refresh-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-muted);
  cursor: pointer;
  transition: all 0.15s;
}
.refresh-chip:hover {
  border-color: color-mix(in srgb, var(--brand-text) 40%, var(--border));
  color: var(--brand-text);
  background: var(--brand-soft);
}

/* ── KPI Grid ── */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-bottom: 32px;
}

.kpi-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 20px 22px 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  position: relative;
  overflow: hidden;
  box-shadow: 0 1px 3px color-mix(in srgb, var(--text) 6%, transparent);
  transition: box-shadow 0.2s, transform 0.2s;
}
.kpi-card:hover {
  box-shadow: 0 6px 20px color-mix(in srgb, var(--text) 10%, transparent);
  transform: translateY(-2px);
}

/* Accent coloré gauche */
.kpi-tables { border-left: 3px solid var(--danger); }
.kpi-orders { border-left: 3px solid var(--brand-button); }
.kpi-revenue { border-left: 3px solid var(--brand-text); }

.kpi-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.kpi-icon {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.kpi-tables .kpi-icon  { background: color-mix(in srgb, var(--danger) 14%, transparent); color: var(--danger); }
.kpi-orders .kpi-icon  { background: color-mix(in srgb, var(--brand-button) 14%, transparent); color: var(--brand-text); }
.kpi-revenue .kpi-icon { background: var(--brand-soft); color: var(--brand-text); }

.kpi-badge {
  font-size: 10.5px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 99px;
}
.badge-red    { background: color-mix(in srgb, var(--danger) 14%, transparent); color: var(--danger); }
.badge-green  { background: color-mix(in srgb, var(--success) 14%, transparent); color: var(--success); }
.badge-blue   { background: color-mix(in srgb, var(--brand-button) 14%, transparent); color: var(--brand-text); }
.badge-purple { background: var(--brand-soft); color: var(--brand-text); }

.kpi-value {
  font-size: 34px;
  font-weight: 700;
  color: var(--text);
  letter-spacing: -0.04em;
  line-height: 1;
}
.kpi-money { font-size: 22px; }
.kpi-total { font-size: 20px; font-weight: 400; color: var(--text-muted); }

.kpi-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-muted);
  margin-top: 2px;
}

.kpi-bar-track {
  height: 3px;
  background: var(--gauge-track);
  border-radius: 99px;
  overflow: hidden;
  margin-top: 10px;
}
.kpi-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, color-mix(in srgb, var(--danger) 75%, var(--surface)), var(--danger));
  border-radius: 99px;
  transition: width 0.6s ease;
}
.kpi-foot { font-size: 11.5px; color: var(--text-muted); margin-top: 4px; }

/* ── Section header ── */
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  letter-spacing: -0.01em;
  margin: 0;
}

/* ── Action cards ── */
.actions-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
  margin-bottom: 32px;
}
.action-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  text-decoration: none;
  color: inherit;
  transition: all 0.15s;
  box-shadow: 0 1px 3px color-mix(in srgb, var(--text) 5%, transparent);
}
.action-card:hover {
  border-color: color-mix(in srgb, var(--brand-text) 40%, var(--border));
  background: var(--surface-2);
  transform: translateY(-2px);
  box-shadow: 0 6px 16px color-mix(in srgb, var(--brand-button) 14%, transparent);
}
.action-card:hover .action-arrow { color: var(--brand-text); transform: translateX(3px); }

.action-icon-wrap {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--surface-2);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  flex-shrink: 0;
  transition: all 0.15s;
}
.action-card:hover .action-icon-wrap { background: var(--brand-soft); color: var(--brand-text); }

.action-body { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.action-title { font-size: 13.5px; font-weight: 600; color: var(--text); }
.action-desc {
  font-size: 11.5px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.action-arrow { color: var(--text-muted); flex-shrink: 0; transition: all 0.15s; }

/* ── Data table ── */
.table-wrap {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  overflow: hidden;
  margin-bottom: 32px;
  box-shadow: 0 1px 3px color-mix(in srgb, var(--text) 5%, transparent);
}
.data-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
.data-table thead th {
  padding: 13px 18px;
  text-align: left;
  font-size: 10.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--text-muted);
  background: var(--surface-2);
  border-bottom: 1px solid var(--border);
}
.data-row td { padding: 13px 18px; border-bottom: 1px solid var(--border); color: var(--text); }
.data-row:last-child td { border-bottom: none; }
.data-row:hover td { background: var(--surface-2); }
.order-num  { font-weight: 700; color: var(--text) !important; }
.order-total { font-weight: 600; color: var(--text) !important; }
.order-date { color: var(--text-muted) !important; font-size: 12.5px; }
.empty-row  { text-align: center; padding: 44px !important; color: var(--text-muted) !important; font-size: 13px; }

/* ── Status pills ── */
.status-pill {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 600;
}
.status-pill.open        { background: color-mix(in srgb, var(--gold) 18%, transparent); color: var(--gold-text); }
.status-pill.in_progress { background: color-mix(in srgb, var(--brand-button) 15%, transparent); color: var(--brand-text); }
.status-pill.ready       { background: color-mix(in srgb, var(--success) 15%, transparent); color: var(--success); }
.status-pill.served      { background: var(--brand-soft); color: var(--brand-text); }
.status-pill.paid        { background: color-mix(in srgb, var(--success) 15%, transparent); color: var(--success); }
.status-pill.cancelled   { background: color-mix(in srgb, var(--danger) 15%, transparent); color: var(--danger); }

@media (max-width: 900px) {
  .dashboard { padding: 20px 16px; }
  .kpi-grid { grid-template-columns: 1fr; }
}
</style>
