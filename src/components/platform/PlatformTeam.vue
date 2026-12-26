<template>
  <div class="team">
    <section class="card">
      <div class="head">
        <div>
          <h3>Sous-Admins nommés ({{ members.length }})</h3>
          <p class="muted">Ils vous assistent, sans pouvoir supprimer des comptes ni voir le journal.</p>
        </div>
        <div v-if="owner" class="row">
          <button class="btn" data-test="promote" @click="openPromote">Promouvoir un compte</button>
          <button class="btn primary" data-test="create" @click="openCreate">+ Créer un Sous-Admin</button>
        </div>
      </div>
      <p v-if="!members.length" class="empty">Aucun Sous-Admin nommé pour le moment.</p>
      <div v-for="m in members" :key="m.id" class="member">
        <div>
          <b>{{ m.name }}</b>
          <div class="muted">{{ m.email }}</div>
          <div class="muted">{{ m.promoted_at ? 'Nommé le ' + new Date(m.promoted_at).toLocaleDateString('fr-FR') : '' }}</div>
        </div>
        <div v-if="owner" class="row">
          <button class="btn" @click="editing = m">Modifier</button>
          <button class="btn warn" data-test="revoke" @click="revoke(m)">Révoquer</button>
          <button class="btn" @click="remove(m)">Supprimer</button>
        </div>
      </div>
    </section>

    <PlatformAccountForm v-if="editing" :user="editing" @close="editing = null" @saved="done" />

    <div v-if="mode" class="overlay">
      <form class="card modal" @submit.prevent="save">
        <h3>{{ mode === 'promote' ? 'Promouvoir un compte' : 'Créer un Sous-Admin' }}</h3>
        <p v-if="error" class="error">{{ error }}</p>
        <template v-if="mode === 'promote'">
          <input v-model="search" class="field" type="search" placeholder="Rechercher un compte…" @input="loadCandidates" />
          <select v-model="candidate" class="field" required>
            <option v-for="u in candidates" :key="u.id" :value="u.id">{{ u.name }} ({{ u.email }})</option>
          </select>
          <p class="muted">Ce compte quittera son restaurant tant qu’il sera Sous-Admin.</p>
        </template>
        <template v-else>
          <input v-model.trim="form.name" class="field" placeholder="Nom complet" required />
          <input v-model.trim="form.email" class="field" type="email" placeholder="Email" required />
          <PasswordField v-model="form.password" placeholder="Mot de passe (8 caractères min.)" minlength="8" required autocomplete="new-password" />
        </template>
        <div class="row end">
          <button type="button" class="btn" @click="mode = ''">Annuler</button>
          <button type="submit" class="btn primary" :disabled="busy">Confirmer</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import api from '@/services/api'
import { toast } from '@/composables/useNotif'
import { useAuthStore } from '@/stores/auth'
import PlatformAccountForm from '@/components/platform/PlatformAccountForm.vue'
import PasswordField from '@/components/platform/PasswordField.vue'

const emit = defineEmits(['changed'])
const authStore = useAuthStore()
const owner = computed(() => authStore.isSuperAdmin)

const members = ref([])
const editing = ref(null)
const mode = ref('')
const search = ref('')
const candidates = ref([])
const candidate = ref('')
const form = reactive({ name: '', email: '', password: '' })
const busy = ref(false)
const error = ref('')

async function load() {
  try {
    const { data } = await api.get('/platform/users', { params: { status: 'platform' } })
    members.value = data.users.data.filter((u) => u.role === 'sous_admin')
  } catch {
    members.value = []
  }
}

async function loadCandidates() {
  const { data } = await api.get('/platform/users', { params: { status: 'active', search: search.value || undefined } })
  candidates.value = data.users.data.filter((u) => !['super_admin', 'sous_admin'].includes(u.role))
  candidate.value = candidates.value[0]?.id || ''
}

function openPromote() {
  Object.assign(form, { name: '', email: '', password: '' })
  search.value = ''
  error.value = ''
  mode.value = 'promote'
  loadCandidates()
}

function openCreate() {
  Object.assign(form, { name: '', email: '', password: '' })
  error.value = ''
  mode.value = 'create'
}

function done() {
  editing.value = null
  mode.value = ''
  emit('changed')
  load()
}

async function save() {
  busy.value = true
  error.value = ''
  try {
    if (mode.value === 'promote') await api.post(`/platform/team/${candidate.value}`)
    else await api.post('/platform/team', { ...form })
    toast.success('Sous-Admin ajouté')
    done()
  } catch (e) {
    error.value = e.response?.data?.message || 'Action impossible.'
  } finally {
    busy.value = false
  }
}

async function remove(m) {
  if (!window.confirm('Supprimer le compte de « ' + m.name + ' » ? Il n’aura plus accès.')) return
  try {
    await api.delete('/platform/users/' + m.id)
    toast.success('Compte supprimé')
    done()
  } catch {
    // erreur déjà notifiée par l'intercepteur
  }
}

async function revoke(m) {
  if (!window.confirm(`Retirer le rôle Sous-Admin à « ${m.name} » ?`)) return
  try {
    await api.delete(`/platform/team/${m.id}`)
    toast.success('Sous-Admin révoqué')
    done()
  } catch {
    // erreur déjà notifiée par l'intercepteur
  }
}

onMounted(load)
</script>

<style scoped>
.card { background: white; border: 1px solid #dddce3; border-radius: 16px; }
.head, .member { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding: 18px 20px; }
.member { border-top: 1px solid #dddce3; }
h3 { margin: 0; font-size: 14px; }
.muted { margin: 0; font-size: 12px; color: #6f6a78; }
.empty { margin: 0; padding: 32px; border-top: 1px solid #dddce3; text-align: center; color: #6f6a78; font-size: 13px; }
.row { display: flex; flex-wrap: wrap; gap: 8px; }
.end { justify-content: flex-end; }
.btn { min-height: 38px; padding: 7px 14px; border-radius: 12px; border: 1px solid #dddce3; background: white; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.btn.primary { background: #560089; border-color: #560089; color: white; }
.btn.warn { background: #fef3c7; border-color: #fcd34d; color: #92400e; }
.overlay { position: fixed; inset: 0; z-index: 40; display: flex; padding: 16px; background: rgba(0, 0, 0, .6); overflow-y: auto; }
.modal { width: 100%; max-width: 440px; margin: auto; display: flex; flex-direction: column; gap: 14px; padding: 22px; }
.field { width: 100%; min-height: 40px; padding: 8px 12px; border-radius: 12px; border: 1px solid #dddce3; background: #f8f8fa; font: inherit; font-size: 13px; }
.error { margin: 0; padding: 10px; border-radius: 10px; background: #ffe4e6; color: #be123c; font-size: 12px; font-weight: 600; }
@media (max-width: 720px) {
  .field { font-size: 16px; min-height: 44px; }
  .btn { min-height: 44px; }
}
</style>
