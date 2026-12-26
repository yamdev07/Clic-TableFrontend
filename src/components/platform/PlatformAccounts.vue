<template>
  <div class="accounts">
    <div class="card toolbar">
      <div class="pills">
        <button v-for="f in FILTERS" :key="f.value" class="pill" :class="{ active: status === f.value }" @click="setFilter(f.value)">
          {{ f.label }} ({{ counts[f.count] ?? 0 }})
        </button>
      </div>
      <input v-model="search" class="search" type="search" placeholder="Rechercher nom, email, resto…" @input="onSearch" />
    </div>

    <div class="card table-wrap">
      <table>
        <thead>
          <tr><th>COMPTE</th><th>RÔLE</th><th>RESTAURANT</th><th>STATUT</th><th class="right">ACTIONS</th></tr>
        </thead>
        <tbody>
          <tr v-if="loading"><td colspan="5" class="empty">Chargement…</td></tr>
          <tr v-else-if="!users.length"><td colspan="5" class="empty">Aucun compte.</td></tr>
          <tr v-for="u in users" v-else :key="u.id">
            <td>
              <div class="who">
                <span class="avatar" :class="u.role">{{ initials(u.name) }}</span>
                <div>
                  <b>{{ u.name }}</b> <span v-if="u.id === authStore.user?.id" class="me">Vous</span>
                  <div class="mail">{{ u.email }}</div>
                  <div v-if="reason(u)" class="reason">{{ reason(u) }}</div>
                </div>
              </div>
            </td>
            <td><span class="badge" :class="u.role">{{ ROLES[u.role] || u.role }}</span></td>
            <td class="soft-text">{{ u.restaurant?.name || 'Plateforme globale' }}</td>
            <td>
              <span class="badge" :class="reason(u) ? 'blocked' : 'ok'">{{ reason(u) ? 'Bloqué' : 'Actif' }}</span>
              <div class="last">{{ lastLogin(u.last_login_at) }}</div>
            </td>
            <td>
              <div class="actions">
                <span v-if="u.role === 'super_admin'" class="badge super_admin">Protégé</span>
                <template v-else-if="u.role !== 'sous_admin' || authStore.isSuperAdmin">
                  <button v-if="u.blocked_at" class="btn unblock" :disabled="busy === u.id" @click="unblock(u)">Débloquer</button>
                  <button v-else class="btn block" :disabled="busy === u.id" @click="openBlock(u)">Bloquer</button>
                  <button class="btn edit" aria-label="Modifier" title="Modifier" @click="editing = u">✎</button>
                  <button v-if="authStore.isSuperAdmin && u.id !== authStore.user?.id" class="btn block" data-test="delete" aria-label="Supprimer" title="Supprimer" :disabled="busy === u.id" @click="remove(u)">🗑</button>
                </template>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="lastPage > 1" class="pager">
      <button class="btn" :disabled="page <= 1" @click="load(page - 1)">Précédent</button>
      <span>Page {{ page }} / {{ lastPage }}</span>
      <button class="btn" :disabled="page >= lastPage" @click="load(page + 1)">Suivant</button>
    </div>

    <PlatformAccountForm v-if="editing" :can-reset="authStore.isSuperAdmin" :user="editing" @close="editing = null" @saved="onSaved" />

    <div v-if="target" class="overlay">
      <form class="card modal" @submit.prevent="confirmBlock">
        <h3>Bloquer le compte ?</h3>
        <p><b>{{ target.name }}</b> ne pourra plus se connecter tant qu’il reste bloqué. Aucune donnée ne sera perdue.</p>
        <input v-model="motif" class="search field" maxlength="255" placeholder="Motif du blocage (optionnel)" />
        <div class="actions">
          <button type="button" class="btn" @click="target = null">Annuler</button>
          <button type="submit" class="btn confirm" :disabled="busy === target.id">Confirmer le blocage</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import api from '@/services/api'
import PlatformAccountForm from '@/components/platform/PlatformAccountForm.vue'
import { toast } from '@/composables/useNotif'
import { useAuthStore } from '@/stores/auth'

const FILTERS = [
  { value: '', label: 'Tous', count: 'total' },
  { value: 'active', label: 'Actifs', count: 'active' },
  { value: 'blocked', label: 'Bloqués', count: 'blocked' },
  { value: 'platform', label: 'Direction', count: 'platform' },
]
const ROLES = {
  super_admin: 'Super Administrateur',
  sous_admin: 'Sous-Admin',
  admin: 'Administrateur',
  manager: 'Gérant',
  waiter: 'Serveur',
  kitchen: 'Cuisinier',
  cashier: 'Caissier',
}

const authStore = useAuthStore()
const users = ref([])
const counts = ref({})
const status = ref('')
const search = ref('')
const page = ref(1)
const lastPage = ref(1)
const loading = ref(false)
let timer = null
const emit = defineEmits(['changed'])
const busy = ref(null)
const target = ref(null)
const motif = ref('')
const editing = ref(null)

function onSaved() {
  editing.value = null
  emit('changed')
  load(page.value)
}

function openBlock(u) {
  target.value = u
  motif.value = ''
}

async function send(u, action, payload, message) {
  busy.value = u.id
  try {
    await api.patch('/platform/users/' + u.id + '/' + action, payload)
    toast.success(message)
    target.value = null
    emit('changed')
    await load(page.value)
  } catch {
    // erreur déjà notifiée par l'intercepteur
  } finally {
    busy.value = null
  }
}

const confirmBlock = () => send(target.value, 'block', { reason: motif.value.trim() || null }, 'Compte bloqué')
const unblock = (u) => send(u, 'unblock', {}, 'Compte débloqué')

async function remove(u) {
  if (!window.confirm('Supprimer le compte de « ' + u.name + ' » ? Il n’aura plus accès.')) return
  try {
    await api.delete('/platform/users/' + u.id)
    toast.success('Compte supprimé')
    emit('changed')
    await load(page.value)
  } catch {
    // erreur déjà notifiée par l'intercepteur
  }
}

const initials = (name = '') => name.split(' ').filter(Boolean).map((w) => w[0]).join('').toUpperCase().slice(0, 2)

const reason = (u) => {
  if (u.blocked_at) return u.blocked_reason ? 'Motif : ' + u.blocked_reason : 'Bloqué par la plateforme'
  if (!u.is_active) return 'Compte désactivé'
  return u.restaurant?.status === 'suspended' ? 'Restaurant suspendu' : ''
}

const lastLogin = (value) =>
  value ? new Date(value).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Jamais connecté'

async function load(target = 1) {
  loading.value = true
  try {
    const { data } = await api.get('/platform/users', {
      params: { page: target, status: status.value || undefined, search: search.value || undefined },
    })
    users.value = data.users.data
    page.value = data.users.current_page
    lastPage.value = data.users.last_page
    counts.value = data.counts
  } catch {
    users.value = []
  } finally {
    loading.value = false
  }
}

function setFilter(value) {
  status.value = value
  load()
}

function onSearch() {
  clearTimeout(timer)
  timer = setTimeout(() => load(), 300)
}

onMounted(() => load())
</script>

<style scoped>
.accounts { display: flex; flex-direction: column; gap: 16px; }
.card { background: white; border: 1px solid #dddce3; border-radius: 16px; }
.toolbar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; padding: 16px; }
.pills { display: flex; flex-wrap: wrap; gap: 8px; }
.pill { min-height: 40px; padding: 8px 14px; border-radius: 12px; border: 1px solid #dddce3; background: #f8f8fa; color: #6f6a78; font: 600 12px 'DM Sans', sans-serif; cursor: pointer; }
.pill.active { background: #560089; border-color: #560089; color: white; }
.search { flex: 0 1 290px; min-height: 40px; padding: 8px 14px; border-radius: 12px; border: 1px solid #dddce3; background: #f8f8fa; font: inherit; font-size: 13px; }
.table-wrap { overflow-x: auto; }
table { width: 100%; min-width: 760px; border-collapse: collapse; font-size: 13px; }
th { padding: 14px 16px; text-align: left; font-size: 11px; letter-spacing: .06em; color: #6f6a78; background: #fafafc; }
td { padding: 14px 16px; border-top: 1px solid #dddce3; }
.right { text-align: right; }
.empty { text-align: center; color: #6f6a78; padding: 32px; }
.who { display: flex; align-items: center; gap: 12px; }
.avatar { flex-shrink: 0; width: 36px; height: 36px; display: grid; place-items: center; border-radius: 50%; background: #ea6a00; color: white; font-size: 12px; font-weight: 700; }
.avatar.super_admin { background: #4f00e0; }
.avatar.waiter { background: #2546f0; }
.avatar.kitchen { background: #c2410c; }
.avatar.manager { background: #0d9488; }
.me { padding: 1px 6px; border-radius: 5px; background: #f3e5f8; color: #560089; font-size: 10px; font-weight: 700; }
.mail { font-family: ui-monospace, monospace; font-size: 11px; color: #6f6a78; }
.reason { font-size: 11px; color: #e11d48; }
.soft-text { color: #6f6a78; }
.badge { display: inline-block; padding: 4px 10px; border-radius: 8px; border: 1px solid #dddce3; background: #f8f8fa; font-size: 11px; font-weight: 700; white-space: nowrap; }
.badge.super_admin { background: #ede9fe; border-color: #c4b5fd; color: #4f00e0; }
.badge.ok { background: #d1fae5; border-color: #a7f3d0; color: #047857; }
.badge.blocked { background: #ffe4e6; border-color: #fda4af; color: #be123c; }
.last { margin-top: 4px; font-size: 10px; color: #6f6a78; }
.actions { display: flex; justify-content: flex-end; gap: 6px; }
.btn { min-height: 34px; padding: 6px 12px; border-radius: 10px; border: 1px solid #dddce3; background: white; font: 700 11px 'DM Sans', sans-serif; cursor: pointer; }
.btn.block { background: #ffe4ea; border-color: #fda4af; color: #be123c; }
.btn.unblock { background: #d1fae5; border-color: #a7f3d0; color: #047857; }
.btn:disabled { opacity: .55; cursor: not-allowed; }
.pager { display: flex; justify-content: center; align-items: center; gap: 12px; font-size: 13px; }
@media (max-width: 720px) {
  .search { flex: 1 1 100%; font-size: 16px; }
  .pill, .btn { min-height: 44px; }
}
.overlay { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 16px; background: rgba(0, 0, 0, .6); }
.modal { width: 100%; max-width: 440px; display: flex; flex-direction: column; gap: 14px; padding: 24px; }
.modal h3, .modal p { margin: 0; }
.modal p { font-size: 13px; color: #6f6a78; }
.field { flex: none; width: 100%; }
.btn.confirm { background: #e11d48; border-color: #e11d48; color: white; }
</style>
