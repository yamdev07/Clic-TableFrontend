<template>
  <div class="sm-overlay">
    <div class="sm" role="dialog" aria-modal="true" aria-labelledby="sm-title">
      <header class="sm-head">
        <span class="sm-head-icon"><Sparkles :size="22" /></span>
        <div class="sm-head-text">
          <h2 id="sm-title">Gestion des Suppléments &amp; Extras</h2>
          <p>Garnitures et accompagnements payants pour Plats Principaux &amp; Grillades</p>
        </div>
        <button type="button" class="sm-close" aria-label="Fermer" @click="emit('close')">
          <X :size="18" />
        </button>
      </header>

      <div class="sm-body">
        <section class="sm-create">
          <p class="sm-create-title"><Plus :size="14" /> Créer un nouveau supplément</p>
          <div class="sm-create-row">
            <label class="sm-field sm-field--name">
              <span class="sm-label">Nom du supplément</span>
              <input
                v-model="name"
                name="name"
                type="text"
                maxlength="100"
                placeholder="Ex : Portion d'Alloco croustillant"
              />
            </label>
            <label class="sm-field sm-field--price">
              <span class="sm-label">Prix (F CFA)</span>
              <input v-model="price" name="price" type="number" min="0" step="1" placeholder="Ex : 500" />
            </label>
            <button type="button" class="sm-add" :disabled="!canAdd" @click="submit">
              <Plus :size="16" />
              <span>Ajouter</span>
            </button>
          </div>
          <span v-if="priceText !== '' && !priceOk" class="sm-hint">Un nombre entier, 0 ou plus.</span>
        </section>

        <div class="sm-list-head">
          <h3>
            Suppléments configurés
            <span class="sm-count">{{ supplements.length }}</span>
          </h3>
          <label class="sm-search">
            <Search :size="14" />
            <input v-model="search" type="search" placeholder="Rechercher un supplément…" />
          </label>
        </div>

        <div v-if="loading" class="sm-skeleton" aria-busy="true">
          <div v-for="n in 3" :key="n" class="sk sk-big sk-full"></div>
        </div>
        <p v-else-if="supplements.length === 0" class="sm-empty">Aucun supplément configuré</p>
        <p v-else-if="filtered.length === 0" class="sm-empty">Aucun supplément trouvé</p>
        <ul v-else class="sm-list">
          <li v-for="supplement in filtered" :key="supplement.id" class="sm-item">
            <span class="sm-item-icon" :class="{ 'is-off': !supplement.is_available }">
              <CircleCheck :size="16" />
            </span>
            <div class="sm-item-main">
              <strong>{{ supplement.name }}</strong>
              <span>
                {{ supplement.is_available ? 'Disponible pour les commandes' : 'Indisponible pour les commandes' }}
              </span>
            </div>
            <span class="sm-price">+{{ formatPrice(supplement.price_delta) }}</span>
            <button
              type="button"
              class="sm-trash"
              aria-label="Supprimer"
              :disabled="busyIds.includes(supplement.id)"
              @click="emit('delete', supplement)"
            >
              <Trash2 :size="16" />
            </button>
          </li>
        </ul>
      </div>

      <footer class="sm-foot">
        <p>
          Les suppléments ajoutés s'affichent automatiquement lors de la sélection d'un Plat Principal ou
          d'une Grillade.
        </p>
        <button type="button" class="sm-btn" @click="emit('close')">Fermer</button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { CircleCheck, Plus, Search, Sparkles, Trash2, X } from '@lucide/vue'
import { formatPrice } from '@/utils/menuDisplay'

const props = defineProps({
  supplements: { type: Array, default: () => [] }, // { id, name, price_delta, is_available }
  loading: { type: Boolean, default: false }, // premier chargement de la liste
  saving: { type: Boolean, default: false }, // création en cours
  busyIds: { type: Array, default: () => [] }, // suppléments dont une suppression est en cours
})

const emit = defineEmits(['add', 'delete', 'close'])

const name = ref('')
const price = ref('')
const search = ref('')

// Un champ type="number" peut livrer un nombre : on repasse par du texte pour valider
const priceText = computed(() => String(price.value ?? '').trim())
const priceOk = computed(() => /^\d+$/.test(priceText.value))
const canAdd = computed(() => !props.saving && name.value.trim() !== '' && priceOk.value)

const normalize = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

const filtered = computed(() => {
  const query = normalize(search.value)
  if (!query) return props.supplements
  return props.supplements.filter((supplement) => normalize(supplement.name).includes(query))
})

function submit() {
  if (!canAdd.value) return
  emit('add', { name: name.value.trim(), price_delta: Number(priceText.value) })
  name.value = ''
  price.value = ''
}
</script>

<style scoped>
.sm-overlay {
  position: fixed; inset: 0; z-index: 1000; padding: 16px;
  display: flex; align-items: center; justify-content: center;
  background: rgba(0, 0, 0, 0.5);
}
.sm {
  width: 100%; max-width: 640px; max-height: 100%; display: flex; flex-direction: column; overflow: hidden;
  background: var(--surface); border: 1px solid var(--border); border-radius: 16px;
  color: var(--text); box-shadow: 0 20px 40px rgba(0, 0, 0, 0.25);
}
.sm-head { display: flex; align-items: flex-start; gap: 12px; padding: 20px 24px; border-bottom: 1px solid var(--border); }
.sm-head-icon {
  flex-shrink: 0; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center;
  border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 12px;
  background: rgba(245, 158, 11, 0.15); color: #d97706;
}
.sm-head-text { flex: 1; min-width: 0; }
.sm-head-text h2 { margin: 0; font-family: var(--font-serif); font-size: 18px; font-weight: 400; }
.sm-head-text p { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); }
.sm-close {
  flex-shrink: 0; display: flex; padding: 4px; border: 0; border-radius: 8px;
  background: transparent; color: var(--text-muted); cursor: pointer;
}
.sm-close:hover { background: var(--surface-2); color: var(--text); }
.sm-body { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 20px; padding: 20px 24px; }
.sm-create { display: flex; flex-direction: column; gap: 10px; padding: 16px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); }
.sm-create-title { display: flex; align-items: center; gap: 6px; margin: 0; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--text-muted); }
.sm-create-row { display: flex; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
.sm-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.sm-field--name { flex: 1 1 220px; }
.sm-field--price { flex: 0 1 140px; }
.sm-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--text-muted); }
.sm-field input {
  width: 100%; padding: 9px 12px; box-sizing: border-box; font: inherit; font-size: 13px;
  border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text);
}
.sm-field input:focus, .sm-search input:focus { outline: 2px solid var(--brand); outline-offset: -1px; }
.sm-add {
  display: inline-flex; align-items: center; gap: 6px; height: 38px; padding: 0 16px; border: 0; border-radius: 10px;
  background: var(--brand-button); color: #fff; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer;
}
.sm-add:hover:not(:disabled) { background: var(--brand-hover); }
.sm-add:disabled { opacity: 0.5; cursor: default; }
.sm-hint { font-size: 11px; color: var(--danger); }
.sm-list-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.sm-list-head h3 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 14px; font-weight: 700; }
.sm-count { padding: 1px 8px; border-radius: 999px; background: rgba(245, 158, 11, 0.15); color: #b45309; font-size: 11px; font-weight: 700; }
.sm-search {
  display: flex; align-items: center; gap: 8px; width: 240px; height: 34px; padding: 0 12px; box-sizing: border-box;
  border: 1px solid var(--border); border-radius: 999px; background: var(--surface-2); color: var(--text-muted);
}
.sm-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: 12px; }
.sm-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.sm-item { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); }
.sm-item-icon { flex-shrink: 0; display: flex; padding: 6px; border-radius: 8px; background: rgba(16, 185, 129, 0.12); color: #059669; }
.sm-item-icon.is-off { background: var(--surface-2); color: var(--text-muted); }
.sm-item-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.sm-item-main strong { font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sm-item-main span { font-size: 11px; color: var(--text-muted); }
.sm-price { flex-shrink: 0; padding: 3px 10px; border-radius: 999px; background: rgba(245, 158, 11, 0.15); color: #b45309; font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; }
.sm-trash { flex-shrink: 0; display: flex; padding: 6px; border: 0; border-radius: 8px; background: transparent; color: var(--text-muted); cursor: pointer; }
.sm-trash:hover:not(:disabled) { color: var(--danger); background: var(--surface-2); }
.sm-trash:disabled { opacity: 0.5; cursor: default; }
.sm-empty { margin: 0; padding: 32px 12px; text-align: center; font-size: 13px; color: var(--text-muted); }
.sm-skeleton { display: flex; flex-direction: column; gap: 10px; }
.sm-foot { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 24px; border-top: 1px solid var(--border); background: var(--surface-2); }
.sm-foot p { margin: 0; font-size: 11px; color: var(--text-muted); }
.sm-btn { flex-shrink: 0; padding: 8px 16px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--text); font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
.sm-btn:hover { background: var(--bg); }
@media (max-width: 520px) {
  .sm-search { width: 100%; }
  .sm-foot { flex-direction: column; align-items: stretch; }
}
/* ── Téléphone : plein écran ── */
@media (max-width: 720px) {
  .sm-overlay { padding: 0; align-items: stretch; }
  .sm { max-width: none; max-height: 100vh; max-height: 100dvh; height: 100vh; height: 100dvh; border-radius: 0; border-width: 0; }
  .sm-head { padding: 14px; }
  .sm-head-text h2 { font-size: 16px; }
  .sm-close { min-width: 44px; min-height: 44px; align-items: center; justify-content: center; }
  .sm-body { padding: 14px; gap: 16px; }
  .sm-create { padding: 12px; }
  .sm-field--name, .sm-field--price { flex: 1 1 100%; }
  .sm-field input { min-height: 44px; font-size: 16px; }
  .sm-add { width: 100%; justify-content: center; height: 48px; }
  .sm-search { height: 44px; }
  .sm-search input { font-size: 16px; }
  .sm-item { padding: 10px 12px; gap: 10px; }
  .sm-trash { min-width: 44px; min-height: 44px; align-items: center; justify-content: center; }
  .sm-foot { padding: 12px 14px; }
  .sm-btn { min-height: 44px; }
}
/* ── Mode sombre : modale Suppléments & Extras en crème ── */
:global([data-theme="dark"] .sm) {
  background: #F3EBDD;
  border-color: rgba(31, 61, 43, 0.18);
  color: #1F3D2B;
}
:global([data-theme="dark"] .sm .sm-head),
:global([data-theme="dark"] .sm .sm-foot) {
  border-color: rgba(31, 61, 43, 0.14);
}
:global([data-theme="dark"] .sm .sm-head-text h2),
:global([data-theme="dark"] .sm .sm-list-head h3),
:global([data-theme="dark"] .sm .sm-item-main strong) {
  color: #1F3D2B;
}
:global([data-theme="dark"] .sm .sm-head-text p),
:global([data-theme="dark"] .sm .sm-create-title),
:global([data-theme="dark"] .sm .sm-label),
:global([data-theme="dark"] .sm .sm-item-main span),
:global([data-theme="dark"] .sm .sm-empty),
:global([data-theme="dark"] .sm .sm-foot p),
:global([data-theme="dark"] .sm .sm-close),
:global([data-theme="dark"] .sm .sm-trash) {
  color: #5C665F;
}
:global([data-theme="dark"] .sm .sm-close:hover),
:global([data-theme="dark"] .sm .sm-trash:hover:not(:disabled)) {
  background: rgba(31, 61, 43, 0.08);
  color: #1F3D2B;
}
:global([data-theme="dark"] .sm .sm-trash:hover:not(:disabled)) {
  color: var(--danger);
}
:global([data-theme="dark"] .sm .sm-create),
:global([data-theme="dark"] .sm .sm-foot) {
  background: #EDE3D1;
  border-color: rgba(31, 61, 43, 0.14);
}
:global([data-theme="dark"] .sm .sm-field input),
:global([data-theme="dark"] .sm .sm-search),
:global([data-theme="dark"] .sm .sm-item),
:global([data-theme="dark"] .sm .sm-btn) {
  background: #FAF6EE;
  border-color: rgba(31, 61, 43, 0.18);
  color: #1F3D2B;
}
:global([data-theme="dark"] .sm .sm-search) {
  color: #5C665F;
}
:global([data-theme="dark"] .sm .sm-search input) {
  color: #1F3D2B;
}
:global([data-theme="dark"] .sm .sm-btn:hover) {
  background: #EDE3D1;
}
</style>
