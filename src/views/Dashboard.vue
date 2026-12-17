<template>
  <div class="db-view">
    <header class="db-head">
      <div>
        <h1 data-test="greeting">{{ greetingLine }}</h1>
        <p class="db-date" data-test="date">{{ today }}</p>
      </div>
      <div class="db-head-right">
        <span v-if="updatedLabel" class="db-updated" data-test="updated">Mis à jour à {{ updatedLabel }}</span>
        <button type="button" class="db-refresh" :disabled="refreshing" :aria-busy="refreshing" data-test="refresh" @click="load()">
          <RefreshCw :size="14" :class="{ 'is-spinning': refreshing }" />
          <span>Actualiser</span>
        </button>
        <router-link v-if="canSeeOrders" to="/orders" class="db-btn db-btn--ghost" data-test="go-orders">
          <UtensilsCrossed :size="14" />
          <span>Commandes</span>
        </router-link>
        <router-link v-if="canCreate" to="/orders/new" class="db-btn" data-test="go-new">
          <Plus :size="14" />
          <span>Nouvelle commande</span>
        </router-link>
      </div>
    </header>

    <template v-if="data">
      <section class="db-kpis">
        <article v-for="card in cards" :key="card.key" class="db-kpi" :class="`is-${card.key}`" :data-test="`kpi-${card.key}`">
          <span class="db-kpi-title">{{ card.title }}</span>
          <div class="db-kpi-value">{{ card.value }}<small v-if="card.suffix">{{ card.suffix }}</small></div>
          <p class="db-kpi-caption" :class="`tone-${card.tone}`">{{ card.caption }}</p>
          <img class="db-kpi-img" :src="KPI_IMAGES[card.key]" alt="" width="112" height="112" loading="lazy" decoding="async" />
        </article>
      </section>

      <div class="db-grid">
        <div class="db-col">
          <section class="db-card" data-test="sales">
            <div class="db-card-head">
              <div>
                <h2>Analyse des ventes</h2>
                <p class="db-sub">{{ period === 'month' ? 'Ventes du mois, jour par jour' : 'Ventes de la semaine, du lundi au dimanche' }}</p>
              </div>
              <div class="db-tabs" role="tablist">
                <button
                  v-for="tab in PERIODS"
                  :key="tab.key"
                  type="button"
                  role="tab"
                  :class="{ 'is-active': period === tab.key }"
                  :aria-selected="period === tab.key"
                  :disabled="refreshing"
                  :data-test="`period-${tab.key}`"
                  @click="setPeriod(tab.key)"
                >
                  {{ tab.label }}
                </button>
              </div>
            </div>

            <div class="db-bars-wrap">
              <div class="db-bars">
                <button
                  v-for="bar in bars"
                  :key="bar.index"
                  type="button"
                  class="db-bar"
                  :class="{ 'is-selected': bar.index === selected, 'is-future': bar.future }"
                  :aria-pressed="bar.index === selected"
                  :aria-label="bar.future ? `${bar.label}, à venir` : `${bar.label}, ${bar.short}`"
                  :data-test="`bar-${bar.index}`"
                  @click="selected = bar.index"
                >
                  <span class="db-bar-track">
                    <span v-if="bar.future" class="db-bar-future"></span>
                    <template v-else>
                      <span class="db-bar-short" :style="{ bottom: `calc(${bar.height}% + 4px)` }">{{ bar.short }}</span>
                      <span class="db-bar-fill" :class="{ 'is-peak': bar.peak }" :style="{ height: `${bar.height}%` }"></span>
                    </template>
                  </span>
                  <span class="db-bar-label">{{ bar.label }}</span>
                </button>
              </div>
            </div>

            <div v-if="day" class="db-day" data-test="day-detail">
              <strong>{{ day.fullLabel }}</strong>
              <span v-if="day.peak" class="db-chip">★ Meilleur jour de la période</span>
              <span v-if="day.future" class="db-muted">À venir : pas encore de recettes</span>
              <template v-else>
                <span>Recettes : <strong>{{ day.value }}</strong></span>
                <span v-if="day.comparisonLabel" class="db-muted">{{ day.comparisonLabel }}</span>
              </template>
            </div>

            <div class="db-summary" data-test="sales-summary">
              <div class="db-summary-figures">
                <span>
                  {{ summary.averageLabel }} : <strong>{{ summary.average }}</strong>
                  <small>({{ summary.days }})</small>
                </span>
                <span>Total des recettes : <strong>{{ summary.total }}</strong></span>
              </div>
              <span class="db-trend" :class="`tone-${summary.trend.tone}`" data-test="trend">
                <component :is="TREND_ICONS[summary.trend.tone]" :size="14" />
                {{ summary.trend.label }}
              </span>
            </div>
          </section>

          <section class="db-card" data-test="best-sellers">
            <div class="db-card-head">
              <div>
                <h2>Meilleures ventes</h2>
                <p class="db-sub">Plats les plus vendus sur les 30 derniers jours</p>
              </div>
              <router-link v-if="canSeeMenu" to="/menu" class="db-link">Voir la carte</router-link>
            </div>

            <p v-if="!sellers.length" class="db-none" data-test="empty-best">Aucune vente sur les 30 derniers jours.</p>
            <ol v-else class="db-ranking">
              <li v-for="item in sellers" :key="item.id" class="db-rank-row" data-test="best-row">
                <span class="db-rank">#{{ item.rank }}</span>
                <div class="db-rank-body">
                  <div class="db-rank-top">
                    <span class="db-rank-name">{{ item.name }}</span>
                    <span class="db-rank-qty">{{ item.quantity }}</span>
                  </div>
                  <div class="db-meter"><span :style="{ width: `${item.percent}%` }"></span></div>
                </div>
                <span class="db-rank-money">{{ item.revenue }}</span>
              </li>
            </ol>
          </section>

          <section class="db-card db-card--flush" data-test="recent-orders">
            <div class="db-card-head db-card-head--pad">
              <div>
                <h2>Commandes récentes</h2>
                <p class="db-sub">Les 5 dernières commandes</p>
              </div>
              <router-link v-if="canSeeOrders" to="/orders" class="db-link">Voir les commandes</router-link>
            </div>

            <div v-if="!orderRows.length" class="db-empty" data-test="empty-orders">
              <ShoppingBag :size="28" />
              <p>Aucune commande récente</p>
              <router-link v-if="canCreate" to="/orders/new" class="db-btn" data-test="empty-cta">Prendre une commande</router-link>
            </div>

            <div v-else class="db-table-wrap">
              <table class="db-table">
                <thead>
                  <tr><th>Ticket</th><th>Table / service</th><th>Serveur</th><th>Total</th><th>Statut</th><th>Heure</th><th><span class="db-sr">Détails</span></th></tr>
                </thead>
                <tbody>
                  <tr v-for="row in orderRows" :key="row.id" data-test="order-row">
                    <td class="db-num">{{ row.number }}</td>
                    <td>
                      <span v-if="row.takeaway" class="db-takeaway"><ShoppingBag :size="13" /> {{ row.place }}</span>
                      <span v-else>{{ row.place }}</span>
                    </td>
                    <td class="db-muted">{{ row.server }}</td>
                    <td class="db-money">{{ row.total }}</td>
                    <td><span class="db-pill" :class="`tone-${row.tone}`">{{ row.status }}</span></td>
                    <td class="db-muted">{{ row.time }}</td>
                    <td>
                      <router-link v-if="canSeeOrders" to="/orders" class="db-eye" aria-label="Voir dans les commandes"><Eye :size="14" /></router-link>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div class="db-col">
          <section class="db-card" data-test="service">
            <div class="db-card-head">
              <h2>Temps de préparation</h2>
            </div>

            <p v-if="service.empty" class="db-none" data-test="empty-service">Aucun plat préparé aujourd’hui.</p>
            <template v-else>
              <div class="db-gauge-wrap">
                <svg class="db-gauge" viewBox="0 0 160 100" aria-hidden="true">
                  <path class="db-gauge-track" d="M 20 85 A 60 60 0 0 1 140 85" pathLength="100" />
                  <path v-if="service.percent > 0" class="db-gauge-bar" d="M 20 85 A 60 60 0 0 1 140 85" pathLength="100" :stroke-dasharray="`${service.percent} 100`" />
                </svg>
                <div class="db-gauge-text">
                  <strong data-test="service-minutes">{{ service.value }}</strong>
                  <span>Préparation moyenne en cuisine</span>
                </div>
              </div>
              <div class="db-fast">
                <span>Plats prêts en moins de 15 min</span>
                <strong data-test="service-fast">{{ service.fast }}</strong>
              </div>
            </template>
          </section>

          <section class="db-card" data-test="activity">
            <div class="db-card-head">
              <div>
                <h2>Activité récente</h2>
                <p class="db-sub">Les 10 dernières actions en salle, cuisine et caisse</p>
              </div>
            </div>

            <p v-if="!feed.length" class="db-none" data-test="empty-activity">Aucun mouvement récent.</p>
            <ul v-else class="db-feed">
              <li v-for="entry in feed" :key="entry.id" class="db-feed-row" data-test="activity-row">
                <span class="db-feed-ico" :class="`tone-${entry.tone}`"><component :is="FEED_ICONS[entry.icon]" :size="16" /></span>
                <div class="db-feed-body">
                  <p class="db-feed-title">{{ entry.title }}</p>
                  <div class="db-feed-meta">
                    <span class="db-tag" :class="`tone-${entry.tone}`">{{ entry.badge }}</span>
                    <span>{{ entry.user }}</span>
                    <span>· {{ entry.time }}</span>
                  </div>
                </div>
              </li>
            </ul>

            <div v-if="canSeeLogs" class="db-card-foot">
              <span>Historique complet</span>
              <router-link to="/logs" class="db-link">Journal d’activité</router-link>
            </div>
          </section>
        </div>
      </div>
    </template>

    <div v-else-if="error" class="db-state db-state--error" data-test="error">
      <p>Impossible de charger le tableau de bord.</p>
      <button type="button" class="db-btn" data-test="retry" @click="load()">Réessayer</button>
    </div>

    <div v-else class="db-skeleton" data-test="skeleton" aria-busy="true">
      <div class="db-kpis">
        <div v-for="n in 4" :key="n" class="sk sk-kpi sk-full"></div>
      </div>
      <div class="sk sk-big sk-full"></div>
      <div v-for="n in 4" :key="n" class="sk sk-row sk-full"></div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  ChefHat, Coins, CreditCard, Eye, FileClock, Grid2X2, Minus, Plus, ReceiptText,
  RefreshCw, ShoppingBag, TrendingDown, TrendingUp, UtensilsCrossed, X,
} from '@lucide/vue'
import { useAuthStore } from '@/stores/auth'
import { dashboardService } from '@/services/dashboardService'
import {
  activityRows, bestSellerRows, clockLabel, dashboardCards, dateLabel, defaultSelectedIndex,
  firstName, greeting, recentOrderRows, salesBars, salesSummary, selectedDay, serviceInfo,
} from '@/utils/dashboardDisplay'
import imgTables from '@/assets/images/dashboard/tables.jpg'
import imgRevenue from '@/assets/images/dashboard/revenue.jpg'
import imgOrders from '@/assets/images/dashboard/orders.jpg'
import imgCovers from '@/assets/images/dashboard/covers.jpg'

const KPI_IMAGES = { tables: imgTables, revenue: imgRevenue, orders: imgOrders, covers: imgCovers }

// Aucune actualisation automatique : ouverture de l'écran, changement de période et bouton « Actualiser » seulement.
const PERIODS = [
  { key: 'week', label: 'Semaine' },
  { key: 'month', label: 'Mois' },
]
const TREND_ICONS = { success: TrendingUp, danger: TrendingDown, muted: Minus }
const FEED_ICONS = {
  order: ReceiptText, kitchen: ChefHat, cancel: X, payment: CreditCard, collection: Coins,
  table: Grid2X2, zreport: FileClock, invoice: ReceiptText, other: FileClock,
}

const authStore = useAuthStore()

const data = ref(null)
const error = ref(false)
const refreshing = ref(false)
const updatedAt = ref(null)
const selected = ref(null)

const startedAt = Date.now()
const greetingLine = computed(() => {
  const name = firstName(authStore.userName)
  return name ? `${greeting(startedAt)}, ${name}` : greeting(startedAt)
})
const today = dateLabel(startedAt)

// La période affichée est celle que le backend a renvoyée, pas celle qu'on a demandée
const period = computed(() => data.value?.period ?? 'week')
const cards = computed(() => dashboardCards(data.value))
const bars = computed(() => salesBars(data.value?.sales))
const day = computed(() => (selected.value === null ? null : selectedDay(data.value?.sales, selected.value, period.value)))
const summary = computed(() => salesSummary(data.value?.sales, period.value))
const service = computed(() => serviceInfo(data.value?.service))
const sellers = computed(() => bestSellerRows(data.value?.best_sellers))
const feed = computed(() => activityRows(data.value?.activity))
const orderRows = computed(() => recentOrderRows(data.value?.recent_orders))
const updatedLabel = computed(() => (updatedAt.value ? clockLabel(updatedAt.value) : ''))

const canSeeOrders = computed(() => authStore.canAccess('Orders'))
const canCreate = computed(() => authStore.canAccess('NewOrderSelect'))
const canSeeMenu = computed(() => authStore.canAccess('Menu'))
const canSeeLogs = computed(() => authStore.canAccess('Logs'))

let requestId = 0

// Une réponse arrivée après une requête plus récente est ignorée.
// Les erreurs sont déjà notifiées par l'intercepteur de services/api.js : pas de toast ici.
async function load(nextPeriod = period.value) {
  const token = ++requestId
  refreshing.value = true
  try {
    const body = await dashboardService.fetchDashboard(nextPeriod)
    if (token !== requestId) return
    data.value = body
    error.value = false
    selected.value = defaultSelectedIndex(body?.sales)
    updatedAt.value = Date.now()
  } catch {
    // Sans données déjà affichées : écran d'erreur. Sinon on garde l'affichage précédent.
    if (token === requestId && !data.value) error.value = true
  } finally {
    if (token === requestId) refreshing.value = false
  }
}

const setPeriod = (key) => {
  if (key !== period.value) load(key)
}

onMounted(() => load())
</script>

<style scoped>
.db-view { display: flex; flex-direction: column; gap: 22px; max-width: 1240px; margin: 0 auto; padding: 28px 28px 48px; min-height: 100vh; background: var(--bg); color: var(--text); font-family: var(--font-sans); }
.db-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.db-head h1 { margin: 0; font-family: var(--font-serif); font-size: 28px; letter-spacing: -0.02em; }
.db-date { margin: 4px 0 0; font-size: 13px; color: var(--text-muted); }
.db-head-right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.db-updated { font-size: 12px; color: var(--text-muted); }
.db-refresh { display: inline-flex; align-items: center; gap: 7px; padding: 9px 15px; border-radius: 12px; font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; color: var(--text); background: var(--surface); border: 1px solid var(--border); transition: background 0.15s ease, border-color 0.15s ease; }
.db-refresh:hover:not(:disabled) { background: var(--brand-soft); border-color: color-mix(in srgb, var(--brand-text) 40%, var(--border)); color: var(--brand-text); }
.db-refresh:disabled { opacity: 0.7; cursor: progress; }
.is-spinning { animation: db-spin 0.8s linear infinite; }
@keyframes db-spin { to { transform: rotate(360deg); } }

.db-btn { display: inline-flex; align-items: center; gap: 7px; padding: 9px 16px; border: 1px solid var(--brand-button); border-radius: 12px; font: inherit; font-size: 12.5px; font-weight: 700; text-decoration: none; cursor: pointer; background: var(--brand-button); color: #fff; }
.db-btn:hover { background: var(--brand-hover); border-color: var(--brand-hover); }
.db-btn--ghost { background: transparent; color: var(--brand-text); border-color: var(--brand-text); }
.db-btn--ghost:hover { background: var(--brand-soft); border-color: var(--brand-text); }

.db-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.db-kpi { display: flex; flex-direction: column; gap: 10px; padding: 18px 20px; border-radius: 16px; background: var(--surface); border: 1px solid var(--border); box-shadow: 0 1px 3px color-mix(in srgb, var(--text) 6%, transparent); }
.db-kpi-title { font-size: 12.5px; font-weight: 600; color: var(--text-muted); }
.db-kpi-value { font-size: 30px; font-weight: 800; line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.db-kpi.is-revenue .db-kpi-value { font-size: 24px; }
.db-kpi-value small { margin-left: 2px; font-size: 18px; font-weight: 500; color: var(--text-muted); }
.db-kpi-caption { margin: 0; font-size: 12px; font-weight: 600; color: var(--text-muted); }
.db-kpi-caption.tone-success { color: var(--success); }
.db-kpi-caption.tone-danger { color: var(--danger); }
.db-kpi { position: relative; overflow: hidden; min-height: 128px; padding-right: 100px; }
.db-kpi-img { position: absolute; right: -30px; bottom: -22px; width: 112px; height: 112px; border-radius: 50%; object-fit: cover; border: 3px solid var(--surface); box-shadow: 0 2px 10px color-mix(in srgb, var(--text) 18%, transparent); }
.db-kpi.is-tables .db-kpi-caption::before { content: ''; display: inline-block; width: 7px; height: 7px; margin-right: 6px; border-radius: 50%; background: var(--success); }

.db-grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 20px; align-items: start; }
.db-col { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
.db-card { display: flex; flex-direction: column; gap: 14px; padding: 20px; border-radius: 16px; background: var(--surface); border: 1px solid var(--border); }
.db-card--flush { padding: 0; gap: 0; overflow: hidden; }
.db-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.db-card-head--pad { padding: 18px 20px 14px; }
.db-card h2 { margin: 0; font-size: 15px; font-weight: 700; }
.db-sub { margin: 3px 0 0; font-size: 12px; color: var(--text-muted); }
.db-link { font-size: 12.5px; font-weight: 600; color: var(--brand-text); text-decoration: none; }
.db-link:hover { text-decoration: underline; }
.db-none { margin: 0; padding: 24px 12px; text-align: center; font-size: 13px; color: var(--text-muted); border: 1px dashed var(--border); border-radius: 12px; background: var(--surface-2); }
.db-muted { color: var(--text-muted); font-size: 12.5px; }
.db-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

.db-tabs { display: inline-flex; gap: 4px; padding: 4px; border-radius: 10px; background: var(--surface-2); border: 1px solid var(--border); }
.db-tabs button { padding: 6px 14px; border: 0; border-radius: 8px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; background: transparent; color: var(--text-muted); }
.db-tabs button.is-active { background: var(--surface); color: var(--brand-text); font-weight: 700; box-shadow: 0 1px 2px color-mix(in srgb, var(--text) 10%, transparent); }
.db-tabs button:disabled { cursor: progress; }

.db-bars-wrap { overflow-x: auto; padding-top: 18px; border-bottom: 1px solid var(--border); }
.db-bars { display: flex; align-items: flex-end; gap: 8px; min-width: 100%; width: max-content; padding: 0 4px 6px; }
.db-bar { flex: 1; min-width: 28px; display: flex; flex-direction: column; align-items: stretch; gap: 6px; padding: 0; border: 0; background: transparent; font: inherit; color: inherit; cursor: pointer; }
.db-bar-track { position: relative; height: 150px; display: block; }
.db-bar-fill { position: absolute; bottom: 0; left: 0; right: 0; margin: 0 auto; width: 70%; max-width: 44px; border-radius: 6px 6px 0 0; background: var(--chart-inactive); transition: background 0.15s ease; }
.db-bar:hover .db-bar-fill { background: var(--brand-soft); }
.db-bar.is-selected .db-bar-fill { background: var(--brand-button); }
.db-bar-fill.is-peak::after { content: ''; position: absolute; top: -6px; left: 50%; width: 9px; height: 9px; border-radius: 50%; transform: translateX(-50%); background: var(--gold); }
.db-bar-short { position: absolute; left: 0; right: 0; text-align: center; font-size: 10.5px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--text-muted); opacity: 0; transition: opacity 0.15s ease; white-space: nowrap; }
.db-bar:hover .db-bar-short, .db-bar.is-selected .db-bar-short { opacity: 1; }
.db-bar.is-selected .db-bar-short { color: var(--brand-text); }
.db-bar-future { position: absolute; bottom: 0; left: 0; right: 0; margin: 0 auto; width: 70%; max-width: 44px; height: 28px; border-radius: 6px 6px 0 0; border: 2px dashed var(--border); border-bottom: 0; }
.db-bar.is-selected .db-bar-future { border-color: var(--brand-button); }
.db-bar-label { text-align: center; font-size: 11.5px; font-weight: 600; color: var(--text-muted); }
.db-bar.is-selected .db-bar-label { color: var(--brand-text); font-weight: 800; }
.db-bar.is-future .db-bar-label { opacity: 0.6; }

.db-day { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 14px; border-radius: 12px; font-size: 12.5px; background: var(--surface-2); border: 1px solid var(--border); }
.db-chip { padding: 2px 9px; border-radius: 99px; font-size: 11px; font-weight: 700; background: var(--brand-soft); color: var(--brand-text); }
.db-summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding-top: 4px; font-size: 12.5px; color: var(--text-muted); }
.db-summary-figures { display: flex; flex-direction: column; gap: 4px; }
.db-summary strong { color: var(--text); font-variant-numeric: tabular-nums; }
.db-summary small { margin-left: 4px; font-size: 11.5px; }
.db-trend { display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 99px; font-size: 12px; font-weight: 700; background: var(--surface-2); color: var(--text-muted); }
.db-trend.tone-success { background: color-mix(in srgb, var(--success) 12%, transparent); color: var(--success); }
.db-trend.tone-danger { background: color-mix(in srgb, var(--danger) 12%, transparent); color: var(--danger); }

.db-ranking { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; }
.db-rank-row { display: flex; align-items: center; gap: 12px; }
.db-rank { width: 26px; font-size: 12px; font-weight: 800; color: var(--text-muted); }
.db-rank-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.db-rank-top { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.db-rank-name { font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-rank-qty { font-size: 12px; font-weight: 700; color: var(--text-muted); white-space: nowrap; }
.db-rank-money { min-width: 96px; text-align: right; font-size: 12.5px; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.db-meter { height: 6px; border-radius: 99px; overflow: hidden; background: var(--surface-2); border: 1px solid var(--border); }
.db-meter span { display: block; height: 100%; border-radius: 99px; background: var(--brand); }

.db-table-wrap { overflow-x: auto; border-top: 1px solid var(--border); }
.db-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.db-table th { padding: 11px 16px; text-align: left; font-size: 10.5px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; white-space: nowrap; color: var(--text-muted); background: var(--surface-2); border-bottom: 1px solid var(--border); }
.db-table td { padding: 12px 16px; border-bottom: 1px solid var(--border); white-space: nowrap; }
.db-table tbody tr:last-child td { border-bottom: 0; }
.db-table tbody tr:hover td { background: var(--surface-2); }
.db-num { font-weight: 700; font-variant-numeric: tabular-nums; }
.db-money { font-weight: 600; font-variant-numeric: tabular-nums; }
.db-takeaway { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; color: var(--brand-text); }
.db-eye { display: inline-grid; place-items: center; width: 30px; height: 30px; border-radius: 8px; color: var(--text-muted); background: var(--surface-2); border: 1px solid var(--border); }
.db-eye:hover { color: var(--brand-text); background: var(--brand-soft); }
.db-pill { display: inline-block; padding: 3px 10px; border-radius: 99px; font-size: 11px; font-weight: 600; background: var(--surface-2); color: var(--text-muted); }
.db-pill.tone-gold { background: color-mix(in srgb, var(--gold) 18%, transparent); color: var(--gold-text); }
.db-pill.tone-brand { background: color-mix(in srgb, var(--brand-button) 15%, transparent); color: var(--brand-text); }
.db-pill.tone-success { background: color-mix(in srgb, var(--success) 15%, transparent); color: var(--success); }
.db-pill.tone-soft { background: var(--brand-soft); color: var(--brand-text); }
.db-pill.tone-danger { background: color-mix(in srgb, var(--danger) 15%, transparent); color: var(--danger); }

.db-gauge-wrap { display: flex; flex-direction: column; align-items: center; padding-top: 6px; }
.db-gauge { width: 190px; height: 118px; }
.db-gauge path { fill: none; stroke-width: 10; stroke-linecap: round; }
.db-gauge-track { stroke: var(--gauge-track); }
.db-gauge-bar { stroke: var(--brand-button); transition: stroke-dasharray 0.5s ease; }
.db-gauge-text { display: flex; flex-direction: column; align-items: center; gap: 2px; margin-top: -34px; text-align: center; }
.db-gauge-text strong { font-size: 26px; font-weight: 800; letter-spacing: -0.02em; }
.db-gauge-text span { font-size: 12px; color: var(--text-muted); }
.db-fast { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 11px 14px; border-radius: 12px; font-size: 12.5px; color: var(--text-muted); background: var(--surface-2); border: 1px solid var(--border); }
.db-fast strong { color: var(--success); }

.db-feed { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.db-feed-row { display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; border-radius: 12px; background: var(--surface); border: 1px solid var(--border); }
.db-feed-ico { width: 32px; height: 32px; display: grid; place-items: center; flex-shrink: 0; border-radius: 10px; background: var(--surface-2); color: var(--text-muted); }
.db-feed-ico.tone-brand { background: var(--brand-soft); color: var(--brand-text); }
.db-feed-ico.tone-gold { background: color-mix(in srgb, var(--gold) 16%, transparent); color: var(--gold-text); }
.db-feed-ico.tone-success { background: color-mix(in srgb, var(--success) 14%, transparent); color: var(--success); }
.db-feed-ico.tone-danger { background: color-mix(in srgb, var(--danger) 14%, transparent); color: var(--danger); }
.db-feed-body { min-width: 0; }
.db-feed-title { margin: 0 0 5px; font-size: 12.5px; font-weight: 700; line-height: 1.35; }
.db-feed-meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 11px; color: var(--text-muted); }
.db-tag { padding: 1px 7px; border-radius: 6px; font-weight: 600; background: var(--surface-2); color: var(--text); }
.db-card-foot { display: flex; align-items: center; justify-content: space-between; padding-top: 12px; border-top: 1px solid var(--border); font-size: 11.5px; color: var(--text-muted); }

.db-state { margin: 0; padding: 36px 16px; text-align: center; font-size: 13px; border-radius: 16px; color: var(--text-muted); background: var(--surface); border: 1px solid var(--border); }
.db-state--error { display: flex; flex-direction: column; align-items: center; gap: 12px; color: var(--danger); }
.db-state--error p { margin: 0; }
.db-empty { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 32px 16px; color: var(--text-muted); border-top: 1px solid var(--border); }
.db-empty p { margin: 0; font-size: 13px; }
.db-skeleton { display: flex; flex-direction: column; gap: 12px; }

@media (max-width: 1100px) {
  .db-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .db-grid { grid-template-columns: 1fr; }
}
@media (max-width: 600px) {
  .db-view { padding: 20px 16px 40px; }
  .db-kpis { grid-template-columns: 1fr; }
}
/* ── Téléphone ── */
@media (max-width: 720px) {
  .db-view { padding: 12px 12px 40px; gap: 16px; }
  .db-head h1 { font-size: 22px; }
  .db-head-right { width: 100%; }
  .db-updated { width: 100%; }
  .db-refresh, .db-btn { flex: 1; justify-content: center; min-height: 44px; }
  .db-card { padding: 14px; }
  .db-card-head--pad { padding: 14px; }
  .db-tabs button { min-height: 40px; padding: 6px 18px; }
  .db-rank-money { min-width: 0; }
  .db-eye { width: 44px; height: 44px; }
  .db-table th, .db-table td { padding: 10px 12px; }
}
@media (prefers-reduced-motion: reduce) {
  .is-spinning { animation: none; }
  .db-gauge-bar, .db-bar-fill, .db-bar-short { transition: none; }
}
</style>
