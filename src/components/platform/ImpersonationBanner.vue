<template>
  <div v-if="visit" class="banner">
    <div>
      <b>Mode {{ visit.role }} : vous consultez le restaurant « {{ visit.name }} »</b>
      <p>Accès sans mot de passe client · Les modifications sont journalisées</p>
    </div>
    <button type="button" :disabled="busy" @click="quit">Quitter</button>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import api from '@/services/api'
import { current, stop } from '@/utils/impersonation'

const visit = current()
const busy = ref(false)

async function quit() {
  busy.value = true
  try {
    await api.post('/logout')
  } catch {
    // session déjà terminée : on revient quand même
  }
  stop()
  window.location.assign('/platform')
}
</script>

<style scoped>
.banner { position: sticky; top: 0; z-index: 90; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 20px; background: #f59e0b; color: #1c1326; font-size: 13px; }
p { margin: 2px 0 0; font-size: 11px; }
button { flex-shrink: 0; min-height: 36px; padding: 6px 14px; border: none; border-radius: 9px; background: #0f0b1a; color: white; font-weight: 700; cursor: pointer; }
@media (max-width: 900px) {
  .banner { position: static; padding: 10px 12px; }
  button { min-height: 44px; }
}
</style>
