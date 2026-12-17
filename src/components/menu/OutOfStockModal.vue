<template>
  <div class="oos-overlay">
    <div class="oos" role="dialog" aria-modal="true" aria-labelledby="oos-title">
      <header class="oos-head">
        <span class="oos-head-icon"><TriangleAlert :size="22" /></span>
        <div class="oos-head-text">
          <h2 id="oos-title">Signaler une rupture de stock</h2>
          <p>Le plat sera immédiatement rendu indisponible à la commande.</p>
        </div>
        <button type="button" class="oos-close" aria-label="Fermer" @click="emit('cancel')">
          <X :size="18" />
        </button>
      </header>

      <div class="oos-item">
        <img v-if="item.image_url" :src="item.image_url" alt="" class="oos-thumb" />
        <span v-else class="oos-thumb oos-thumb--empty"><UtensilsCrossed :size="20" /></span>
        <div class="oos-item-text">
          <strong>{{ item.name }}</strong>
          <span>{{ categoryName }}</span>
        </div>
      </div>

      <div class="oos-author">
        <div>
          <span>Signalé par :</span>
          <strong>{{ authorName }} ({{ authorRole }})</strong>
        </div>
        <div>
          <span>Date d'enregistrement :</span>
          <span>Aujourd'hui à l'instant</span>
        </div>
      </div>

      <p class="oos-label">Motif de la rupture :</p>
      <div class="oos-reasons">
        <button
          v-for="preset in REASON_PRESETS"
          :key="preset"
          type="button"
          class="oos-reason"
          :class="{ 'is-selected': selected === preset }"
          :aria-pressed="selected === preset"
          @click="selected = preset"
        >
          {{ preset }}
        </button>
      </div>
      <input
        v-if="isOther"
        v-model="customText"
        type="text"
        class="oos-input"
        maxlength="255"
        placeholder="Préciser le motif de la rupture (ex : livraison retardée)"
      />

      <footer class="oos-actions">
        <button type="button" class="oos-btn oos-btn--ghost" @click="emit('cancel')">Annuler</button>
        <button type="button" class="oos-btn oos-btn--confirm" :disabled="!canConfirm" @click="submit">
          <TriangleAlert :size="16" />
          <span>Confirmer la rupture</span>
        </button>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { TriangleAlert, UtensilsCrossed, X } from '@lucide/vue'
import { OTHER_REASON, REASON_PRESETS, buildReason } from '@/utils/menuDisplay'

const props = defineProps({
  item: { type: Object, required: true },
  categoryName: { type: String, default: '' },
  authorName: { type: String, default: '' },
  authorRole: { type: String, default: '' },
  busy: { type: Boolean, default: false }, // envoi en cours
})

const emit = defineEmits(['confirm', 'cancel'])

// Le premier motif est choisi au départ, comme sur la maquette
const selected = ref(REASON_PRESETS[0])
const customText = ref('')

const isOther = computed(() => selected.value === OTHER_REASON)
const reason = computed(() => buildReason(selected.value, customText.value))
// Le backend exige un motif : « Autre motif » sans texte ne peut pas être confirmé
const canConfirm = computed(() => !props.busy && reason.value !== '')

const submit = () => {
  if (canConfirm.value) emit('confirm', reason.value)
}
</script>

<style scoped>
.oos-overlay {
  position: fixed; inset: 0; z-index: 1000; padding: 16px;
  display: flex; align-items: center; justify-content: center;
  background: rgba(0, 0, 0, 0.5);
}
.oos {
  width: 100%; max-width: 512px; max-height: 100%; overflow-y: auto;
  display: flex; flex-direction: column; gap: 16px; padding: 24px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 16px;
  color: var(--text); box-shadow: 0 20px 40px rgba(0, 0, 0, 0.25);
}
.oos-head { display: flex; align-items: flex-start; gap: 12px; }
.oos-head-icon {
  flex-shrink: 0; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center;
  border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 12px;
  background: rgba(245, 158, 11, 0.15); color: #d97706;
}
.oos-head-text { flex: 1; min-width: 0; }
.oos-head-text h2 { margin: 0; font-size: 16px; font-weight: 700; }
.oos-head-text p { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); }
.oos-close {
  flex-shrink: 0; display: flex; padding: 4px; border: 0; border-radius: 8px;
  background: transparent; color: var(--text-muted); cursor: pointer;
}
.oos-close:hover { background: var(--surface-2); color: var(--text); }
.oos-item {
  display: flex; align-items: center; gap: 12px; padding: 12px;
  border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2);
}
.oos-thumb { flex-shrink: 0; width: 56px; height: 56px; border: 1px solid var(--border); border-radius: 8px; object-fit: cover; }
.oos-thumb--empty { display: flex; align-items: center; justify-content: center; background: var(--surface); color: var(--text-muted); }
.oos-item-text { min-width: 0; display: flex; flex-direction: column; gap: 2px; font-size: 12px; color: var(--text-muted); }
.oos-item-text strong { font-size: 14px; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.oos-author {
  display: flex; flex-direction: column; gap: 4px; padding: 12px; font-size: 12px;
  border: 1px solid rgba(245, 158, 11, 0.25); border-radius: 12px;
  background: rgba(245, 158, 11, 0.1); color: #b45309;
}
.oos-author > div { display: flex; justify-content: space-between; gap: 8px; }
.oos-label { margin: 0; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
.oos-reasons { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.oos-reason {
  padding: 10px; text-align: left; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer;
  border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); color: var(--text);
}
.oos-reason:hover { border-color: var(--brand); }
.oos-reason.is-selected { background: var(--brand-button); border-color: var(--brand-button); color: #fff; }
.oos-input {
  width: 100%; padding: 8px 12px; font: inherit; font-size: 12px; box-sizing: border-box;
  border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); color: var(--text);
}
.oos-input:focus { outline: 2px solid var(--brand); outline-offset: -1px; }
.oos-actions { display: flex; justify-content: flex-end; gap: 8px; padding-top: 4px; }
.oos-btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 8px 16px; border: 0; border-radius: 12px;
  font: inherit; font-size: 12px; font-weight: 700; cursor: pointer;
}
.oos-btn--ghost { background: transparent; color: var(--text-muted); }
.oos-btn--ghost:hover { background: var(--surface-2); color: var(--text); }
.oos-btn--confirm { background: #ea580c; color: #fff; }
.oos-btn--confirm:hover:not(:disabled) { background: #c2410c; }
.oos-btn--confirm:disabled { opacity: 0.5; cursor: default; }
@media (max-width: 520px) {
  .oos-reasons { grid-template-columns: 1fr; }
}
/* ── Téléphone : plein écran ── */
@media (max-width: 720px) {
  .oos-overlay { padding: 0; align-items: stretch; }
  .oos { max-width: none; max-height: 100vh; max-height: 100dvh; height: 100vh; height: 100dvh; border-radius: 0; border-width: 0; padding: 14px; }
  .oos-close { min-width: 44px; min-height: 44px; align-items: center; justify-content: center; }
  .oos-reason { min-height: 48px; }
  .oos-input { min-height: 44px; font-size: 16px; }
  .oos-actions { position: sticky; bottom: 0; flex-direction: column-reverse; padding: 12px 0 4px; background: var(--surface); }
  .oos-btn { min-height: 48px; width: 100%; justify-content: center; }
}
</style>
