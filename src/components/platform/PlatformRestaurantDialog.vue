<template>
  <div class="overlay">
    <form class="modal" @submit.prevent="save">
      <h3>{{ TITLES[mode] }}<template v-if="restaurant"> : {{ restaurant.name }}</template></h3>
      <p v-if="error" class="error">{{ error }}</p>

      <template v-if="mode === 'block'">
        <p class="hint">Tous ses comptes perdront l’accès. Aucune donnée ne sera perdue.</p>
        <label>MOTIF (OPTIONNEL)<input v-model.trim="form.reason" name="reason" maxlength="255" placeholder="Ex : impayé, vérification en cours…" /></label>
      </template>

      <label v-else-if="mode === 'note'">NOTE INTERNE
        <textarea v-model="form.note" rows="4" maxlength="1000" placeholder="Visible uniquement par la plateforme…"></textarea>
      </label>

      <template v-else>
        <label>NOM DU RESTAURANT<input v-model.trim="form.restaurant_name" name="restaurant_name" required maxlength="255" /></label>
        <label>TÉLÉPHONE<input v-model.trim="form.phone" name="phone" maxlength="30" /></label>
        <label>NOM DE L’ADMINISTRATEUR<input v-model.trim="form.name" name="name" required maxlength="255" /></label>
        <label>EMAIL<input v-model.trim="form.email" name="email" type="email" required /></label>
        <label>MOT DE PASSE INITIAL
          <PasswordField v-model="form.password" name="password" type="password" required minlength="8" autocomplete="new-password" placeholder="8 caractères, majuscule, minuscule, chiffre" />
        </label>
      </template>

      <div class="actions">
        <button type="button" class="btn" @click="$emit('close')">Annuler</button>
        <button type="submit" class="btn" :class="mode === 'block' ? 'danger' : 'primary'" :disabled="busy">{{ BUTTONS[mode] }}</button>
      </div>
    </form>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import api from '@/services/api'
import PasswordField from '@/components/platform/PasswordField.vue'
import { toast } from '@/composables/useNotif'

const props = defineProps({ mode: { type: String, required: true }, restaurant: { type: Object, default: null } })
const emit = defineEmits(['close', 'saved'])

const TITLES = { block: 'Bloquer le restaurant', note: 'Note interne', create: 'Nouveau restaurant' }
const BUTTONS = { block: 'Confirmer le blocage', note: 'Enregistrer la note', create: 'Créer le restaurant' }
const DONE = { block: 'Restaurant bloqué', note: 'Note enregistrée', create: 'Restaurant créé' }

const form = reactive({ reason: '', note: props.restaurant?.platform_note || '', restaurant_name: '', phone: '', name: '', email: '', password: '' })
const busy = ref(false)
const error = ref('')

async function save() {
  busy.value = true
  error.value = ''
  const { reason, note, restaurant_name, phone, name, email, password } = form
  try {
    if (props.mode === 'create') {
      await api.post('/platform/restaurants', { restaurant_name, phone: phone || null, name, email, password })
    } else {
      await api.patch(`/platform/restaurants/${props.restaurant.id}`,
        props.mode === 'block' ? { status: 'suspended', reason: reason || null } : { platform_note: note || null })
    }
    toast.success(DONE[props.mode])
    emit('saved')
  } catch (e) {
    error.value = e.response?.data?.message || 'Enregistrement impossible.'
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.overlay { position: fixed; inset: 0; z-index: 50; display: flex; padding: 16px; background: rgba(0, 0, 0, .6); overflow-y: auto; }
.modal { width: 100%; max-width: 440px; margin: auto; display: flex; flex-direction: column; gap: 14px; padding: 22px; background: white; border-radius: 16px; }
h3, .hint { margin: 0; }
h3 { font-size: 16px; }
.hint { font-size: 13px; color: #6f6a78; }
label { display: flex; flex-direction: column; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: .05em; color: #6f6a78; }
input, textarea { width: 100%; min-height: 40px; padding: 8px 12px; border-radius: 12px; border: 1px solid #dddce3; background: #f8f8fa; font: inherit; font-size: 13px; letter-spacing: normal; }
textarea { resize: none; }
.error { margin: 0; padding: 10px; border-radius: 10px; background: #ffe4e6; color: #be123c; font-size: 12px; font-weight: 600; }
.actions { display: flex; justify-content: flex-end; gap: 8px; }
.btn { min-height: 40px; padding: 8px 16px; border-radius: 12px; border: 1px solid #dddce3; background: white; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.btn.primary { background: #560089; border-color: #560089; color: white; }
.btn.danger { background: #e11d48; border-color: #e11d48; color: white; }
.btn:disabled { opacity: .5; }
@media (max-width: 720px) {
  input, textarea { font-size: 16px; min-height: 44px; }
  .btn { min-height: 44px; }
}
</style>
