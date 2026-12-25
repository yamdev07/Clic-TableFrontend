<template>
  <div class="overlay">
    <form class="modal" @submit.prevent="save">
      <div class="head">
        <h3>{{ user ? `Gérer « ${user.name} »` : 'Créer un compte utilisateur' }}</h3>
        <button type="button" class="close" aria-label="Fermer" @click="$emit('close')">✕</button>
      </div>
      <p v-if="error" class="error">{{ error }}</p>

      <label>NOM COMPLET<input v-model.trim="form.name" name="name" required maxlength="255" /></label>
      <label>EMAIL<input v-model.trim="form.email" name="email" type="email" required /></label>

      <div v-if="!user" class="two">
        <label>RÔLE
          <select v-model="form.role" name="role">
            <option v-for="(label, value) in ROLES" :key="value" :value="value">{{ label }}</option>
          </select>
        </label>
        <label>RESTAURANT
          <select v-model="form.restaurant_id" name="restaurant" required>
            <option v-for="r in restaurants" :key="r.id" :value="r.id">{{ r.name }}</option>
          </select>
        </label>
      </div>

      <label v-if="!user || canReset">{{ user ? 'NOUVEAU MOT DE PASSE (OPTIONNEL)' : 'MOT DE PASSE INITIAL' }}
        <PasswordField v-model="form.password" name="password" type="password" minlength="6" autocomplete="new-password"
          :required="!user" :placeholder="user ? 'Laisser vide pour conserver l’actuel' : 'Minimum 6 caractères'" />
      </label>
      <label v-if="user">NOTE INTERNE PLATEFORME
        <textarea v-model="form.platform_note" rows="3" maxlength="1000" placeholder="Observation interne, suivi…"></textarea>
      </label>

      <div class="actions">
        <button type="button" class="btn" @click="$emit('close')">Annuler</button>
        <button type="submit" class="btn primary" :disabled="busy">{{ user ? 'Enregistrer' : 'Créer le compte' }}</button>
      </div>
    </form>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import api from '@/services/api'
import PasswordField from '@/components/platform/PasswordField.vue'
import { toast } from '@/composables/useNotif'

const props = defineProps({ user: { type: Object, default: null }, canReset: { type: Boolean, default: true } })
const emit = defineEmits(['close', 'saved'])

const ROLES = { admin: 'Administrateur', manager: 'Gérant', waiter: 'Serveur', kitchen: 'Cuisinier', cashier: 'Caissier' }

const form = reactive({
  name: props.user?.name || '',
  email: props.user?.email || '',
  role: 'admin',
  restaurant_id: '',
  password: '',
  platform_note: props.user?.platform_note || '',
})
const restaurants = ref([])
const busy = ref(false)
const error = ref('')

onMounted(async () => {
  if (props.user) return
  try {
    restaurants.value = (await api.get('/platform/users')).data.restaurants ?? []
    form.restaurant_id = restaurants.value[0]?.id || ''
  } catch {
    error.value = 'Impossible de charger les restaurants.'
  }
})

async function save() {
  busy.value = true
  error.value = ''
  const { name, email, password, role, restaurant_id, platform_note } = form
  try {
    if (props.user) {
      await api.patch(`/platform/users/${props.user.id}`, { name, email, password: password || null, platform_note: platform_note || null })
    } else {
      await api.post('/platform/users', { name, email, password, role, restaurant_id })
    }
    toast.success(props.user ? 'Compte mis à jour' : 'Compte créé')
    emit('saved')
  } catch (e) {
    error.value = e.response?.data?.message || 'Enregistrement impossible.'
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.overlay { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 16px; background: rgba(0, 0, 0, .6); overflow-y: auto; }
.modal { width: 100%; max-width: 440px; display: flex; flex-direction: column; gap: 14px; padding: 22px; background: white; border-radius: 16px; }
.head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
h3 { margin: 0; font-size: 16px; }
.close { border: none; background: none; cursor: pointer; font-size: 14px; min-width: 36px; min-height: 36px; }
label { display: flex; flex-direction: column; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: .05em; color: #6f6a78; }
input, select, textarea { width: 100%; min-height: 40px; padding: 8px 12px; border-radius: 12px; border: 1px solid #dddce3; background: #f8f8fa; font: inherit; font-size: 13px; letter-spacing: normal; }
textarea { resize: none; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.error { margin: 0; padding: 10px; border-radius: 10px; background: #ffe4e6; color: #be123c; font-size: 12px; font-weight: 600; }
.actions { display: flex; justify-content: flex-end; gap: 8px; padding-top: 12px; border-top: 1px solid #dddce3; }
.btn { min-height: 40px; padding: 8px 16px; border-radius: 12px; border: 1px solid #dddce3; background: white; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.btn.primary { background: #560089; border-color: #560089; color: white; }
.btn:disabled { opacity: .5; }
@media (max-width: 720px) {
  input, select, textarea { font-size: 16px; min-height: 44px; }
  .btn { min-height: 44px; }
}
</style>
