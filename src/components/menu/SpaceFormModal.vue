<template>
  <div class="sfm-overlay">
    <form class="sfm" role="dialog" aria-modal="true" aria-labelledby="sfm-title" @submit.prevent="submit">
      <h2 id="sfm-title">Créer un espace</h2>
      <p>Chaque espace a son propre menu et ses catégories.</p>

      <label>
        <span>Type d’espace</span>
        <select v-model="type" name="type" @change="onType">
          <option value="restaurant">Restaurant</option>
          <option value="bar">Bar</option>
          <option value="other">Autre (nom libre)</option>
        </select>
      </label>

      <label>
        <span>Nom de l’espace</span>
        <input v-model="name" name="name" type="text" maxlength="100" placeholder="Ex : Terrasse" />
      </label>

      <div class="sfm-actions">
        <button type="button" class="sfm-btn" @click="emit('cancel')">Annuler</button>
        <button type="submit" class="sfm-btn sfm-btn--save" :disabled="busy || !name.trim()">
          Créer l’espace
        </button>
      </div>
    </form>
  </div>
</template>

<script setup>
import { ref } from 'vue'

defineProps({ busy: { type: Boolean, default: false } })

const emit = defineEmits(['confirm', 'cancel'])

const DEFAULT_NAMES = { restaurant: 'Restaurant', bar: 'Bar', other: '' }

const type = ref('restaurant')
const name = ref('Restaurant')

// Le nom proposé suit le type, sauf si la personne a écrit le sien
function onType() {
  if (Object.values(DEFAULT_NAMES).includes(name.value)) name.value = DEFAULT_NAMES[type.value]
}

function submit() {
  if (name.value.trim()) emit('confirm', { name: name.value.trim(), type: type.value })
}
</script>

<style scoped>
.sfm-overlay {
  position: fixed; inset: 0; z-index: 60; display: flex; align-items: center;
  justify-content: center; padding: 16px; background: rgba(0, 0, 0, 0.5);
}
.sfm {
  width: 100%; max-width: 460px; display: flex; flex-direction: column; gap: 14px;
  padding: 24px; background: var(--surface); color: var(--text); border-radius: 20px;
}
.sfm h2, .sfm p { margin: 0; }
.sfm p { font-size: 13px; }
.sfm label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; }
.sfm select, .sfm input {
  padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px;
  background: var(--surface-2); color: var(--text); font: inherit;
}
.sfm-actions { display: flex; justify-content: flex-end; gap: 10px; }
.sfm-btn {
  min-height: 40px; padding: 8px 16px; cursor: pointer; border: 1px solid var(--border);
  border-radius: 10px; background: var(--surface-2); color: var(--text); font: inherit;
}
.sfm-btn--save { background: #1f3d2b; border-color: #1f3d2b; color: #f3ebdd; }
.sfm-btn:disabled { opacity: 0.55; cursor: default; }
</style>
