<template>
  <div class="platform">
    <aside class="side">
      <div class="brand">Clic<em>&amp;</em>Table</div>
      <div class="side-item">♛ Espace Super Admin</div>
      <div class="side-user">
        <span>{{ authStore.userName }}</span>
        <button class="side-logout" @click="logout">Déconnexion</button>
      </div>
    </aside>

    <main class="main">
      <header class="card hero">
        <p class="role">♛ Super Administrateur, accès complet</p>
        <h1>Espace Super Administrateur</h1>
        <p class="muted">Suivez les restaurants inscrits, leurs essais et leurs accès.</p>
        <nav class="pills views">
          <button
            v-for="view in VIEWS"
            :key="view.value"
            class="pill"
            :class="{ active: currentView === view.value }"
            :data-test="`view-${view.value}`"
            @click="currentView = view.value"
          >
            {{ view.label }}
            <span v-if="view.value === 'restaurants'" class="count">{{ stats.restaurants ?? '—' }}</span>
          </button>
        </nav>
      </header>

      <section v-if="currentView === 'overview'" class="stat-row">
        <button class="card stat" @click="goTo('')">
          <span class="label">Restaurants</span>
          <strong>{{ stats.restaurants ?? '—' }}</strong>
          <span class="muted">{{ stats.active ?? 0 }} actifs, {{ stats.trial ?? 0 }} en essai</span>
        </button>
        <button class="card stat" @click="goTo('trial')">
          <span class="label">Essais expirés</span>
          <strong class="amber">{{ stats.trials_expired ?? '—' }}</strong>
          <span class="muted">Accès coupé après 14 jours</span>
        </button>
        <button class="card stat" @click="goTo('suspended')">
          <span class="label">Bloqués</span>
          <strong class="red">{{ stats.suspended ?? '—' }}</strong>
          <span class="muted">Restaurants suspendus</span>
        </button>
        <div class="card stat">
          <span class="label">Commandes</span>
          <strong>{{ stats.orders_last_30d ?? '—' }}</strong>
          <span class="muted">Sur les 30 derniers jours</span>
        </div>
      </section>

      <template v-else>
        <div class="card toolbar">
          <div class="pills">
            <button
              v-for="tab in TABS"
              :key="tab.value"
              class="pill"
              :class="{ active: statusFilter === tab.value }"
              @click="setFilter(tab.value)"
            >
              {{ tab.label }} ({{ stats[tab.stat] ?? 0 }})
            </button>
          </div>
          <input v-model="search" class="search" type="search" placeholder="Rechercher nom ou e-mail…" @input="onSearch" />
        </div>

        <p v-if="loading" class="card empty">Chargement…</p>
        <p v-else-if="!restaurants.length" class="card empty">Aucun restaurant.</p>
        <div v-else class="grid">
          <article v-for="r in restaurants" :key="r.id" class="card r-card" :class="{ blocked: r.status === 'suspended' }">
            <div class="r-head">
              <div>
                <h2>{{ r.name }}</h2>
                <p class="muted">{{ r.email }}</p>
              </div>
              <span class="badge" :class="badgeClass(r)">{{ statusLabel(r) }}</span>
            </div>

            <dl>
              <div><dt>Contact</dt><dd>{{ r.phone || '—' }}</dd></div>
              <div><dt>Inscrit le</dt><dd>{{ formatDate(r.created_at) }}</dd></div>
              <div><dt>Comptes liés</dt><dd>{{ r.users_count }}</dd></div>
              <div><dt>Fin d’essai</dt><dd>{{ r.status === 'trial' ? formatDate(r.trial_ends_at) : '—' }}</dd></div>
              <div><dt>Tables</dt><dd>{{ r.tables_count }}</dd></div>
              <div><dt>Commandes</dt><dd>{{ r.orders_count }}</dd></div>
            </dl>

            <div class="actions">
              <button v-if="r.status !== 'active'" class="btn soft" :disabled="busy === r.id" @click="activate(r)">Activer</button>
              <button v-if="r.status === 'trial'" class="btn" :disabled="busy === r.id" @click="extendTrial(r)">+14 j d’essai</button>
              <button v-if="r.status !== 'suspended'" class="btn danger" :disabled="busy === r.id" @click="suspend(r)">Bloquer</button>
            </div>
          </article>
        </div>

        <div v-if="pagination.last_page > 1" class="pager">
          <button class="btn" :disabled="pagination.current_page <= 1" @click="load(pagination.current_page - 1)">Précédent</button>
          <span>Page {{ pagination.current_page }} / {{ pagination.last_page }}</span>
          <button class="btn" :disabled="pagination.current_page >= pagination.last_page" @click="load(pagination.current_page + 1)">Suivant</button>
        </div>
      </template>
    </main>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/services/api'
import { toast } from '@/composables/useNotif'
import { useAuthStore } from '@/stores/auth'

const TABS = [
  { value: '', label: 'Tous', stat: 'restaurants' },
  { value: 'trial', label: 'En essai', stat: 'trial' },
  { value: 'active', label: 'Actifs', stat: 'active' },
  { value: 'suspended', label: 'Bloqués', stat: 'suspended' },
]

const VIEWS = [
  { value: 'overview', label: 'Vue d’ensemble' },
  { value: 'restaurants', label: 'Restaurants' },
]
const currentView = ref('overview')

const router = useRouter()
const authStore = useAuthStore()

const stats = ref({})
const restaurants = ref([])
const pagination = ref({ current_page: 1, last_page: 1 })
const loading = ref(false)
const busy = ref(null)
const statusFilter = ref('')
const search = ref('')
let searchTimer = null

const isExpired = (r) => r.status === 'trial' && r.trial_ends_at && new Date(r.trial_ends_at) < new Date()

const statusLabel = (r) => {
  if (isExpired(r)) return 'Essai expiré'
  return { active: 'Actif', trial: 'Essai', suspended: 'Bloqué' }[r.status] || r.status
}

const badgeClass = (r) => (isExpired(r) ? 'expired' : r.status)

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

async function loadStats() {
  try {
    stats.value = (await api.get('/platform/stats')).data
  } catch {
    // erreur déjà notifiée par l'intercepteur
  }
}

async function load(page = 1) {
  loading.value = true
  try {
    const { data } = await api.get('/platform/restaurants', {
      params: { page, status: statusFilter.value || undefined, search: search.value || undefined },
    })
    restaurants.value = data.data
    pagination.value = { current_page: data.current_page, last_page: data.last_page }
  } catch {
    restaurants.value = []
  } finally {
    loading.value = false
  }
}

function setFilter(value) {
  statusFilter.value = value
  load()
}

function goTo(status) {
  currentView.value = 'restaurants'
  setFilter(status)
}

function onSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => load(), 300)
}

async function update(r, payload, successMessage) {
  busy.value = r.id
  try {
    await api.patch(`/platform/restaurants/${r.id}`, payload)
    toast.success(successMessage)
    await Promise.all([load(pagination.value.current_page), loadStats()])
  } catch {
    // erreur déjà notifiée par l'intercepteur
  } finally {
    busy.value = null
  }
}

function activate(r) {
  if (!window.confirm(`Activer l'abonnement de « ${r.name} » ?\nÀ faire après réception du paiement.`)) return
  update(r, { status: 'active' }, `${r.name} activé`)
}

function suspend(r) {
  if (!window.confirm(`Bloquer « ${r.name} » ?\nTous ses utilisateurs perdront l'accès immédiatement.`)) return
  update(r, { status: 'suspended' }, `${r.name} bloqué`)
}

function extendTrial(r) {
  const base = isExpired(r) || !r.trial_ends_at ? new Date() : new Date(r.trial_ends_at)
  base.setDate(base.getDate() + 14)
  update(r, { trial_ends_at: base.toISOString() }, `Essai de ${r.name} prolongé`)
}

function logout() {
  api.post('/logout').catch(() => {})
  authStore.logout()
  router.push('/login')
}

onMounted(() => {
  loadStats()
  load()
})
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Serif+Display&display=swap');

.platform { display: flex; min-height: 100vh; background: #f4f4f7; color: #1c1326; font-family: 'DM Sans', sans-serif; }

.side { width: 240px; flex-shrink: 0; position: sticky; top: 0; height: 100vh; display: flex; flex-direction: column; gap: 20px; padding: 20px 10px; background: #1e0433; color: white; }
.brand { font-size: 18px; font-weight: 700; padding: 0 10px; }
.brand em { font-style: normal; color: #facc15; }
.side-item { padding: 11px 12px; border-radius: 11px; border-left: 3px solid #facc15; background: #560089; font-size: 13px; font-weight: 600; }
.side-user { margin-top: auto; display: flex; flex-direction: column; gap: 8px; padding: 0 8px; font-size: 13px; }
.side-logout { font: inherit; padding: 8px; border-radius: 9px; border: 1px solid rgba(255,255,255,.2); background: none; color: white; cursor: pointer; }

.main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px; padding: 28px 32px 48px; }
.card { background: white; border: 1px solid #dddce3; border-radius: 16px; }
.muted { margin: 0; font-size: 12px; color: #6f6a78; }

.hero { padding: 20px; }
.role { margin: 0 0 4px; font-size: 12px; font-weight: 700; color: #5b00e6; }
h1 { margin: 0 0 4px; font: 400 26px 'DM Serif Display', serif; }
.views { margin-top: 16px; padding-top: 12px; border-top: 1px solid #dddce3; }

.pills { display: flex; flex-wrap: wrap; gap: 8px; }
.pill { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 8px 14px; border-radius: 12px; border: 1px solid #dddce3; background: #f8f8fa; color: #6f6a78; font: 600 12px 'DM Sans', sans-serif; cursor: pointer; }
.pill.active { background: #560089; border-color: #560089; color: white; }
.count { padding: 1px 6px; border-radius: 6px; background: rgba(125,125,125,.18); }

.stat-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.stat { display: flex; flex-direction: column; gap: 8px; padding: 20px; text-align: left; font-family: inherit; color: inherit; }
button.stat { cursor: pointer; }
.label { font-size: 12px; font-weight: 700; color: #6f6a78; }
.stat strong { font-size: 30px; font-variant-numeric: tabular-nums; }
.amber { color: #b45309; }
.red { color: #e11d48; }

.toolbar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; padding: 16px; }
.search { flex: 0 1 290px; min-height: 40px; padding: 8px 14px; border-radius: 12px; border: 1px solid #dddce3; background: #f8f8fa; font: inherit; font-size: 13px; }
.empty { margin: 0; padding: 32px; text-align: center; color: #6f6a78; }

.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 16px; }
.r-card { display: flex; flex-direction: column; gap: 14px; padding: 20px; }
.r-card.blocked { border-color: #fda4af; }
.r-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
h2 { margin: 0 0 2px; font-size: 16px; }
dl { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 0; }
dt { font-size: 11px; font-weight: 700; color: #6f6a78; }
dd { margin: 0; font-size: 13px; font-weight: 600; }

.badge { flex-shrink: 0; padding: 4px 10px; border-radius: 8px; border: 1px solid; font-size: 11px; font-weight: 700; }
.badge.active { background: #d1fae5; color: #047857; }
.badge.trial { background: #ede9fe; color: #5b21b6; }
.badge.expired { background: #fef3c7; color: #92400e; }
.badge.suspended { background: #ffe4e6; color: #be123c; }

.actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: auto; padding-top: 14px; border-top: 1px solid #dddce3; }
.btn { min-height: 38px; padding: 6px 12px; border-radius: 12px; border: 1px solid #dddce3; background: white; color: #1c1326; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.btn.soft { background: #f3e5f8; border-color: #f3e5f8; color: #560089; }
.btn.danger { background: #ffe4ea; border-color: #fda4af; color: #be123c; }
.btn:disabled { opacity: .5; cursor: not-allowed; }
.pager { display: flex; justify-content: center; align-items: center; gap: 12px; font-size: 13px; }

@media (max-width: 1100px) { .stat-row { grid-template-columns: 1fr 1fr; } }
@media (max-width: 720px) {
  .platform { flex-direction: column; }
  .side { position: static; width: auto; height: auto; padding: 12px; gap: 10px; }
  .side-item { display: none; }
  .side-user { margin: 0; flex-direction: row; justify-content: space-between; align-items: center; }
  .main { padding: 12px; }
  .grid { grid-template-columns: 1fr; }
  .search { flex: 1 1 100%; font-size: 16px; }
  .pill, .btn, .side-logout { min-height: 44px; }
}
</style>
