<template>
  <div class="im-overlay" data-test="ingredient-modal" @mousedown.self="emit('cancel')">
    <div class="im-card" role="dialog" aria-modal="true" :aria-label="title">
      <header class="im-head">
        <div>
          <p class="im-eyebrow">{{ isEdit ? 'Modifier un ingrédient' : 'Espace Stock' }}</p>
          <h2>{{ title }}</h2>
        </div>
        <button type="button" class="im-close" aria-label="Fermer" @click="emit('cancel')">×</button>
      </header>

      <form class="im-form" @submit.prevent="submit">
        <p v-if="error" class="im-error" role="alert" data-test="ing-error">{{ error }}</p>

        <div class="im-field">
          <label for="ing-name">Nom de l’ingrédient *</label>
          <input id="ing-name" v-model="form.name" type="text" maxlength="100" placeholder="Ex : Riz parfumé" data-test="ing-name" />
        </div>

        <div class="im-grid">
          <div class="im-field">
            <label for="ing-category">Catégorie</label>
            <select id="ing-category" v-model="form.category" data-test="ing-category">
              <option value="">Aucune catégorie</option>
              <option v-for="option in categoryOptions" :key="option" :value="option">{{ option }}</option>
            </select>
          </div>
          <div class="im-field">
            <label for="ing-unit">Unité de mesure *</label>
            <select id="ing-unit" v-model="form.unit" :disabled="isEdit" data-test="ing-unit">
              <option v-for="unit in units" :key="unit" :value="unit">{{ unit }}</option>
            </select>
          </div>
        </div>
        <p v-if="isEdit" class="im-hint">
          L’unité ne peut pas être modifiée : archivez l’ingrédient puis recréez-le pour changer d’unité.
        </p>

        <div class="im-grid">
          <div v-if="!isEdit" class="im-field">
            <label for="ing-quantity">Stock initial ({{ form.unit }})</label>
            <input id="ing-quantity" v-model="form.quantity" type="number" min="0" step="any" inputmode="decimal" placeholder="0" data-test="ing-quantity" />
          </div>
          <div class="im-field" :class="{ 'im-field--wide': isEdit }">
            <label for="ing-threshold">Seuil d’alerte ({{ form.unit }}) *</label>
            <input id="ing-threshold" v-model="form.min_threshold" type="number" min="0" step="any" inputmode="decimal" placeholder="Ex : 4" data-test="ing-threshold" />
          </div>
        </div>

        <div class="im-field">
          <label for="ing-supplier">Fournisseur habituel</label>
          <input id="ing-supplier" v-model="form.preferred_supplier" type="text" maxlength="100" placeholder="Facultatif" data-test="ing-supplier" />
        </div>

        <footer class="im-actions">
          <button type="button" class="im-btn" data-test="ing-cancel" @click="emit('cancel')">Annuler</button>
          <button type="submit" class="im-btn im-btn--primary" :disabled="busy" data-test="ing-submit">
            {{ isEdit ? 'Enregistrer les modifications' : 'Créer l’ingrédient' }}
          </button>
        </footer>
      </form>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'

const props = defineProps({
  ingredient: { type: Object, default: null },
  categories: { type: Array, default: () => [] },
  units: { type: Array, default: () => [] },
  busy: { type: Boolean, default: false },
})
const emit = defineEmits(['confirm', 'cancel'])

const isEdit = computed(() => props.ingredient !== null)
const title = computed(() => (isEdit.value ? `Modifier « ${props.ingredient.name} »` : 'Nouvel ingrédient'))

const form = reactive({
  name: props.ingredient?.name ?? '',
  category: props.ingredient?.category ?? '',
  unit: props.ingredient?.unit ?? props.units[0] ?? 'kg',
  quantity: '',
  min_threshold: props.ingredient ? String(props.ingredient.min_threshold) : '',
  preferred_supplier: props.ingredient?.preferred_supplier ?? '',
})
const error = ref('')

// Une catégorie saisie auparavant reste choisissable même si elle n'est pas dans la liste standard
const categoryOptions = computed(() => {
  const current = props.ingredient?.category
  return current && !props.categories.includes(current) ? [current, ...props.categories] : props.categories
})

const toNumber = (value) => {
  const text = String(value ?? '').trim().replace(',', '.')
  if (text === '') return null
  const number = Number(text)
  return Number.isFinite(number) ? number : null
}

function submit() {
  if (props.busy) return
  error.value = ''

  const name = form.name.trim()
  if (!name) {
    error.value = "Le nom de l'ingrédient est obligatoire."
    return
  }

  const threshold = toNumber(form.min_threshold)
  if (threshold === null || threshold < 0) {
    error.value = "Le seuil d'alerte est obligatoire et ne peut pas être négatif."
    return
  }

  const category = form.category || null
  const supplier = form.preferred_supplier.trim() || null

  if (isEdit.value) {
    emit('confirm', { name, category, min_threshold: threshold, preferred_supplier: supplier })
    return
  }

  const quantity = String(form.quantity ?? '').trim() === '' ? 0 : toNumber(form.quantity)
  if (quantity === null || quantity < 0) {
    error.value = 'Le stock initial ne peut pas être négatif.'
    return
  }

  emit('confirm', {
    name,
    category,
    unit: form.unit,
    quantity,
    min_threshold: threshold,
    preferred_supplier: supplier,
  })
}

const onKeydown = (event) => {
  if (event.key === 'Escape') emit('cancel')
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.im-overlay { position: fixed; inset: 0; z-index: 1100; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0, 0, 0, 0.55); }
.im-card { width: 100%; max-width: 520px; max-height: calc(100vh - 32px); overflow-y: auto; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 16px; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35); font-family: var(--font-sans); }
.im-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 18px 20px 14px; border-bottom: 1px solid var(--border); }
.im-head h2 { margin: 2px 0 0; font-family: var(--font-serif); font-size: 20px; font-weight: 400; }
.im-eyebrow { margin: 0; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-muted); }
.im-close { width: 36px; height: 36px; border: 0; border-radius: 10px; background: transparent; color: var(--text-muted); font-size: 22px; line-height: 1; cursor: pointer; }
.im-close:hover { background: var(--surface-2); color: var(--text); }
.im-form { display: flex; flex-direction: column; gap: 14px; padding: 18px 20px 20px; }
.im-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.im-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.im-field--wide { grid-column: 1 / -1; }
.im-field label { font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-muted); }
.im-field input, .im-field select { min-height: 40px; padding: 8px 11px; box-sizing: border-box; border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); color: var(--text); font: inherit; font-size: 13px; outline: none; }
.im-field input:focus, .im-field select:focus { border-color: var(--brand-text); }
.im-field select:disabled { opacity: 0.6; cursor: not-allowed; }
.im-hint { margin: -6px 0 0; font-size: 11.5px; color: var(--text-muted); }
.im-error { margin: 0; padding: 10px 12px; border-radius: 12px; font-size: 12.5px; font-weight: 600; color: var(--danger); background: color-mix(in srgb, var(--danger) 10%, transparent); border: 1px solid color-mix(in srgb, var(--danger) 30%, transparent); }
.im-actions { display: flex; justify-content: flex-end; gap: 10px; padding-top: 6px; }
.im-btn { min-height: 40px; padding: 0 16px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface-2); color: var(--text); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.im-btn:hover:not(:disabled) { background: var(--bg); }
.im-btn--primary { border-color: var(--brand-button); background: var(--brand-button); color: var(--sidebar-text-active); }
.im-btn--primary:hover:not(:disabled) { background: var(--brand-hover); }
.im-btn:disabled { opacity: 0.6; cursor: not-allowed; }
/* ── Téléphone ── */
@media (max-width: 720px) {
  .im-overlay { align-items: flex-end; padding: 0; }
  .im-card { max-width: none; max-height: 92vh; border-radius: 16px 16px 0 0; }
  .im-grid { grid-template-columns: 1fr; }
  .im-field input, .im-field select { min-height: 44px; font-size: 16px; }
  .im-actions { flex-direction: column-reverse; }
  .im-btn { min-height: 44px; }
}
</style>
