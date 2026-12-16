<template>
  <Transition name="modal">
    <div v-if="open" class="mm-overlay" @click="$emit('close')">
      <div class="mm-modal" role="dialog" aria-modal="true" @click.stop>
        <div class="mm-header">
          <div class="mm-eyebrow"><span class="mm-dot" aria-hidden="true"></span><span>PARAMÈTRES DE CAISSE</span></div>
          <div class="mm-title-row">
            <h2>Gestion des numéros Mobile Money</h2>
            <button type="button" class="mm-close" aria-label="Fermer" data-test="close" @click="$emit('close')">✕</button>
          </div>
          <p class="mm-sub">Enregistrez les numéros MTN MoMo, Moov Money et Celtiis Cash de votre restaurant</p>
        </div>

        <div class="mm-body">
          <button v-if="!showForm" type="button" class="mm-add" data-test="add" @click="openForm">
            <span>+</span><span>Ajouter un nouveau numéro Mobile Money</span>
          </button>

          <form v-else class="mm-form" data-test="form" @submit.prevent="submit">
            <div class="mm-form-title">Nouveau numéro Mobile Money</div>

            <div class="mm-field">
              <span class="mm-label">Opérateur</span>
              <div class="mm-ops">
                <button
                  v-for="choice in OPERATOR_CHOICES"
                  :key="choice.key"
                  type="button"
                  class="mm-op"
                  :class="{ active: form.operator === choice.key }"
                  :data-test="`operator-${choice.key}`"
                  @click="form.operator = choice.key"
                >
                  <OperatorLogo :operator="choice.key" size="xs" />
                  <span>{{ choice.label }}</span>
                </button>
              </div>
            </div>

            <div class="mm-field">
              <label for="mm-phone" class="mm-label">Numéro de téléphone (Bénin)</label>
              <input id="mm-phone" v-model="form.phone" type="tel" placeholder="+229 97 00 11 22" class="mm-input" data-test="phone" />
            </div>

            <div class="mm-field">
              <label for="mm-benef" class="mm-label">Bénéficiaire (nom affiché au client)</label>
              <input id="mm-benef" v-model="form.beneficiary" type="text" maxlength="255" placeholder="ex : Chez Awa - Caisse VIP" class="mm-input" data-test="beneficiary" />
            </div>

            <p v-if="hint" class="mm-hint" data-test="hint">{{ hint }}</p>

            <div class="mm-form-actions">
              <button type="button" class="mm-btn-light" @click="showForm = false">Annuler</button>
              <button type="submit" class="mm-btn-dark" :disabled="Boolean(hint) || submitting || busy" data-test="submit">
                {{ submitting || busy ? 'Enregistrement...' : 'Enregistrer le numéro' }}
              </button>
            </div>
          </form>

          <div class="mm-list-label" data-test="count">NUMÉROS CONFIGURÉS ({{ cards.length }})</div>

          <p v-if="!cards.length" class="mm-empty">Aucun numéro Mobile Money configuré pour le moment.</p>

          <div v-else class="mm-list">
            <div v-for="card in cards" :key="card.id" class="mm-card" data-test="number-card">
              <div class="mm-card-main">
                <div class="mm-card-left">
                  <OperatorLogo :operator="card.operator" size="md" />
                  <div class="mm-card-info">
                    <div class="mm-op-line">
                      <strong>{{ card.operatorLabel }}</strong>
                      <span class="mm-status" :class="card.isActive ? 'is-on' : 'is-off'">{{ card.statusLabel }}</span>
                    </div>
                    <div class="mm-phone">{{ card.phone }}</div>
                    <div v-if="card.beneficiary" class="mm-benef">Bénéficiaire : {{ card.beneficiary }}</div>
                  </div>
                </div>

                <div class="mm-card-right">
                  <button
                    type="button"
                    class="mm-toggle"
                    :class="card.isActive ? 'is-on' : 'is-off'"
                    :disabled="submitting"
                    data-test="toggle"
                    @click="handlers.toggle(card.raw)"
                  >
                    {{ card.statusLabel }}
                  </button>
                  <button type="button" class="mm-del" title="Supprimer" aria-label="Supprimer" :disabled="submitting" data-test="delete" @click="confirmingId = card.id">
                    <CashIcon name="trash" :size="16" />
                  </button>
                </div>
              </div>

              <div v-if="confirmingId === card.id" class="mm-confirm" data-test="confirm-delete">
                <span>{{ deleteMessage(card) }}</span>
                <div>
                  <button type="button" class="mm-btn-light" data-test="confirm-no" @click="confirmingId = null">Annuler</button>
                  <button type="button" class="mm-btn-danger" :disabled="busy" data-test="confirm-yes" @click="remove(card.id)">Supprimer</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="mm-footer">
          <button type="button" class="mm-btn-dark" data-test="footer-close" @click="$emit('close')">Fermer</button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import CashIcon from '@/components/cash/CashIcons.vue'
import OperatorLogo from '@/components/cash/OperatorLogo.vue'
import { OPERATOR_CHOICES } from '@/utils/cashDisplay'
import { buildPaymentNumberPayload, deleteMessage, numberCards, paymentNumberHint } from '@/utils/paymentNumbers'

const props = defineProps({
  open: { type: Boolean, default: false },
  numbers: { type: Array, default: () => [] },
  submitting: { type: Boolean, default: false },
  // Actions fournies par l'écran : chacune renvoie true si elle a réussi
  handlers: { type: Object, required: true },
})

defineEmits(['close'])

const showForm = ref(false)
const confirmingId = ref(null)
const busy = ref(false)
const form = reactive({ operator: 'mtn_momo', phone: '', beneficiary: '' })

const cards = computed(() => numberCards(props.numbers))
const hint = computed(() => paymentNumberHint(form))

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) {
      showForm.value = false
      confirmingId.value = null
    }
  },
)

const openForm = () => {
  form.operator = 'mtn_momo'
  form.phone = ''
  form.beneficiary = ''
  showForm.value = true
}

const submit = async () => {
  if (hint.value || props.submitting || busy.value) return
  busy.value = true
  try {
    const ok = await props.handlers.create(buildPaymentNumberPayload(form))
    if (ok) showForm.value = false
  } finally {
    busy.value = false
  }
}

const remove = async (id) => {
  if (busy.value) return
  busy.value = true
  try {
    await props.handlers.remove(id)
    confirmingId.value = null
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.mm-overlay { position: fixed; inset: 0; z-index: 1050; display: grid; place-items: center; padding: 16px; background: rgba(15, 10, 25, 0.55); }
.mm-modal { width: 100%; max-width: 560px; max-height: 90vh; display: flex; flex-direction: column; overflow: hidden; border-radius: 22px; background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.mm-header { padding: 22px 24px 16px; border-bottom: 1px solid var(--border); background: var(--surface-2); }
.mm-eyebrow { display: flex; align-items: center; gap: 7px; margin-bottom: 6px; font-size: 11px; font-weight: 800; letter-spacing: 0.06em; color: var(--gold-text); }
.mm-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--gold); }
.mm-title-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.mm-title-row h2 { margin: 0; font-family: var(--font-serif); font-size: 21px; }
.mm-close { border: 0; background: transparent; color: var(--text-muted); font-size: 17px; cursor: pointer; }
.mm-sub { margin: 4px 0 0; font-size: 13px; color: var(--text-muted); }
.mm-body { padding: 20px 24px; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; }
.mm-add { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 15px 18px; border: 1.5px dashed var(--gold); border-radius: 14px; background: color-mix(in srgb, var(--gold) 10%, transparent); color: var(--gold-text); font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
.mm-form { display: flex; flex-direction: column; gap: 12px; padding: 16px; border-radius: 14px; background: var(--surface-2); border: 1px solid var(--border); }
.mm-form-title { font-size: 13.5px; font-weight: 700; }
.mm-field { display: flex; flex-direction: column; gap: 5px; }
.mm-label { font-size: 12px; font-weight: 600; color: var(--text-muted); }
.mm-input { padding: 9px 11px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; }
.mm-ops { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.mm-op { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 8px; border-radius: 10px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; background: var(--surface); color: var(--text); border: 1.5px solid var(--border); }
.mm-op.active { border-color: var(--brand-text); background: var(--brand-soft); color: var(--brand-text); }
.mm-hint { margin: 0; font-size: 12px; font-weight: 600; color: var(--gold-text); }
.mm-form-actions { display: flex; justify-content: flex-end; gap: 8px; }
.mm-btn-light { padding: 8px 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
.mm-btn-dark { padding: 8px 16px; border: 0; border-radius: 10px; background: var(--brand-button); color: #fff; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.mm-btn-danger { padding: 8px 14px; border: 0; border-radius: 10px; background: var(--danger); color: #fff; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.mm-btn-dark:disabled, .mm-btn-danger:disabled, .mm-toggle:disabled, .mm-del:disabled { opacity: 0.5; cursor: not-allowed; }
.mm-list-label { font-size: 11px; font-weight: 800; letter-spacing: 0.06em; color: var(--text-muted); }
.mm-list { display: flex; flex-direction: column; gap: 12px; }
.mm-card { display: flex; flex-direction: column; gap: 10px; padding: 15px 16px; border: 1px solid var(--border); border-radius: 15px; background: var(--surface); }
.mm-card-main { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.mm-card-left { display: flex; align-items: center; gap: 14px; min-width: 0; }
.mm-card-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.mm-op-line { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; font-size: 14.5px; }
.mm-status { padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; }
.mm-status.is-on { background: color-mix(in srgb, var(--success) 15%, transparent); color: var(--success); }
.mm-status.is-off { background: var(--surface-2); color: var(--text-muted); }
.mm-phone { font-size: 14px; font-weight: 800; font-variant-numeric: tabular-nums; }
.mm-benef { font-size: 12px; color: var(--text-muted); }
.mm-card-right { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
.mm-toggle { padding: 6px 13px; border-radius: 9px; font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; border: 1px solid; }
.mm-toggle.is-on { background: color-mix(in srgb, var(--success) 10%, transparent); color: var(--success); border-color: color-mix(in srgb, var(--success) 35%, transparent); }
.mm-toggle.is-off { background: var(--surface-2); color: var(--text-muted); border-color: var(--border); }
.mm-del { width: 32px; height: 32px; border: 0; border-radius: 8px; background: transparent; color: var(--text-muted); cursor: pointer; display: grid; place-items: center; }
.mm-del:hover:not(:disabled) { background: color-mix(in srgb, var(--danger) 10%, transparent); color: var(--danger); }
.mm-confirm { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 10px 12px; border-radius: 10px; font-size: 12.5px; font-weight: 600; background: color-mix(in srgb, var(--danger) 8%, transparent); border: 1px solid color-mix(in srgb, var(--danger) 30%, transparent); color: var(--danger); }
.mm-confirm > div { display: flex; gap: 8px; }
.mm-empty { margin: 0; padding: 16px; text-align: center; font-size: 13px; color: var(--text-muted); }
.mm-footer { display: flex; justify-content: flex-end; padding: 14px 24px 20px; border-top: 1px solid var(--border); }
@media (max-width: 540px) { .mm-ops { grid-template-columns: 1fr; } }
/* ── Téléphone : plein écran ── */
@media (max-width: 720px) {
  .mm-overlay { padding: 0; place-items: stretch; }
  .mm-modal { max-width: none; max-height: 100vh; max-height: 100dvh; height: 100vh; height: 100dvh; border-radius: 0; border-width: 0; }
  .mm-header { padding: 14px; }
  .mm-title-row h2 { font-size: 18px; }
  .mm-close { min-width: 44px; min-height: 44px; }
  .mm-body { padding: 14px; }
  .mm-input { font-size: 16px; }
  .mm-op { min-height: 44px; }
  .mm-card-main { flex-wrap: wrap; }
  .mm-card-right { width: 100%; justify-content: space-between; }
  .mm-toggle { min-height: 44px; flex: 1; }
  .mm-del { width: 44px; height: 44px; }
  .mm-btn-light, .mm-btn-dark, .mm-btn-danger { min-height: 44px; }
  .mm-footer { padding: 12px 14px; }
}
</style>
