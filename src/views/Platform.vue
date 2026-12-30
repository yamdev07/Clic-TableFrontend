<template>
  <div class="platform">
    <PlatformRestaurantDialog v-if="dialog" :mode="dialog.mode" :restaurant="dialog.restaurant" @close="dialog = null" @saved="dialog = null; refresh()" />
    <PlatformAccountForm v-if="creating" @close="creating = false" @saved="creating = false; refresh()" />
    <aside class="side">
      <div class="brand">Clic<em>&amp;</em>Table</div>
      <span class="nav-title">NAVIGATION</span>
      <div class="side-item"><Icon name="crown" /> Espace Super Admin</div>
      <div class="side-user">
        <span>{{ authStore.userName }}</span>
        <button class="side-logout" @click="logout">Déconnexion</button>
      </div>
    </aside>

    <div class="content">
      <div class="topbar">
        <div>
          <strong class="serif">Espace Super Administrateur</strong>
          <p class="muted date">{{ today }}</p>
        </div>
        <div class="row">
          <button class="square" title="Actualiser" aria-label="Actualiser" @click="refresh"><Icon name="refresh" /></button>
          <span class="avatar">SA</span>
        </div>
      </div>

      <main class="main">
        <header class="card hero">
          <div class="hero-top">
            <div>
              <p class="role"><Icon name="crown" /> {{ authStore.isSuperAdmin ? 'Super Administrateur · Accès complet & compte protégé' : 'Sous-Admin · Gestion déléguée' }}</p>
              <h1 class="serif">Espace Super Administrateur</h1>
              <p class="muted intro">Centralisez les restaurants inscrits : suivre les essais, activer, bloquer et débloquer les accès.</p>
            </div>
            <div class="row">
              <button class="btn" @click="creating = true"><Icon name="users" /> Créer un compte</button>
              <button class="btn main-btn" @click="dialog = { mode: 'create' }"><Icon name="plus" /> Nouveau restaurant</button>
            </div>
          </div>
          <nav class="pills views">
            <button
              v-for="view in VIEWS.filter((v) => authStore.isSuperAdmin || !['journal', 'team'].includes(v.value))"
              :key="view.value"
              class="pill"
              :class="{ active: currentView === view.value }"
              :disabled="view.soon"
              :title="view.soon ? 'Bientôt disponible' : undefined"
              :data-test="`view-${view.value}`"
              @click="currentView = view.value"
            >
              <Icon :name="view.icon" /> {{ view.label }}
              <span v-if="view.value === 'restaurants'" class="count">{{ stats.restaurants ?? '—' }}</span>
              <span v-if="view.value === 'accounts'" class="count">{{ accountCounts.total ?? '—' }}</span>
              <span v-if="view.value === 'team'" class="count">{{ subAdminCount }}</span>
              <span v-if="view.value === 'journal'" class="count">{{ logTotal ?? '—' }}</span>
            </button>
          </nav>
        </header>

        <template v-if="currentView === 'overview'">
          <section class="stat-row">
            <button class="card stat" @click="goTo('')">
              <span class="label">Restaurants <Icon name="store" class="violet" /></span>
              <strong>{{ stats.restaurants ?? '—' }}</strong>
              <span class="muted">{{ stats.active ?? 0 }} actifs · {{ stats.trial ?? 0 }} en essai</span>
            </button>
            <button class="card stat" @click="currentView = 'accounts'">
              <span class="label">Comptes inscrits <Icon name="users" class="green" /></span>
              <strong>{{ accountCounts.total ?? '—' }}</strong>
              <span class="muted">{{ accountCounts.active ?? 0 }} actifs · {{ accountCounts.blocked ?? 0 }} bloqués</span>
            </button>
            <button v-if="authStore.isSuperAdmin" class="card stat" @click="currentView = 'team'">
              <span class="label">Sous-admins nommés <Icon name="shield" class="blue" /></span>
              <strong class="blue">{{ subAdminCount }}</strong>
              <span class="muted">+ 1 Super Admin protégé</span>
            </button>
            <button class="card stat" @click="goTo('suspended')">
              <span class="label">Total bloqués <Icon name="ban" class="red" /></span>
              <strong class="red">{{ stats.suspended ?? '—' }}</strong>
              <span class="muted">Restaurants suspendus</span>
            </button>
          </section>

          <div class="columns" :style="authStore.isSuperAdmin ? '' : 'grid-template-columns: 1fr'">
            <section class="card panel">
              <div class="panel-head">
                <Icon name="crown" class="blue big" />
                <div>
                  <h3>Hiérarchie &amp; Protection des comptes</h3>
                  <p class="muted">Règles de la plateforme</p>
                </div>
              </div>
              <div class="rule owner">
                <b><Icon name="lock" /> Super Administrateur</b>
                <p>Gère tous les restaurants. Lui seul pourra nommer des Sous-Admins et consulter le journal.</p>
              </div>
              <div class="rule">
                <b><Icon name="shield" /> Sous-Admin</b>
                <p>Accès délégué, sans suppression, sans nomination et sans journal.</p>
              </div>
              <button v-if="authStore.isSuperAdmin" class="btn soft wide" @click="currentView = 'team'"><Icon name="shield" /> Ouvrir l’équipe Sous-Admin</button>
            </section>

            <PlatformLogs recent v-if="authStore.isSuperAdmin" :key="refreshKey" @open="currentView = 'journal'" @total="logTotal = $event" />
          </div>
        </template>

        <PlatformAccounts @changed="loadAccountCounts" v-else-if="currentView === 'accounts'" :key="`comptes-${refreshKey}`" />
        <PlatformTeam v-else-if="currentView === 'team'" :key="`equipe-${refreshKey}`" @changed="loadAccountCounts" />
        <PlatformLogs v-else-if="currentView === 'journal'" :key="`journal-${refreshKey}`" @total="logTotal = $event" />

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
            <input v-model="search" class="search" type="search" placeholder="Rechercher restaurant, e-mail…" @input="onSearch" />
          </div>

          <p v-if="loading" class="card empty">Chargement…</p>
          <p v-else-if="!restaurants.length" class="card empty">Aucun restaurant.</p>
          <div v-else class="grid">
            <article v-for="r in restaurants" :key="r.id" class="card r-card" :class="{ blocked: r.status === 'suspended' }">
              <div class="r-head">
                <div>
                  <h2>{{ r.name }}</h2>
                  <p class="muted">{{ r.address || r.email }}</p>
                </div>
                <span class="badge" :class="badgeClass(r)">{{ statusLabel(r) }}</span>
              </div>

              <dl>
                <div><dt>PROPRIÉTAIRE</dt><dd>{{ r.users?.[0]?.name || 'Non renseigné' }}</dd></div>
                <div><dt>CONTACT</dt><dd>{{ r.phone || '—' }}</dd></div>
                <div><dt>COMPTES LIÉS</dt><dd>{{ r.users_count }} compte{{ r.users_count > 1 ? 's' : '' }}</dd></div>
                <div><dt>INSCRIT LE</dt><dd>{{ formatDate(r.created_at) }}</dd></div>
                <div><dt>FIN D’ESSAI</dt><dd>{{ r.status === 'trial' ? formatDate(r.trial_ends_at) : '—' }}</dd></div>
              </dl>

              <p v-if="r.suspended_reason" class="info motif"><b>Motif :</b> {{ r.suspended_reason }}</p>
              <p v-if="r.platform_note" class="info"><b>Note interne :</b> {{ r.platform_note }}</p>
              <p class="info"><b>Activité :</b> {{ r.tables_count }} tables · {{ r.orders_count }} commandes</p>

              <div class="actions">
                <button class="btn soft" :disabled="busy === r.id" @click="enter(r)"><Icon name="arrow" /> Accéder</button>
                <button v-if="r.status !== 'active'" class="btn ok" :disabled="busy === r.id" @click="activate(r)">Activer</button>
                <button v-if="r.status === 'trial'" class="btn" :disabled="busy === r.id" @click="extendTrial(r)">+14 j d’essai</button>
                <button v-if="r.status !== 'suspended'" class="btn danger" :disabled="busy === r.id" @click="suspend(r)"><Icon name="ban" /> Bloquer</button>
                <button class="btn" @click="dialog = { mode: 'note', restaurant: r }">Note</button>
                <button v-if="authStore.isSuperAdmin" class="btn trash" title="Supprimer" aria-label="Supprimer" :disabled="busy === r.id" @click="removeRestaurant(r)"><Icon name="trash" /></button>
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
  </div>
</template>

<script setup>
import { h, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/services/api'
import { start as startVisit } from '@/utils/impersonation'
import PlatformAccounts from '@/components/platform/PlatformAccounts.vue'
import PlatformTeam from '@/components/platform/PlatformTeam.vue'
import PlatformRestaurantDialog from '@/components/platform/PlatformRestaurantDialog.vue'
import PlatformAccountForm from '@/components/platform/PlatformAccountForm.vue'
import PlatformLogs from '@/components/platform/PlatformLogs.vue'
import { toast } from '@/composables/useNotif'
import { useAuthStore } from '@/stores/auth'

const ICONS = {
  crown: '<path d="m3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 7.5 8 9 4.5-1.5 8-4 8-9V6l-8-3Z"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M18 15a6 6 0 0 1 4 6"/>',
  store: '<path d="M3 9 5 3h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 12v9h14v-9"/>',
  log: '<path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  arrow: '<path d="M7 17 17 7M9 7h8v8"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
}

const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

const accountCounts = ref({})
const refreshKey = ref(0)
const subAdminCount = ref(0)
const dialog = ref(null)
const creating = ref(false)
const logTotal = ref(null)

async function loadAccountCounts() {
  try {
    const { data } = await api.get('/platform/users')
    accountCounts.value = data.counts ?? {}
    subAdminCount.value = data.users?.data?.filter((u) => u.role === 'sous_admin').length ?? 0
  } catch {
    // erreur déjà notifiée par l'intercepteur
  }
}

function refresh() {
  refreshKey.value++
  loadAccountCounts()
  loadStats()
  load(pagination.value.current_page)
}

const TABS = [
  { value: '', label: 'Tous', stat: 'restaurants' },
  { value: 'trial', label: 'En essai', stat: 'trial' },
  { value: 'active', label: 'Actifs', stat: 'active' },
  { value: 'suspended', label: 'Bloqués', stat: 'suspended' },
]

const VIEWS = [
  { value: 'overview', label: 'Vue d’ensemble', icon: 'shield' },
  { value: 'accounts', label: 'Comptes utilisateurs', icon: 'users' },
  { value: 'team', label: 'Équipe Sous-Admin', icon: 'shield' },
  { value: 'restaurants', label: 'Restaurants', icon: 'store' },
  { value: 'journal', label: 'Journal plateforme', icon: 'log' },
]
const currentView = ref('overview')

const Icon = (props) =>
  h('svg', {
    class: 'icon', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    innerHTML: ICONS[props.name],
  })
Icon.props = ['name']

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

async function enter(r) {
  busy.value = r.id
  try {
    const { data } = await api.post('/platform/restaurants/' + r.id + '/impersonate')
    startVisit(data, authStore.userRoleLabel)
    window.location.assign('/')
  } catch {
    busy.value = null
  }
}

async function removeRestaurant(r) {
  if (!window.confirm('Supprimer « ' + r.name + ' » ? Tous ses comptes perdront l’accès.')) return
  try {
    await api.delete('/platform/restaurants/' + r.id)
    toast.success('Restaurant supprimé')
    refresh()
  } catch {
    // erreur déjà notifiée par l'intercepteur
  }
}

function suspend(r) {
  dialog.value = { mode: 'block', restaurant: r }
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
  loadAccountCounts()
  loadStats()
  load()
})
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Serif+Display&display=swap');

.platform { display: flex; min-height: 100vh; background: #f3ebdd; color: #1f2a22; font-family: 'DM Sans', sans-serif; }

.side { width: 240px; flex-shrink: 0; position: sticky; top: 0; height: 100vh; display: flex; flex-direction: column; gap: 20px; padding: 20px 10px; background: #1f3d2b; color: white; }
.brand { font-size: 18px; font-weight: 700; padding: 0 10px; }
.brand em { font-style: normal; color: #c9a24d; }
.side-item { padding: 11px 12px; border-radius: 11px; border-left: 3px solid #c9a24d; background: #c9a24d; color: #1f3d2b; font-size: 13px; font-weight: 600; }
.side-user { margin-top: auto; display: flex; flex-direction: column; gap: 8px; padding: 0 8px; font-size: 13px; }
.side-logout { font: inherit; padding: 8px; border-radius: 9px; border: 1px solid rgba(255,255,255,.2); background: none; color: white; cursor: pointer; }

.main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px; padding: 28px 32px 48px; }
.card { background: white; border: 1px solid #e3d8c4; border-radius: 16px; }
.muted { margin: 0; font-size: 12px; color: #5c665f; }

.hero { padding: 20px; }
.role { margin: 0 0 4px; font-size: 12px; font-weight: 700; color: #1f3d2b; }
h1 { margin: 0 0 4px; font: 400 26px 'DM Serif Display', serif; }
.views { margin-top: 16px; padding-top: 12px; border-top: 1px solid #e3d8c4; }

.pills { display: flex; flex-wrap: wrap; gap: 8px; }
.pill { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 8px 14px; border-radius: 12px; border: 1px solid #e3d8c4; background: #faf6ee; color: #5c665f; font: 600 12px 'DM Sans', sans-serif; cursor: pointer; }
.pill.active { background: #1f3d2b; border-color: #1f3d2b; color: white; }
.count { padding: 1px 6px; border-radius: 6px; background: rgba(125,125,125,.18); }

.stat-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.stat { display: flex; flex-direction: column; gap: 8px; padding: 20px; text-align: left; font-family: inherit; color: inherit; }
button.stat { cursor: pointer; }
.label { font-size: 12px; font-weight: 700; color: #5c665f; }
.stat strong { font-size: 30px; font-variant-numeric: tabular-nums; }
.amber { color: #b45309; }
.red { color: #e11d48; }

.toolbar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; padding: 16px; }
.search { flex: 0 1 290px; min-height: 40px; padding: 8px 14px; border-radius: 12px; border: 1px solid #e3d8c4; background: #faf6ee; font: inherit; font-size: 13px; }
.empty { margin: 0; padding: 32px; text-align: center; color: #5c665f; }

.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 16px; }
.r-card { display: flex; flex-direction: column; gap: 14px; padding: 20px; }
.r-card.blocked { border-color: #fda4af; }
.r-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
h2 { margin: 0 0 2px; font-size: 16px; }
dl { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 0; }
dt { font-size: 11px; font-weight: 700; color: #5c665f; }
dd { margin: 0; font-size: 13px; font-weight: 600; }

.badge { flex-shrink: 0; padding: 4px 10px; border-radius: 8px; border: 1px solid; font-size: 11px; font-weight: 700; }
.badge.active { background: #d1fae5; color: #047857; }
.badge.trial { background: #f6ecd2; color: #7a5c12; }
.badge.expired { background: #fef3c7; color: #92400e; }
.badge.suspended { background: #ffe4e6; color: #be123c; }

.actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: auto; padding-top: 14px; border-top: 1px solid #e3d8c4; }
.btn { min-height: 38px; padding: 6px 12px; border-radius: 12px; border: 1px solid #e3d8c4; background: white; color: #1f2a22; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.btn.soft { background: #e8eee3; border-color: #e8eee3; color: #1f3d2b; }
.btn.danger { background: #ffe4ea; border-color: #fda4af; color: #be123c; }
.btn:disabled { opacity: .5; cursor: not-allowed; }
.pager { display: flex; justify-content: center; align-items: center; gap: 12px; font-size: 13px; }

.icon { width: 16px; height: 16px; flex-shrink: 0; }
.big { width: 22px; height: 22px; }
.serif { font-family: 'DM Serif Display', serif; font-weight: 400; }
.content { flex: 1; min-width: 0; }
.main { padding: 32px; gap: 24px; max-width: 1200px; margin: 0 auto; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.topbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 16px 32px; background: white; border-bottom: 1px solid #e3d8c4; }
.topbar strong { font-size: 22px; }
.date::first-letter { text-transform: uppercase; }
.square { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 12px; border: 1px solid #e3d8c4; background: white; cursor: pointer; }
.avatar { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 12px; background: #1f3d2b; color: white; font-size: 12px; font-weight: 700; }
.nav-title { padding: 0 10px; font-size: 10px; font-weight: 700; letter-spacing: .09em; opacity: .55; }
.side-item { display: flex; align-items: center; gap: 10px; }
.hero-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; }
.role { display: flex; align-items: center; gap: 6px; }
.intro { max-width: 640px; }
.btn, .pill { display: inline-flex; align-items: center; justify-content: center; gap: 7px; }
.pill:disabled { opacity: .55; cursor: not-allowed; }
.main-btn { background: #1f3d2b; border-color: #1f3d2b; color: white; }
.label { display: flex; justify-content: space-between; align-items: center; text-transform: uppercase; letter-spacing: .06em; font-size: 11px; }
.violet { color: #1f3d2b; } .green { color: #059669; } .blue { color: #1f3d2b; }
.columns { display: grid; grid-template-columns: 5fr 7fr; gap: 20px; align-items: start; }
.panel { display: flex; flex-direction: column; gap: 12px; padding: 20px; }
.panel-head { display: flex; align-items: center; gap: 10px; padding-bottom: 12px; border-bottom: 1px solid #e3d8c4; }
h3 { margin: 0; font-size: 14px; }
.rule { padding: 14px; border-radius: 12px; border: 1px solid #e3d8c4; background: #faf6ee; font-size: 12px; }
.rule.owner { background: #e8eee3; border-color: #c9d8c4; color: #1f3d2b; }
.rule b { display: flex; align-items: center; gap: 8px; }
.rule p { margin: 6px 0 0; color: #5c665f; line-height: 1.6; }
.wide { width: 100%; }
.activity-head { padding: 20px; border-bottom: 1px solid #e3d8c4; }
.info { margin: 0; padding: 10px 12px; border-radius: 12px; border: 1px solid #e3d8c4; background: #faf6ee; font-size: 11px; }
dt { letter-spacing: .04em; }
.btn.ok { background: #d1fae5; border-color: #a7f3d0; color: #047857; }
.trash { margin-left: auto; }
@media (max-width: 1100px) { .stat-row { grid-template-columns: 1fr 1fr; } .columns { grid-template-columns: 1fr; } }
@media (max-width: 720px) {
  .topbar, .nav-title { display: none; }
  .platform { flex-direction: column; }
  .side { position: static; width: auto; height: auto; padding: 12px; gap: 10px; }
  .side-item { display: none; }
  .side-user { margin: 0; flex-direction: row; justify-content: space-between; align-items: center; }
  .main { padding: 12px; }
  .grid { grid-template-columns: 1fr; }
  .search { flex: 1 1 100%; font-size: 16px; }
  .pill, .btn, .side-logout { min-height: 44px; }
}
.info.motif { background: #ffe4ea; border-color: #fda4af; color: #be123c; }
</style>
