<template>
  <div class="ifm-overlay">
    <div class="ifm" role="dialog" aria-modal="true" aria-labelledby="ifm-title">
      <header class="ifm-head">
                <h2 id="ifm-title">{{ item ? 'Modifier le plat' : 'Nouveau plat' }}</h2>
        <button type="button" class="ifm-close" aria-label="Fermer" @click="emit('cancel')">
          <X :size="18" />
        </button>
      </header>

      <label class="ifm-field">
        <span class="ifm-label">Nom du plat</span>
        <input v-model="name" name="name" type="text" maxlength="255" placeholder="Ex : Poisson braisé" />
      </label>

      <label class="ifm-field">
        <span class="ifm-label">Description</span>
        <textarea v-model="description" name="description" rows="3" placeholder="Description (facultative)"></textarea>
      </label>

      <div class="ifm-row">
        <label class="ifm-field">
          <span class="ifm-label">Prix (FCFA)</span>
          <input v-model="price" name="price" type="number" min="0" step="1" placeholder="Ex : 4500" />
          <span v-if="priceText !== '' && !priceOk" class="ifm-hint">Un nombre entier, 0 ou plus.</span>
        </label>
        <label class="ifm-field">
          <span class="ifm-label">Préparation (min)</span>
          <input v-model="prep" name="preparation_time" type="number" min="1" max="240" step="1" />
          <span v-if="!prepOk" class="ifm-hint">Entre 1 et 240 minutes.</span>
        </label>
      </div>

      <label class="ifm-field">
        <span class="ifm-label">Catégorie</span>
        <select v-model="categoryId" name="category">
          <option value="">Sélectionner une catégorie</option>
          <option v-for="category in categories" :key="category.id" :value="category.id">
            {{ category.name }}
          </option>
        </select>
      </label>

      <div class="ifm-field">
        <span class="ifm-label">Image (facultative)</span>
        <div class="ifm-file-row">
          <label class="ifm-file-btn">
            <Upload :size="14" />
            <span>Choisir une image</span>
            <input
              type="file"
              class="ifm-file-input"
              accept="image/jpeg,image/png,image/webp"
              :key="fileKey"
              @change="onFile"
            />
          </label>
            <span class="ifm-file-name">{{ image ? image.name : item?.image_url ? 'Image actuelle' : 'Aucun fichier' }}</span>
        </div>
         <img v-if="preview" :src="preview" alt="Aperçu de l’image" class="ifm-preview" />
        <button v-if="image" type="button" class="ifm-btn ifm-btn--ghost" @click="removeNewImage">
          Retirer la nouvelle image
        </button>
        <span v-if="imageError" class="ifm-error">{{ imageError }}</span>
      </div>

      <footer class="ifm-actions">
        <button type="button" class="ifm-btn ifm-btn--ghost" @click="emit('cancel')">Annuler</button>
        <button type="button" class="ifm-btn ifm-btn--save" :disabled="!canSave" @click="submit">
          Enregistrer
        </button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { Upload, X } from '@lucide/vue'

const props = defineProps({
  categories: { type: Array, default: () => [] }, // { id, name }
  busy: { type: Boolean, default: false }, // envoi en cours
    item: { type: Object, default: null }, // plat à modifier ; null = création
})

const emit = defineEmits(['confirm', 'cancel'])

// Mêmes limites que le backend : jpg, png ou webp, 2 Mo maximum
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_IMAGE_BYTES = 2 * 1024 * 1024

const name = ref(props.item?.name ?? '')
const description = ref(props.item?.description ?? '')
const price = ref(String(props.item?.price ?? ''))
const prep = ref(props.item?.preparation_time ?? 15)
const categoryId = ref(props.item?.category_id ?? '')
const image = shallowRef(null) // le fichier lui-même, jamais copié
const imageError = ref('')
// Aperçu : la nouvelle image si on en choisit une, sinon l'image actuelle du plat
const newPreview = ref('')
const fileKey = ref(0)
const preview = computed(() => newPreview.value || props.item?.image_url || '')

const freePreview = () => {
  if (newPreview.value) URL.revokeObjectURL?.(newPreview.value)
}

watch(image, (file) => {
  freePreview()
  newPreview.value = file ? (URL.createObjectURL?.(file) ?? '') : ''
})
onBeforeUnmount(freePreview)

function removeNewImage() {
  image.value = null
  fileKey.value++
}

const isWholeNumber = (text) => /^\d+$/.test(text)

const priceText = computed(() => String(price.value ?? '').trim())
const priceOk = computed(() => isWholeNumber(priceText.value))

// Vide = accepté (le backend prend 15 minutes) ; sinon un entier de 1 à 240
const prepText = computed(() => String(prep.value ?? '').trim())
const prepOk = computed(
  () =>
    prepText.value === '' ||
    (isWholeNumber(prepText.value) && Number(prepText.value) >= 1 && Number(prepText.value) <= 240),
)

// La catégorie est obligatoire : un plat sans catégorie n'apparaîtrait pas dans le menu
const canSave = computed(
  () =>
    !props.busy &&
    name.value.trim() !== '' &&
    priceOk.value &&
    prepOk.value &&
    categoryId.value !== '',
)

function onFile(event) {
  const file = event.target.files?.[0] ?? null
  imageError.value = ''
  image.value = null
  if (!file) return

  if (!ALLOWED_TYPES.includes(file.type)) {
    imageError.value = "Format d'image non accepté (jpg, png ou webp)."
  } else if (file.size > MAX_IMAGE_BYTES) {
    imageError.value = 'Image trop lourde (2 Mo maximum).'
  } else {
    image.value = file
    return
  }
  event.target.value = '' // on vide le champ : le fichier refusé ne reste pas affiché
}

function submit() {
  if (!canSave.value) return
  emit('confirm', {
    name: name.value.trim(),
    description: description.value.trim(),
    price: Number(priceText.value),
    category_id: categoryId.value,
    preparation_time: prepText.value === '' ? null : Number(prepText.value),
    image: image.value,
  })
}
</script>

<style scoped>
.ifm-overlay {
  position: fixed; inset: 0; z-index: 1000; padding: 16px;
  display: flex; align-items: center; justify-content: center;
  background: rgba(0, 0, 0, 0.5);
}
.ifm {
  width: 100%; max-width: 480px; max-height: 100%; overflow-y: auto;
  display: flex; flex-direction: column; gap: 14px; padding: 24px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 16px;
  color: var(--text); box-shadow: 0 20px 40px rgba(0, 0, 0, 0.25);
}
.ifm-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ifm-head h2 { margin: 0; font-size: 18px; font-weight: 700; }
.ifm-close {
  display: flex; padding: 4px; border: 0; border-radius: 8px;
  background: transparent; color: var(--text-muted); cursor: pointer;
}
.ifm-close:hover { background: var(--surface-2); color: var(--text); }
.ifm-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.ifm-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.ifm-label { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--text-muted); }
.ifm-field input[type='text'],
.ifm-field input[type='number'],
.ifm-field textarea,
.ifm-field select {
  width: 100%; padding: 9px 12px; box-sizing: border-box; font: inherit; font-size: 13px;
  border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); color: var(--text);
}
.ifm-field textarea { resize: vertical; }
.ifm-field input:focus,
.ifm-field textarea:focus,
.ifm-field select:focus { outline: 2px solid var(--brand); outline-offset: -1px; }
.ifm-hint { font-size: 11px; color: var(--danger); }
.ifm-error { font-size: 12px; font-weight: 600; color: var(--danger); }
.ifm-file-row { display: flex; align-items: center; gap: 10px; min-width: 0; }
.ifm-file-btn {
  position: relative; display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0;
  padding: 8px 12px; cursor: pointer; border: 1px solid var(--border); border-radius: 10px;
  background: var(--surface-2); color: var(--text); font-size: 12px; font-weight: 600;
}
.ifm-file-btn:hover { border-color: var(--brand); }
.ifm-file-input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.ifm-file-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--text-muted); }
.ifm-actions { display: flex; justify-content: flex-end; gap: 8px; padding-top: 4px; }
.ifm-btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 8px 16px; border: 0; border-radius: 12px;
  font: inherit; font-size: 12px; font-weight: 700; cursor: pointer;
}
.ifm-btn--ghost { background: transparent; color: var(--text-muted); }
.ifm-btn--ghost:hover { background: var(--surface-2); color: var(--text); }
.ifm-btn--save { background: var(--brand-button); color: #fff; }
.ifm-btn--save:hover:not(:disabled) { background: var(--brand-hover); }
.ifm-btn--save:disabled { opacity: 0.5; cursor: default; }
@media (max-width: 520px) {
  .ifm-row { grid-template-columns: 1fr; }
}
/* ── Téléphone : plein écran ── */
@media (max-width: 720px) {
  .ifm-overlay { padding: 0; align-items: stretch; }
  .ifm { max-width: none; max-height: 100vh; max-height: 100dvh; height: 100vh; height: 100dvh; border-radius: 0; border-width: 0; padding: 14px; }
  .ifm-close { min-width: 44px; min-height: 44px; align-items: center; justify-content: center; }
  .ifm-field input[type='text'], .ifm-field input[type='number'], .ifm-field textarea, .ifm-field select { min-height: 44px; font-size: 16px; }
  .ifm-file-btn { min-height: 44px; }
  .ifm-actions { position: sticky; bottom: 0; flex-direction: column-reverse; padding: 12px 0 4px; background: var(--surface); }
  .ifm-btn { min-height: 48px; width: 100%; justify-content: center; }
}
/* ── Mode sombre : modale Nouveau plat en crème ── */
:global([data-theme="dark"] .ifm) {
  background: #F3EBDD;
  border-color: rgba(31, 61, 43, 0.18);
  color: #1F3D2B;
}
:global([data-theme="dark"] .ifm .ifm-head h2) {
  color: #1F3D2B;
}
:global([data-theme="dark"] .ifm .ifm-label),
:global([data-theme="dark"] .ifm .ifm-file-name),
:global([data-theme="dark"] .ifm .ifm-close),
:global([data-theme="dark"] .ifm .ifm-btn--ghost) {
  color: #5C665F;
}
:global([data-theme="dark"] .ifm .ifm-close:hover),
:global([data-theme="dark"] .ifm .ifm-btn--ghost:hover) {
  background: rgba(31, 61, 43, 0.08);
  color: #1F3D2B;
}
:global([data-theme="dark"] .ifm .ifm-field input[type='text']),
:global([data-theme="dark"] .ifm .ifm-field input[type='number']),
:global([data-theme="dark"] .ifm .ifm-field textarea),
:global([data-theme="dark"] .ifm .ifm-field select),
:global([data-theme="dark"] .ifm .ifm-file-btn) {
  background: #FAF6EE;
  border-color: rgba(31, 61, 43, 0.2);
  color: #1F3D2B;
}
:global([data-theme="dark"] .ifm .ifm-actions) {
  background: #F3EBDD;
}
.ifm-preview {
  display: block; width: 96px; height: 64px; margin-top: 10px; object-fit: cover;
  border: 1px solid var(--border); border-radius: 12px;
}
</style>
