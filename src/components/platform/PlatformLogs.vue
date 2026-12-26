<template>
  <section class="card logs">
    <div class="head">
      <div>
        <h3>{{ recent ? 'Dernières actions plateforme' : `Journal d’audit plateforme (${total})` }}</h3>
        <p class="muted">Blocages, activations et essais des restaurants</p>
      </div>
      <button v-if="recent" class="link" @click="$emit('open')">Tout voir</button>
      <div v-else class="filters">
        <button v-for="f in FILTERS" :key="f.value" class="pill" :class="{ active: type === f.value }" @click="setType(f.value)">
          {{ f.label }}
        </button>
        <input v-model="search" class="search" type="search" placeholder="Filtrer…" @input="onSearch" />
      </div>
    </div>

    <p v-if="loading" class="empty">Chargement…</p>
    <p v-else-if="!logs.length" class="empty">Aucune action enregistrée.</p>
    <template v-else>
      <div v-for="log in recent ? logs.slice(0, 6) : logs" :key="log.id" class="row">
        <div>
          <span class="badge" :class="meta(log).color">{{ meta(log).label }}</span>
          <b>{{ log.target_name }}</b>
          <p>{{ log.details }}</p>
          <p v-if="!recent">Par <b>{{ log.actor_name }}</b> ({{ ROLES[log.actor_role] || log.actor_role }})</p>
        </div>
        <time>{{ formatDate(log.created_at) }}</time>
      </div>
    </template>

    <div v-if="!recent && lastPage > 1" class="pager">
      <button class="pill" :disabled="page <= 1" @click="load(page - 1)">Précédent</button>
      <span>Page {{ page }} / {{ lastPage }}</span>
      <button class="pill" :disabled="page >= lastPage" @click="load(page + 1)">Suivant</button>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import api from '@/services/api'

const props = defineProps({ recent: { type: Boolean, default: false } })
const emit = defineEmits(['open', 'total'])

const FILTERS = [
  { value: '', label: 'Tout' },
  { value: 'user', label: 'Comptes' },
  { value: 'restaurant', label: 'Restaurants' },
  { value: 'impersonation', label: 'Impersonation' },
]
const ACTIONS = {
  'impersonation.started': { label: 'Entrée impersonation', color: 'amber' },
  'impersonation.ended': { label: 'Sortie impersonation', color: '' },
  'impersonation.action': { label: 'Action (impersonation)', color: 'amber' },
  'user.deleted': { label: 'Compte supprimé', color: 'red' },
  'restaurant.deleted': { label: 'Restaurant supprimé', color: 'red' },
  'team.appointed': { label: 'Nomination Sous-Admin', color: 'violet' },
  'team.revoked': { label: 'Révocation Sous-Admin', color: 'amber' },
  'restaurant.created': { label: 'Restaurant créé', color: 'green' },
  'restaurant.note_updated': { label: 'Note mise à jour', color: '' },
  'user.created': { label: 'Compte créé', color: 'violet' },
  'user.updated': { label: 'Compte modifié', color: '' },
  'user.password_reset': { label: 'Mot de passe réinitialisé', color: 'amber' },
  'user.blocked': { label: 'Compte bloqué', color: 'red' },
  'user.unblocked': { label: 'Compte réactivé', color: 'green' },
  'restaurant.suspended': { label: 'Restaurant suspendu', color: 'red' },
  'restaurant.activated': { label: 'Restaurant activé', color: 'green' },
  'restaurant.trial': { label: 'Remis en essai', color: 'violet' },
  'restaurant.trial_extended': { label: 'Essai prolongé', color: 'amber' },
}
const ROLES = { super_admin: 'Super Administrateur' }

const logs = ref([])
const total = ref(0)
const page = ref(1)
const lastPage = ref(1)
const type = ref('')
const search = ref('')
const loading = ref(false)
let timer = null

const meta = (log) => ACTIONS[log.action] || { label: log.action, color: '' }

const formatDate = (value) =>
  new Date(value).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

async function load(target = 1) {
  loading.value = true
  try {
    const { data } = await api.get('/platform/logs', {
      params: { page: target, type: type.value || undefined, search: search.value || undefined },
    })
    logs.value = data.data
    total.value = data.total ?? 0
    page.value = data.current_page
    lastPage.value = data.last_page
    if (!type.value && !search.value) emit('total', total.value)
  } catch {
    logs.value = []
  } finally {
    loading.value = false
  }
}

function setType(value) {
  type.value = value
  load()
}

function onSearch() {
  clearTimeout(timer)
  timer = setTimeout(() => load(), 300)
}

onMounted(() => load(props.recent ? 1 : page.value))
</script>

<style scoped>
.card { background: white; border: 1px solid #dddce3; border-radius: 16px; overflow: hidden; }
.head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding: 20px; }
h3 { margin: 0; font-size: 14px; }
.muted { margin: 0; font-size: 12px; color: #6f6a78; }
.link { border: none; background: none; color: #560089; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.filters { display: flex; flex-wrap: wrap; gap: 8px; }
.pill { min-height: 36px; padding: 6px 12px; border-radius: 12px; border: 1px solid #dddce3; background: #f8f8fa; color: #6f6a78; font: 600 12px 'DM Sans', sans-serif; cursor: pointer; }
.pill.active { background: #560089; border-color: #560089; color: white; }
.pill:disabled { opacity: .5; cursor: not-allowed; }
.search { min-height: 36px; width: 170px; padding: 6px 12px; border-radius: 12px; border: 1px solid #dddce3; background: #f8f8fa; font: inherit; font-size: 12px; }
.row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 20px; border-top: 1px solid #dddce3; font-size: 12px; }
.row p { margin: 6px 0 0; color: #6f6a78; }
.row time { flex-shrink: 0; font-size: 11px; color: #6f6a78; }
.badge { display: inline-block; margin-right: 8px; padding: 3px 8px; border-radius: 7px; background: #eee; font-size: 10px; font-weight: 700; }
.red { background: #ffe4e6; color: #be123c; }
.green { background: #d1fae5; color: #047857; }
.violet { background: #ede9fe; color: #5b21b6; }
.amber { background: #fef3c7; color: #92400e; }
.empty { margin: 0; padding: 28px; border-top: 1px solid #dddce3; text-align: center; color: #6f6a78; font-size: 13px; }
.pager { display: flex; justify-content: center; align-items: center; gap: 12px; padding: 12px; font-size: 12px; border-top: 1px solid #dddce3; }
@media (max-width: 720px) {
  .search { width: 100%; font-size: 16px; }
  .pill { min-height: 44px; }
}
</style>
