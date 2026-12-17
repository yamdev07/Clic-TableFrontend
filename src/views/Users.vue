<template>
  <div class="users-layout">
    <div class="topbar">
      <div>
        <h1 class="page-title">Utilisateurs</h1>
        <p class="page-sub">Gestion du personnel</p>
      </div>
      <button class="btn-primary" @click="openCreateModal">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
          <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
        </svg>
        Nouvel utilisateur
      </button>
    </div>

    <!-- Role summary badges -->
    <div class="role-summary">
      <div v-for="role in roleSummary" :key="role.key" class="role-badge" :class="role.key">
        <span class="role-count">{{ role.count }}</span>
        <span class="role-name">{{ role.label }}</span>
      </div>
    </div>

    <!-- Users table -->
    <div class="users-card">
      <div class="users-table-wrapper">
        <table class="users-table">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Email</th>
              <th>Rôle</th>
              <th>Statut</th>
              <th>Dernière connexion</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="6" class="loading-cell">Chargement...</td>
            </tr>
            <tr v-else-if="users.length === 0">
              <td colspan="6" class="empty-cell">Aucun utilisateur trouvé</td>
            </tr>
            <tr v-for="user in users" :key="user.id" :class="{ inactive: !user.is_active }">
              <td>
                <div class="user-cell">
                  <div class="user-avatar-sm" :class="'role-' + user.role">
                    {{ initials(user.name) }}
                  </div>
                  <div>
                    <span class="user-name-cell">{{ user.name }}</span>
                    <span v-if="user.id === authStore.user?.id" class="you-badge">Vous</span>
                  </div>
                </div>
              </td>
              <td class="email-cell">{{ user.email }}</td>
              <td>
                <span class="role-pill" :class="user.role">{{ ROLE_LABELS[user.role] }}</span>
              </td>
              <td>
                <span class="status-dot" :class="user.is_active ? 'active' : 'inactive'">
                  {{ user.is_active ? 'Actif' : 'Désactivé' }}
                </span>
              </td>
              <td class="date-cell">
                {{ user.last_login_at ? formatDate(user.last_login_at) : 'Jamais' }}
              </td>
              <td>
                <div class="actions-cell">
                  <button class="action-icon edit" @click="openEditModal(user)" title="Modifier">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                    </svg>
                  </button>
                  <button
                    v-if="user.id !== authStore.user?.id"
                    class="action-icon"
                    :class="user.is_active ? 'deactivate' : 'activate'"
                    @click="toggleUser(user)"
                    :title="user.is_active ? 'Désactiver' : 'Réactiver'"
                  >
                    <svg v-if="user.is_active" width="13" height="13" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.8"/>
                      <path d="M15 9l-6 6M9 9l6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                    </svg>
                    <svg v-else width="13" height="13" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.8"/>
                      <path d="M9 12l2 2 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                    </svg>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Create / Edit Modal -->
    <Transition name="modal">
      <div v-if="showModal" class="modal-overlay" @click="closeModal">
        <div class="modal-card" @click.stop>
          <div class="modal-header">
            <div>
              <p class="modal-eyebrow">{{ editingUser ? 'Modifier' : 'Nouveau' }}</p>
              <h2 class="modal-title">{{ editingUser ? editingUser.name : 'Créer un utilisateur' }}</h2>
            </div>
            <button class="modal-close" @click="closeModal">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </button>
          </div>

          <div class="modal-body">
            <div class="form-group">
              <label>Nom complet</label>
              <input v-model="form.name" type="text" placeholder="Jean Dupont" />
            </div>
            <div class="form-group">
              <label>Email</label>
              <input v-model="form.email" type="email" placeholder="jean@restaurant.com" :disabled="!!editingUser" />
            </div>
            <div class="form-group">
              <label>Rôle</label>
              <div class="role-selector">
                <button
                  v-for="role in assignableRoles"
                  :key="role.value"
                  type="button"
                  class="role-option"
                  :class="{
                    active: form.role === role.value,
                    disabled: isRoleDisabled(role.value),
                    ['role-' + role.value]: true,
                  }"
                  :disabled="isRoleDisabled(role.value)"
                  @click="!isRoleDisabled(role.value) && (form.role = role.value)"
                >
                  <span class="role-opt-icon">{{ role.icon }}</span>
                  <span class="role-opt-label">{{ role.label }}</span>
                  <span class="role-opt-desc">
                    {{ isRoleDisabled(role.value) ? 'Déjà attribué' : role.desc }}
                  </span>
                </button>
              </div>
            </div>
            <div class="form-group">
              <label>{{ editingUser ? 'Nouveau mot de passe (laisser vide pour ne pas changer)' : 'Mot de passe' }}</label>
              <div class="input-wrap">
                <input
                  v-model="form.password"
                  :type="showPassword ? 'text' : 'password'"
                  :placeholder="editingUser ? 'Laisser vide pour garder l\'actuel' : 'Minimum 6 caractères'"
                />
                <button
                  type="button"
                  class="toggle-pw"
                  @click="showPassword = !showPassword"
                  tabindex="-1"
                  :aria-label="showPassword ? 'Masquer' : 'Afficher'"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z" stroke="currentColor" stroke-width="1.5"/>
                    <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.5"/>
                    <line v-if="showPassword" x1="1" y1="1" x2="23" y2="23" stroke="currentColor" stroke-width="1.5"/>
                  </svg>
                </button>
              </div>
            </div>
            <div v-if="formError" class="form-error">{{ formError }}</div>
          </div>

          <div class="modal-footer">
            <button class="action-btn ghost" @click="closeModal">Annuler</button>
            <button class="action-btn primary" :disabled="saving" @click="saveUser">
              {{ saving ? 'Enregistrement...' : editingUser ? 'Mettre à jour' : 'Créer' }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '@/stores/auth'
import api from '@/services/api'
import { hasOtherManager, roleError } from '@/utils/userRoles'

const authStore = useAuthStore()

const ROLE_LABELS = {
  admin:   'Administrateur',
  manager: 'Gérant',
  waiter:  'Serveur',
  kitchen: 'Cuisinier',
  cashier: 'Caissier',
}

const allRoles = [
  { value: 'admin',   label: 'Administrateur', icon: '👑', desc: 'Accès complet' },
  { value: 'manager', label: 'Gérant',          icon: '📊', desc: 'Gestion & paiements' },
  { value: 'waiter',  label: 'Serveur',          icon: '🍽️', desc: 'Tables & commandes' },
  { value: 'kitchen', label: 'Cuisinier',        icon: '👨‍🍳', desc: 'Cuisine uniquement' },
  { value: 'cashier', label: 'Caissier',         icon: '💰', desc: 'Encaissements' },
]

// Exclut 'admin' de la sélection du personnel
const assignableRoles = allRoles.filter(r => r.value !== 'admin')

const users = ref([])
const loading = ref(false)
const showModal = ref(false)
const showPassword = ref(false)
const editingUser = ref(null)
const saving = ref(false)
const formError = ref('')

const form = ref({ name: '', email: '', role: 'waiter', password: '' })

const hasExistingManager = computed(() => hasOtherManager(users.value, editingUser.value))

const isRoleDisabled = (roleValue) => {
  if (roleValue === 'manager') return hasExistingManager.value
  return false
}

const roleSummary = computed(() =>
  allRoles.map(r => ({
    key: r.value,
    label: r.label,
    count: users.value.filter(u => u.role === r.value && u.is_active).length,
  }))
)

const initials = (name) =>
  (name || 'U').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)

const formatDate = (date) => {
  if (!date) return '—'
  return new Date(date).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

const loadUsers = async () => {
  loading.value = true
  try {
    const res = await api.get('/users')
    users.value = res.data
  } catch (err) {
    console.error('Erreur chargement utilisateurs', err)
  } finally {
    loading.value = false
  }
}

const openCreateModal = () => {
  editingUser.value = null
  showPassword.value = false
  form.value = { name: '', email: '', role: 'waiter', password: '' }
  formError.value = ''
  showModal.value = true
}

const openEditModal = (user) => {
  editingUser.value = user
  showPassword.value = false
  form.value = { name: user.name, email: user.email, role: user.role, password: '' }
  formError.value = ''
  showModal.value = true
}

const closeModal = () => {
  showModal.value = false
}

const saveUser = async () => {
  formError.value = ''
  if (!form.value.name.trim()) { formError.value = 'Le nom est requis'; return }
  if (!editingUser.value && !form.value.email.trim()) { formError.value = 'L\'email est requis'; return }
  if (!editingUser.value && !form.value.password) { formError.value = 'Le mot de passe est requis'; return }
   const roleProblem = roleError(form.value.role, { editing: editingUser.value, users: users.value })
  if (roleProblem) {
    formError.value = roleProblem
    return
  }

  saving.value = true
  try {
    if (editingUser.value) {
      const data = { name: form.value.name, role: form.value.role }
      if (form.value.password) data.password = form.value.password
      await api.put(`/users/${editingUser.value.id}`, data)
    } else {
      await api.post('/users', form.value)
    }
    closeModal()
    await loadUsers()
  } catch (err) {
    formError.value = err.response?.data?.message || 'Erreur lors de l\'enregistrement'
  } finally {
    saving.value = false
  }
}

const toggleUser = async (user) => {
  try {
    if (user.is_active) {
      await api.delete(`/users/${user.id}`)
    } else {
      await api.put(`/users/${user.id}`, { is_active: true })
    }
    await loadUsers()
  } catch (err) {
    console.error('Erreur activation/désactivation', err)
  }
}

onMounted(loadUsers)
</script>

<style scoped>
.users-layout {
  min-height: 100vh;
  background: var(--bg);
  font-family: var(--font-sans);
  color: var(--text);
  padding: 32px 36px;
  max-width: 1200px;
  margin: 0 auto;
}

.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 28px;
}

.page-title {
  font-size: 22px;
  font-weight: 600;
  color: var(--text);
  margin: 0 0 3px;
  letter-spacing: -0.03em;
}
.page-sub { font-size: 13px; color: var(--text-muted); margin: 0; }

.btn-primary {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 10px 18px;
  background: var(--brand-button);
  color: var(--sidebar-text-active);
  border: none;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.15s, background 0.15s;
  box-shadow: 0 4px 12px color-mix(in srgb, var(--brand-button) 35%, transparent);
}
.btn-primary:hover { background: var(--brand-hover); opacity: 0.94; }

/* ── Role Summary ── */
.role-summary {
  display: flex;
  gap: 12px;
  margin-bottom: 24px;
  flex-wrap: wrap;
}
.role-badge {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  background: var(--surface);
  border-radius: 10px;
  border: 1px solid var(--border);
  min-width: 130px;
}
.role-count { font-size: 22px; font-weight: 700; color: var(--text); line-height: 1; }
.role-name { font-size: 12px; color: var(--text-muted); }

/* ── Users Table ── */
.users-card {
  background: var(--surface);
  border-radius: 12px;
  border: 1px solid var(--border);
  overflow: hidden;
}
.users-table-wrapper { overflow-x: auto; }
.users-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}
.users-table th {
  text-align: left;
  padding: 12px 16px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted);
  background: var(--surface-2);
  border-bottom: 1px solid var(--border);
}
.users-table td {
  padding: 13px 16px;
  border-bottom: 1px solid var(--border);
  vertical-align: middle;
}
.users-table tr:last-child td { border-bottom: none; }
.users-table tr.inactive td { opacity: 0.5; }

.loading-cell, .empty-cell {
  text-align: center;
  padding: 48px;
  color: var(--text-muted);
}

.user-cell { display: flex; align-items: center; gap: 10px; }
.user-avatar-sm {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--brand-button);
  color: var(--sidebar-text-active);
  font-size: 10px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.user-avatar-sm.role-kitchen { background: var(--gold); color: var(--sidebar-text-active); }
.user-avatar-sm.role-waiter  { background: var(--success); color: var(--sidebar-text-active); }
.user-avatar-sm.role-manager { background: var(--brand-hover); color: var(--sidebar-text-active); }
.user-avatar-sm.role-cashier { background: var(--danger); color: var(--sidebar-text-active); }

.user-name-cell { font-weight: 500; color: var(--text); }
.you-badge {
  display: inline-block;
  margin-left: 6px;
  font-size: 10px;
  background: var(--brand-soft);
  color: var(--brand-text);
  padding: 1px 7px;
  border-radius: 12px;
  font-weight: 500;
}
.email-cell { color: var(--text-muted); }
.date-cell { color: var(--text-muted); font-size: 12.5px; }

.role-pill {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 20px;
  font-size: 11.5px;
  font-weight: 500;
}
.role-pill.admin   { background: var(--brand-soft); color: var(--brand-text); }
.role-pill.manager { background: color-mix(in srgb, var(--brand-button) 14%, transparent); color: var(--brand-text); }
.role-pill.waiter  { background: color-mix(in srgb, var(--success) 14%, transparent); color: var(--success); }
.role-pill.kitchen { background: color-mix(in srgb, var(--gold) 15%, transparent); color: var(--gold-text); }
.role-pill.cashier { background: color-mix(in srgb, var(--danger) 14%, transparent); color: var(--danger); }

.status-dot {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
}
.status-dot::before {
  content: '';
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}
.status-dot.active::before  { background: var(--success); }
.status-dot.inactive::before { background: var(--danger); }
.status-dot.active { color: var(--success); }
.status-dot.inactive { color: var(--danger); }

.actions-cell { display: flex; gap: 6px; }
.action-icon {
  width: 30px;
  height: 30px;
  border: 1px solid var(--border);
  background: var(--surface);
  border-radius: 7px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
  color: var(--text-muted);
}
.action-icon.edit:hover {
  border-color: color-mix(in srgb, var(--brand-text) 40%, var(--border));
  color: var(--brand-text);
  background: var(--brand-soft);
}
.action-icon.deactivate:hover {
  border-color: color-mix(in srgb, var(--danger) 40%, var(--border));
  color: var(--danger);
  background: color-mix(in srgb, var(--danger) 12%, transparent);
}
.action-icon.activate:hover {
  border-color: color-mix(in srgb, var(--success) 40%, var(--border));
  color: var(--success);
  background: color-mix(in srgb, var(--success) 12%, transparent);
}

/* ── Modal ── */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: color-mix(in srgb, var(--sidebar-bg) 72%, transparent);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}
.modal-card {
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 16px;
  width: 90%;
  max-width: 520px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 24px 48px color-mix(in srgb, var(--sidebar-bg) 35%, transparent);
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 24px 24px 16px;
  border-bottom: 1px solid var(--border);
}
.modal-eyebrow {
  font-size: 11px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted);
  margin: 0 0 4px;
}
.modal-title { font-size: 18px; font-weight: 600; color: var(--text); margin: 0; }
.modal-close {
  background: none; border: none; cursor: pointer;
  color: var(--text-muted); padding: 4px; border-radius: 6px;
  display: flex; align-items: center;
}
.modal-close:hover { background: var(--surface-2); color: var(--text); }
.modal-body { padding: 20px 24px; }

.form-group { margin-bottom: 18px; }
.form-group label {
  display: block;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-bottom: 8px;
}
.form-group input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  outline: none;
  background: var(--surface-2);
  color: var(--text);
  transition: border-color 0.15s;
  box-sizing: border-box;
}
.form-group input:focus { border-color: var(--brand-text); }
.form-group input:disabled { background: var(--surface-2); color: var(--text-muted); opacity: 0.7; }

.input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.input-wrap input {
  padding-right: 40px;
}
.toggle-pw {
  position: absolute;
  right: 12px;
  background: none;
  border: none;
  cursor: pointer;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  padding: 0;
  transition: color 0.15s;
}
.toggle-pw:hover {
  color: var(--text);
}

.role-selector {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.role-option {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  background: var(--surface-2);
  color: var(--text);
  border: 1.5px solid var(--border);
  border-radius: 10px;
  cursor: pointer;
  text-align: left;
  transition: all 0.15s;
}
.role-option:hover:not(:disabled) { border-color: color-mix(in srgb, var(--brand-text) 45%, var(--border)); background: var(--brand-soft); }
.role-option.active { border-color: var(--brand-text); background: var(--brand-soft); }
.role-option.active.role-kitchen { border-color: var(--gold); background: color-mix(in srgb, var(--gold) 12%, transparent); }
.role-option.active.role-waiter  { border-color: var(--success); background: color-mix(in srgb, var(--success) 12%, transparent); }
.role-option.active.role-manager { border-color: var(--brand-button); background: color-mix(in srgb, var(--brand-button) 12%, transparent); }
.role-option.active.role-cashier { border-color: var(--danger); background: color-mix(in srgb, var(--danger) 12%, transparent); }
.role-option.disabled,
.role-option:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.role-opt-icon { font-size: 18px; line-height: 1; }
.role-opt-label { font-size: 12.5px; font-weight: 600; color: var(--text); }
.role-opt-desc { font-size: 11px; color: var(--text-muted); }

.form-error {
  margin-top: 12px;
  padding: 10px 14px;
  background: color-mix(in srgb, var(--danger) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--danger) 35%, transparent);
  border-radius: 8px;
  color: var(--danger);
  font-size: 13px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 16px 24px 24px;
  border-top: 1px solid var(--border);
}
.action-btn {
  padding: 10px 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
}
.action-btn.ghost {
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-muted);
}
.action-btn.ghost:hover { background: var(--surface-2); color: var(--text); }
.action-btn.primary {
  background: var(--brand-button);
  color: var(--sidebar-text-active);
  border: none;
  box-shadow: 0 4px 12px color-mix(in srgb, var(--brand-button) 30%, transparent);
}
.action-btn.primary:hover:not(:disabled) { background: var(--brand-hover); opacity: 0.94; }
.action-btn.primary:disabled { opacity: 0.4; cursor: not-allowed; }

/* ── Transitions ── */
.modal-enter-active, .modal-leave-active { transition: all 0.2s ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; transform: scale(0.97); }

@media (max-width: 768px) {
  .users-layout { padding: 20px 16px; }
  .role-selector { grid-template-columns: 1fr; }
}
/* ── Téléphone ── */
@media (max-width: 720px) {
  .users-layout { padding: 12px 12px 32px; }
  .topbar { flex-direction: column; align-items: stretch; gap: 14px; margin-bottom: 18px; }
  .btn-primary { width: 100%; justify-content: center; min-height: 44px; }
  .role-summary { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .role-badge { min-width: 0; padding: 10px 12px; }
  .users-table { min-width: 720px; }
  .action-icon { width: 44px; height: 44px; }

  .modal-overlay { align-items: stretch; }
  .modal-card { width: 100%; max-width: none; max-height: 100vh; max-height: 100dvh; height: 100vh; height: 100dvh; border-radius: 0; border-width: 0; }
  .modal-header { padding: 14px; }
  .modal-close { min-width: 44px; min-height: 44px; justify-content: center; }
  .modal-body { padding: 14px; }
  .form-group input { min-height: 44px; font-size: 16px; }
  .toggle-pw { min-width: 44px; min-height: 44px; justify-content: center; right: 0; }
  .role-option { min-height: 56px; }
  .modal-footer { position: sticky; bottom: 0; flex-direction: column-reverse; gap: 8px; padding: 12px 14px; background: var(--surface); }
  .action-btn { min-height: 48px; width: 100%; }
}
</style>
