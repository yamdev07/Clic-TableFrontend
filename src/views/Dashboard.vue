<template>
  <div class="db-view">
    <header class="db-head">
      <div>
        <h1 data-test="greeting">{{ greetingLine }}</h1>
        <p class="db-date" data-test="date">{{ today }}</p>
      </div>
      <div class="db-head-right">
        <span v-if="updatedLabel" class="db-updated" data-test="updated">Mis à jour à {{ updatedLabel }}</span>
        <button type="button" class="db-refresh" :disabled="refreshing" :aria-busy="refreshing" data-test="refresh" @click="load">
          <RefreshCw :size="14" :class="{ 'is-spinning': refreshing }" />
          <span>Actualiser</span>
        </button>
      </div>
    </header>

    <template v-if="stats">
      <section class="db-kpis">
        <article v-for="card in cards" :key="card.key" class="db-kpi" :class="`is-${card.key}`" :data-test="`kpi-${card.key}`">
          <div class="db-kpi-top">
            <span class="db-kpi-ico"><component :is="KPI_ICONS[card.key]" :size="20" /></span>
            <span class="db-kpi-title">{{ card.title }}</span>
          </div>
          <div class="db-kpi-main">
            <div class="db-kpi-value">{{ card.value }}<small v-if="card.suffix">{{ card.suffix }}</small></div>
            <svg v-if="card.percent !== undefined" class="db-ring" :class="`tone-${card.tone}`" viewBox="0 0 36 36" aria-hidden="true">
              <circle class="db-ring-track" cx="18" cy="18" r="15" />
              <circle class="db-ring-bar" cx="18" cy="18" r="15" pathLength="100" :stroke-dasharray="`${card.percent} 100`" />
            </svg>
          </div>
          <p class="db-kpi-caption">
            {{ card.caption }}<template v-if="card.percent !== undefined"> · {{ card.percent }}%</template>
          </p>
        </article>
      </section>

      <section v-if="actions.length" class="db-section">
        <h2>Accès rapide</h2>
        <div class="db-actions">
          <router-link v-for="action in actions" :key="action.key" :to="action.to" class="db-action" :data-test="`action-${action.key}`">
            <span class="db-action-ico"><component :is="ACTION_ICONS[action.icon]" :size="18" /></span>
            <span class="db-action-text">
              <strong>{{ action.label }}</strong>
              <small>{{ action.desc }}</small>
            </span>
            <ArrowRight :size="15" class="db-action-arrow" />
          </router-link>
        </div>
      </section>

      <section class="db-section">
        <div class="db-section-head">
          <h2>Commandes récentes</h2>
          <router-link v-if="canSeeOrders" to="/orders" class="db-link">Tout voir</router-link>
        </div>

        <p v-if="showOrdersError" class="db-state" data-test="orders-error">Impossible de charger les commandes récentes.</p>

        <div v-else-if="!rows.length" class="db-empty" data-test="empty-orders">
          <ShoppingBag :size="28" />
          <p>Aucune commande récente</p>
          <router-link v-if="canCreate" to="/orders/new" class="db-btn" data-test="empty-cta">Prendre une commande</router-link>
        </div>

        <div v-else class="db-table-wrap">
          <table class="db-table">
            <thead>
              <tr><th>N° commande</th><th>Table / service</th><th>Total</th><th>Statut</th><th>Heure</th></tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.id" data-test="order-row">
                <td class="db-num">{{ row.number }}</td>
                <td>
                  <span v-if="row.takeaway" class="db-takeaway"><ShoppingBag :size="13" /> {{ row.place }}</span>
                  <span v-else>{{ row.place }}</span>
                </td>
                <td class="db-money">{{ row.total }}</td>
                <td><span class="db-pill" :class="`tone-${row.tone}`">{{ row.status }}</span></td>
                <td class="db-muted">{{ row.time }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <div v-else-if="statsError" class="db-state db-state--error" data-test="error">
      <p>Impossible de charger le tableau de bord.</p>
      <button type="button" class="db-btn" data-test="retry" @click="load">Réessayer</button>
    </div>

    <div v-else class="db-skeleton" data-test="skeleton" aria-busy="true">
      <div class="db-kpis">
        <div v-for="n in 3" :key="n" class="sk sk-kpi sk-full"></div>
      </div>
      <div class="sk sk-title sk-md"></div>
      <div v-for="n in 5" :key="n" class="sk sk-row sk-full"></div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  ArrowRight, ChefHat, Coins, CreditCard, FileClock, Flame, Grid2X2, Plus,
  ReceiptText, RefreshCw, ShoppingBag, Store, Users, UtensilsCrossed,
} from '@lucide/vue'
import { useAuthStore } from '@/stores/auth'
import { dashboardService } from '@/services/dashboardService'
import {
  clockLabel, dashboardCards, dateLabel, firstName, greeting, quickActions, recentOrderRows,
} from '@/utils/dashboardDisplay'

// Aucune actualisation automatique : ouverture de l'écran et bouton « Actualiser » seulement.
const KPI_ICONS = { tables: Grid2X2, orders: Flame, revenue: Coins }
const ACTION_ICONS = {
  plus: Plus, tables: Grid2X2, orders: ReceiptText, kitchen: ChefHat, menu: UtensilsCrossed,
  payments: CreditCard, logs: FileClock, users: Users, settings: Store,
}

const authStore = useAuthStore()

const stats = ref(null)
const orders = ref(null)
const statsError = ref(false)
const ordersFailed = ref(false)
const refreshing = ref(false)
const updatedAt = ref(null)

const startedAt = Date.now()
const greetingLine = computed(() => {
  const name = firstName(authStore.userName)
  return name ? `${greeting(startedAt)}, ${name}` : greeting(startedAt)
})
const today = dateLabel(startedAt)

const cards = computed(() => dashboardCards(stats.value))
const rows = computed(() => recentOrderRows(orders.value))
const actions = computed(() => quickActions((name) => authStore.canAccess(name)))
const canSeeOrders = computed(() => authStore.canAccess('Orders'))
const canCreate = computed(() => authStore.canAccess('NewOrderSelect'))
const showOrdersError = computed(() => ordersFailed.value && orders.value === null)
const updatedLabel = computed(() => (updatedAt.value ? clockLabel(updatedAt.value) : ''))

let requestId = 0

// Les deux requêtes partent ensemble ; l'échec de l'une n'efface pas l'autre ni ce qui est déjà affiché.
// Les erreurs sont déjà notifiées par l'intercepteur de services/api.js.
async function load() {
  const token = ++requestId
  refreshing.value = true

  const [statsResult, ordersResult] = await Promise.allSettled([
    dashboardService.fetchStats(),
    dashboardService.fetchRecentOrders(10),
  ])
  if (token !== requestId) return

  if (statsResult.status === 'fulfilled') {
    stats.value = statsResult.value
    statsError.value = false
  } else if (!stats.value) {
    statsError.value = true
  }

  if (ordersResult.status === 'fulfilled') {
    orders.value = ordersResult.value
    ordersFailed.value = false
  } else {
    ordersFailed.value = true
  }

  if (stats.value) updatedAt.value = Date.now()
  refreshing.value = false
}

onMounted(load)
</script>

<style scoped>
.db-view { display: flex; flex-direction: column; gap: 22px; max-width: 1240px; margin: 0 auto; padding: 28px 28px 48px; min-height: 100vh; background: var(--bg); color: var(--text); font-family: var(--font-sans); }
.db-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.db-head h1 { margin: 0; font-family: var(--font-serif); font-size: 28px; letter-spacing: -0.02em; }
.db-date { margin: 4px 0 0; font-size: 13px; color: var(--text-muted); }
.db-head-right { display: flex; align-items: center; gap: 12px; }
.db-updated { font-size: 12px; color: var(--text-muted); }
.db-refresh { display: inline-flex; align-items: center; gap: 7px; padding: 9px 15px; border-radius: 12px; font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; color: var(--text); background: var(--surface); border: 1px solid var(--border); transition: background 0.15s ease, border-color 0.15s ease; }
.db-refresh:hover:not(:disabled) { background: var(--brand-soft); border-color: color-mix(in srgb, var(--brand-text) 40%, var(--border)); color: var(--brand-text); }
.db-refresh:disabled { opacity: 0.7; cursor: progress; }
.is-spinning { animation: db-spin 0.8s linear infinite; }
@keyframes db-spin { to { transform: rotate(360deg); } }

.db-kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.db-kpi { display: flex; flex-direction: column; gap: 10px; padding: 20px 22px; border-radius: 18px; background: var(--surface); border: 1px solid var(--border); box-shadow: 0 1px 3px color-mix(in srgb, var(--text) 6%, transparent); }
.db-kpi-top { display: flex; align-items: center; gap: 10px; }
.db-kpi-ico { width: 38px; height: 38px; display: grid; place-items: center; flex-shrink: 0; border-radius: 12px; background: var(--brand-soft); color: var(--brand-text); }
.db-kpi-title { font-size: 12.5px; font-weight: 600; color: var(--text-muted); }
.db-kpi-main { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.db-kpi-value { font-size: 36px; font-weight: 800; line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
.db-kpi-value small { margin-left: 2px; font-size: 20px; font-weight: 500; color: var(--text-muted); }
.db-kpi-caption { margin: 0; font-size: 12px; color: var(--text-muted); }
.db-kpi.is-orders .db-kpi-ico { background: color-mix(in srgb, var(--gold) 16%, transparent); color: var(--gold-text); }
.db-kpi.is-revenue { background: linear-gradient(135deg, var(--brand-button), color-mix(in srgb, var(--brand-button) 62%, black)); border-color: transparent; color: #fff; }
.db-kpi.is-revenue .db-kpi-ico { background: rgba(255, 255, 255, 0.16); color: #fff; }
.db-kpi.is-revenue .db-kpi-title, .db-kpi.is-revenue .db-kpi-caption { color: rgba(255, 255, 255, 0.78); }
.db-kpi.is-revenue .db-kpi-value { font-size: 28px; }

.db-ring { width: 62px; height: 62px; flex-shrink: 0; transform: rotate(-90deg); }
.db-ring circle { fill: none; stroke-width: 4; }
.db-ring-track { stroke: var(--gauge-track); }
.db-ring-bar { stroke-linecap: round; transition: stroke-dasharray 0.5s ease; }
.db-ring.tone-success .db-ring-bar { stroke: var(--success); }
.db-ring.tone-danger .db-ring-bar { stroke: var(--danger); }

.db-section { display: flex; flex-direction: column; gap: 12px; }
.db-section h2 { margin: 0; font-size: 15px; font-weight: 700; }
.db-section-head { display: flex; align-items: center; justify-content: space-between; }
.db-link { font-size: 12.5px; font-weight: 600; color: var(--brand-text); text-decoration: none; }
.db-link:hover { text-decoration: underline; }

.db-actions { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
.db-action { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-radius: 14px; text-decoration: none; color: inherit; background: var(--surface); border: 1px solid var(--border); transition: transform 0.15s ease, border-color 0.15s ease, background 0.15s ease; }
.db-action:hover { transform: translateY(-2px); background: var(--surface-2); border-color: color-mix(in srgb, var(--brand-text) 40%, var(--border)); }
.db-action-ico { width: 38px; height: 38px; display: grid; place-items: center; flex-shrink: 0; border-radius: 11px; background: var(--surface-2); color: var(--text-muted); transition: background 0.15s ease, color 0.15s ease; }
.db-action:hover .db-action-ico { background: var(--brand-soft); color: var(--brand-text); }
.db-action-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.db-action-text strong { font-size: 13.5px; }
.db-action-text small { font-size: 11.5px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.db-action-arrow { flex-shrink: 0; color: var(--text-muted); transition: transform 0.15s ease, color 0.15s ease; }
.db-action:hover .db-action-arrow { transform: translateX(3px); color: var(--brand-text); }

.db-table-wrap { overflow-x: auto; border-radius: 16px; background: var(--surface); border: 1px solid var(--border); }
.db-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.db-table th { padding: 12px 18px; text-align: left; font-size: 10.5px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; white-space: nowrap; color: var(--text-muted); background: var(--surface-2); border-bottom: 1px solid var(--border); }
.db-table td { padding: 13px 18px; border-bottom: 1px solid var(--border); white-space: nowrap; }
.db-table tbody tr:last-child td { border-bottom: 0; }
.db-table tbody tr:hover td { background: var(--surface-2); }
.db-num { font-weight: 700; font-variant-numeric: tabular-nums; }
.db-money { font-weight: 600; font-variant-numeric: tabular-nums; }
.db-muted { color: var(--text-muted); font-size: 12.5px; }
.db-takeaway { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; color: var(--brand-text); }
.db-pill { display: inline-block; padding: 3px 10px; border-radius: 99px; font-size: 11px; font-weight: 600; background: var(--surface-2); color: var(--text-muted); }
.db-pill.tone-gold { background: color-mix(in srgb, var(--gold) 18%, transparent); color: var(--gold-text); }
.db-pill.tone-brand { background: color-mix(in srgb, var(--brand-button) 15%, transparent); color: var(--brand-text); }
.db-pill.tone-success { background: color-mix(in srgb, var(--success) 15%, transparent); color: var(--success); }
.db-pill.tone-soft { background: var(--brand-soft); color: var(--brand-text); }
.db-pill.tone-danger { background: color-mix(in srgb, var(--danger) 15%, transparent); color: var(--danger); }

.db-state { margin: 0; padding: 36px 16px; text-align: center; font-size: 13px; border-radius: 16px; color: var(--text-muted); background: var(--surface); border: 1px solid var(--border); }
.db-state--error { display: flex; flex-direction: column; align-items: center; gap: 12px; color: var(--danger); }
.db-state--error p { margin: 0; }
.db-empty { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 36px 16px; border-radius: 16px; color: var(--text-muted); background: var(--surface); border: 1px dashed var(--border); }
.db-empty p { margin: 0; font-size: 13px; }
.db-btn { display: inline-block; padding: 9px 16px; border: 0; border-radius: 12px; font: inherit; font-size: 12.5px; font-weight: 700; text-decoration: none; cursor: pointer; background: var(--brand-button); color: #fff; }
.db-btn:hover { background: var(--brand-hover); }
.db-skeleton { display: flex; flex-direction: column; gap: 12px; }

@media (max-width: 900px) {
  .db-view { padding: 20px 16px 40px; }
  .db-kpis { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  .is-spinning { animation: none; }
  .db-ring-bar, .db-action, .db-action-arrow { transition: none; }
}
</style>
