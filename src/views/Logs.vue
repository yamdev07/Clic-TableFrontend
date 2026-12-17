<template>
  <div class="lg-view">
    <header class="lg-head">
      <div>
        <div class="lg-title">
          <h1>Journal d’activité</h1>
          <span v-if="counts" class="lg-badge" data-test="archive-badge">Registre figé · {{ totalText }}</span>
        </div>
        <p class="lg-sub">
          Historique exhaustif depuis la création du restaurant (commandes, paiements, menu, paramètres fiscaux, tables,
          utilisateurs) : pas de temps réel, dédié à l’audit.
        </p>
      </div>
      <button type="button" class="lg-btn" :disabled="loading" data-test="refresh" @click="load(pagination.current_page)">
        {{ loading ? 'Actualisation…' : 'Actualiser l’archive' }}
      </button>
    </header>

    <section class="lg-card lg-filters-card">
      <div class="lg-tabs" role="tablist">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          :class="{ active: filters.scope === tab.key }"
          :data-test="`scope-${tab.key}`"
          @click="setScope(tab.key)"
        >
          {{ tab.label }}<template v-if="tab.count !== null"> ({{ tab.count }})</template>
        </button>
      </div>

      <div class="lg-filters">
        <div class="lg-field">
          <label for="lg-category">Catégorie</label>
          <select id="lg-category" v-model="filters.category" data-test="category" @change="load(1)">
            <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
        </div>
        <div class="lg-field">
          <label for="lg-search">Rechercher dans le registre</label>
          <input
            id="lg-search"
            v-model="filters.search"
            type="search"
            placeholder="Plat, utilisateur, ticket, action…"
            data-test="search"
            @input="onSearchInput"
          />
        </div>
        <div class="lg-field">
          <label for="lg-from">Période (optionnel)</label>
          <div class="lg-dates">
            <input id="lg-from" v-model="filters.date_from" type="date" data-test="date-from" @change="load(1)" />
            <span>à</span>
            <input v-model="filters.date_to" type="date" aria-label="Date de fin" data-test="date-to" @change="load(1)" />
          </div>
        </div>
      </div>

      <button v-if="filtersActive" type="button" class="lg-clear" data-test="clear" @click="clearFilters">
        Effacer les filtres
      </button>
    </section>

    <div class="lg-cards">
      <button
        v-for="card in cards"
        :key="card.key"
        type="button"
        class="lg-cat"
        :class="[`tone-${card.tone}`, { active: filters.category === card.key }]"
        :data-test="`card-${card.key}`"
        @click="pickCategory(card.key)"
      >
        <span class="lg-cat-ico">{{ card.icon }}</span>
        <span class="lg-cat-text">
          <strong>{{ card.count }}</strong>
          <small>{{ card.label }}</small>
        </span>
      </button>
    </div>

    <section class="lg-card lg-list" :class="{ 'is-loading': loading && logs.length }">
      <p v-if="loading && !logs.length" class="lg-state" data-test="loading">Chargement du journal…</p>

      <div v-else-if="loadError" class="lg-state lg-state--error" data-test="error">
        <p>Impossible de charger le journal.</p>
        <button type="button" class="lg-btn" data-test="retry" @click="load(pagination.current_page)">Réessayer</button>
      </div>

      <p v-else-if="!rows.length" class="lg-state" data-test="empty">Aucun événement enregistré pour cette sélection.</p>

      <template v-else>
        <article v-for="row in rows" :key="row.id" class="lg-row" data-test="log-row">
          <span class="lg-ico" :class="`tone-${row.tone}`">{{ row.icon }}</span>
          <div class="lg-body">
            <p class="lg-text">{{ row.title }}</p>
            <div class="lg-meta">
              <span class="lg-tag tone-brand">{{ row.badge }}</span>
              <span class="lg-tag" :class="row.operational ? 'tone-success' : 'tone-muted'">{{ row.scopeLabel }}</span>
              <code class="lg-code">{{ row.action }}</code>
              <span class="lg-who">· {{ row.user }}<template v-if="row.ip"> · IP {{ row.ip }}</template></span>
            </div>
          </div>
          <time class="lg-time">{{ row.time }}</time>
        </article>
      </template>

      <div v-if="pagination.last_page > 1" class="lg-pager">
        <button type="button" :disabled="pagination.current_page <= 1" data-test="prev" aria-label="Page précédente" @click="load(pagination.current_page - 1)">←</button>
        <span data-test="page-info">
          Page {{ pagination.current_page }} / {{ pagination.last_page }}
          <small>({{ pagination.total }} événements)</small>
        </span>
        <button type="button" :disabled="pagination.current_page >= pagination.last_page" data-test="next" aria-label="Page suivante" @click="load(pagination.current_page + 1)">→</button>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { logService } from '@/services/logService'
import {
  buildLogParams,
  categoryCards,
  categoryOptions,
  hasActiveFilters,
  logRow,
  scopeTabs,
  totalLabel,
} from '@/utils/activityLog'

// Le journal ne se recharge jamais seul : ouverture, filtre, « Actualiser l’archive » uniquement.
const SEARCH_DELAY = 400

const logs = ref([])
const counts = ref(null)
const pagination = ref({ current_page: 1, last_page: 1, total: 0 })
const loading = ref(false)
const loadError = ref(false)
const filters = reactive({ category: '', scope: 'all', search: '', date_from: '', date_to: '' })

const options = categoryOptions()
const tabs = computed(() => scopeTabs(counts.value))
const cards = computed(() => categoryCards(counts.value))
const rows = computed(() => logs.value.map(logRow))
const totalText = computed(() => totalLabel(counts.value))
const filtersActive = computed(() => hasActiveFilters(filters))

let requestId = 0
let searchTimer = null

// Une réponse arrivée après une requête plus récente est ignorée
async function load(page = 1) {
  const token = ++requestId
  loading.value = true
  loadError.value = false
  try {
    const body = await logService.fetchLogs(buildLogParams(filters, page))
    if (token !== requestId) return
    logs.value = body.data ?? []
    counts.value = body.counts ?? null
    pagination.value = {
      current_page: body.current_page ?? 1,
      last_page: body.last_page ?? 1,
      total: body.total ?? 0,
    }
  } catch {
    // l'erreur est déjà notifiée par l'intercepteur de services/api.js
    if (token === requestId) loadError.value = true
  } finally {
    if (token === requestId) loading.value = false
  }
}

const setScope = (key) => {
  filters.scope = key
  load(1)
}

const pickCategory = (key) => {
  filters.category = filters.category === key ? '' : key
  load(1)
}

const onSearchInput = () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => load(1), SEARCH_DELAY)
}

const clearFilters = () => {
  clearTimeout(searchTimer)
  Object.assign(filters, { category: '', scope: 'all', search: '', date_from: '', date_to: '' })
  load(1)
}

onMounted(() => load(1))
onBeforeUnmount(() => clearTimeout(searchTimer))
</script>

<style scoped>
.lg-view { display: flex; flex-direction: column; gap: 18px; max-width: 1240px; margin: 0 auto; padding: 28px 28px 48px; min-height: 100vh; background: var(--bg); color: var(--text); font-family: var(--font-sans); }
.lg-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.lg-title { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.lg-title h1 { margin: 0; font-family: var(--font-serif); font-size: 26px; }
.lg-badge { padding: 4px 10px; border-radius: 8px; font-size: 11px; font-weight: 600; background: var(--surface-2); color: var(--text-muted); border: 1px solid var(--border); }
.lg-sub { margin: 6px 0 0; max-width: 760px; font-size: 12.5px; color: var(--text-muted); }
.lg-btn { padding: 9px 16px; border-radius: 12px; font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.lg-btn:hover:not(:disabled) { background: var(--surface-2); }
.lg-btn:disabled { opacity: 0.6; cursor: not-allowed; }
.lg-card { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.lg-filters-card { display: flex; flex-direction: column; gap: 14px; padding: 18px 20px; }
.lg-tabs { display: flex; gap: 8px; flex-wrap: wrap; padding-bottom: 12px; border-bottom: 1px solid var(--border); }
.lg-tabs button { padding: 7px 14px; border-radius: 10px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; background: var(--surface-2); color: var(--text-muted); border: 1px solid var(--border); }
.lg-tabs button.active { background: var(--brand-button); border-color: var(--brand-button); color: #fff; }
.lg-filters { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.lg-field { display: flex; flex-direction: column; gap: 6px; }
.lg-field label { font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-muted); }
.lg-field select, .lg-field input { padding: 9px 11px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); color: var(--text); font: inherit; font-size: 12.5px; outline: none; }
.lg-field select:focus, .lg-field input:focus { border-color: var(--brand-text); }
.lg-dates { display: flex; align-items: center; gap: 8px; }
.lg-dates input { flex: 1; min-width: 0; }
.lg-dates span { font-size: 12px; color: var(--text-muted); }
.lg-clear { align-self: flex-start; padding: 7px 12px; border-radius: 10px; font: inherit; font-size: 12px; cursor: pointer; color: var(--danger); background: color-mix(in srgb, var(--danger) 10%, transparent); border: 1px solid color-mix(in srgb, var(--danger) 30%, transparent); }
.lg-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.lg-cat { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 16px; font: inherit; text-align: left; cursor: pointer; color: var(--text); background: var(--surface); border: 1px solid var(--border); }
.lg-cat:hover { background: var(--surface-2); }
.lg-cat.active { border-color: var(--brand-text); box-shadow: 0 0 0 2px color-mix(in srgb, var(--brand-text) 20%, transparent); }
.lg-cat-ico { width: 36px; height: 36px; display: grid; place-items: center; flex-shrink: 0; border-radius: 12px; font-size: 16px; background: var(--surface-2); }
.lg-cat-text { display: flex; flex-direction: column; }
.lg-cat-text strong { font-size: 16px; font-variant-numeric: tabular-nums; }
.lg-cat-text small { font-size: 11px; color: var(--text-muted); }
.lg-list { overflow: hidden; }
.lg-list.is-loading { opacity: 0.65; }
.lg-state { margin: 0; padding: 48px 16px; text-align: center; font-size: 13px; color: var(--text-muted); }
.lg-state--error { display: flex; flex-direction: column; align-items: center; gap: 12px; color: var(--danger); }
.lg-state--error p { margin: 0; }
.lg-row { display: flex; align-items: flex-start; gap: 14px; padding: 14px 18px; border-bottom: 1px solid var(--border); }
.lg-row:last-of-type { border-bottom: 0; }
.lg-row:hover { background: var(--surface-2); }
.lg-ico { width: 36px; height: 36px; display: grid; place-items: center; flex-shrink: 0; border-radius: 12px; font-size: 16px; background: var(--surface-2); border: 1px solid var(--border); }
.lg-body { flex: 1; min-width: 0; }
.lg-text { margin: 0 0 6px; font-size: 13px; font-weight: 700; }
.lg-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.lg-tag { padding: 2px 8px; border-radius: 8px; font-size: 10.5px; font-weight: 600; background: var(--surface-2); }
.lg-tag.tone-brand { background: var(--brand-soft); color: var(--brand-text); }
.lg-tag.tone-success { background: color-mix(in srgb, var(--success) 12%, transparent); color: var(--success); }
.lg-tag.tone-muted { background: var(--surface-2); color: var(--text-muted); }
.lg-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10.5px; color: var(--text-muted); }
.lg-who { font-size: 11.5px; color: var(--text-muted); }
.lg-time { flex-shrink: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; color: var(--text-muted); }
.lg-pager { display: flex; align-items: center; justify-content: center; gap: 16px; padding: 14px; border-top: 1px solid var(--border); font-size: 13px; color: var(--text-muted); }
.lg-pager button { width: 32px; height: 32px; border-radius: 8px; cursor: pointer; background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.lg-pager button:disabled { opacity: 0.35; cursor: not-allowed; }
.lg-pager small { margin-left: 6px; }
@media (max-width: 860px) {
  .lg-filters { grid-template-columns: 1fr; }
  .lg-row { flex-wrap: wrap; }
  .lg-time { width: 100%; padding-left: 50px; }
}
/* ── Téléphone ── */
@media (max-width: 720px) {
  .lg-view { padding: 12px 12px 32px; gap: 14px; }
  .lg-title h1 { font-size: 22px; }
  .lg-btn { width: 100%; min-height: 44px; }
  .lg-filters-card { padding: 14px; }
  .lg-tabs button { min-height: 44px; }
  .lg-field select, .lg-field input { min-height: 44px; font-size: 16px; }
  .lg-clear { min-height: 44px; }
  .lg-cards { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
  .lg-row { padding: 12px; }
  .lg-code { overflow-wrap: anywhere; }
  .lg-pager button { width: 44px; height: 44px; }
}
</style>
