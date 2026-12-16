<template>
  <Transition name="modal">
    <div v-if="requestItem" class="vc-overlay" @click="$emit('close')">
      <div class="vc-modal" role="dialog" aria-modal="true" @click.stop>
        <header class="vc-head">
          <div>
            <div class="vc-head-top">
              <span class="vc-tag">ESPACE CAISSE · VALIDATION DE PAIEMENT</span>
              <span class="vc-mono">{{ ordersLabel }}</span>
            </div>
            <h2>Encaissement · {{ place }}</h2>
          </div>
          <button type="button" class="vc-close" aria-label="Fermer" @click="$emit('close')">✕</button>
        </header>

        <div class="vc-body">
          <div class="vc-hero">
            <div>
              <span class="vc-hero-label">MONTANT À ENCAISSER</span>
              <strong class="vc-hero-amount" data-test="amount">{{ formatMoney(total) }}</strong>
            </div>
            <div class="vc-hero-meta">
              <div>Emplacement : <strong>{{ place }}</strong></div>
              <div v-if="requestItem.requester?.name">Serveur demandeur : <strong>{{ requestItem.requester.name }}</strong></div>
              <div>Caissière : <strong class="vc-gold">{{ cashierName }}</strong></div>
            </div>
          </div>

          <div>
            <div class="vc-sec-label">MODE DE PAIEMENT DEMANDÉ PAR LE SERVEUR</div>
            <div class="vc-modes">
              <div
                v-for="mode in MODES"
                :key="mode.key"
                class="vc-mode-card"
                :class="{ 'is-active': method === mode.key }"
              >
                <strong>{{ mode.title }}</strong>
                <span>{{ mode.hint }}</span>
              </div>
            </div>
          </div>

          <!-- Mobile Money -->
          <div v-if="method === 'mobile_money'" class="vc-panel vc-panel--mm">
            <div class="vc-panel-top">
              <div>
                <span class="vc-mini-label">RÉSEAU UTILISÉ</span>
                <strong class="vc-op-name">{{ operatorLabel(requestItem.operator) }}</strong>
              </div>
              <div v-if="requestItem.phone_number" class="vc-right">
                <span class="vc-mini-label">Numéro réception :</span>
                <strong class="vc-mono">{{ requestItem.phone_number }}</strong>
              </div>
            </div>

            <label class="vc-check-box">
              <input v-model="receiptConfirmed" type="checkbox" data-test="receipt-check" />
              <span>
                <strong>1. Vérification téléphone caisse :</strong> Je confirme avoir consulté le téléphone de
                caisse et reçu la notification de crédit de <strong>{{ formatMoney(total) }}</strong>.
              </span>
            </label>

            <div class="vc-field">
              <div class="vc-field-head">
                <label for="vc-ref"># 2. Référence de la transaction (ID / Réf. MoMo) *</label>
                <span class="vc-req">OBLIGATOIRE</span>
              </div>
              <input
                id="vc-ref"
                v-model="reference"
                type="text"
                placeholder="EX: MOM-20261030-89124 OU TXN-492019"
                class="vc-input"
                data-test="reference"
              />
              <span class="vc-note">Référence obligatoire pour valider un encaissement Mobile Money.</span>
            </div>
          </div>

          <!-- Carte bancaire -->
          <div v-else-if="method === 'card'" class="vc-panel vc-panel--card">
            <div class="vc-panel-top">
              <strong>Paiement par carte bancaire (terminal TPE)</strong>
            </div>

            <label class="vc-check-box">
              <input v-model="receiptConfirmed" type="checkbox" data-test="receipt-check" />
              <span>
                <strong>1. Vérification du terminal :</strong> Je confirme que le paiement par carte de
                <strong>{{ formatMoney(total) }}</strong> a été accepté sur le TPE.
              </span>
            </label>

            <div class="vc-field">
              <label for="vc-ref-card"># 2. Numéro du ticket TPE (facultatif)</label>
              <input
                id="vc-ref-card"
                v-model="reference"
                type="text"
                placeholder="EX: TPE-004217"
                class="vc-input vc-input--soft"
                data-test="reference"
              />
              <span class="vc-note">Conservé avec le règlement pour le rapprochement bancaire.</span>
            </div>
          </div>

          <!-- Espèces -->
          <div v-else class="vc-panel vc-panel--cash">
            <div class="vc-panel-top">
              <strong>Vérification des espèces &amp; rendu de monnaie</strong>
              <span v-if="sessionTarget.state === 'ok'" class="vc-reg-pill" data-test="session-label">
                Caisse créditée : {{ sessionTarget.label }}
              </span>
            </div>

            <p v-if="sessionTarget.blocked" class="vc-alert" data-test="session-blocked">
              {{ sessionTarget.message }}
            </p>
            <p v-else-if="sessionTarget.state === 'none'" class="vc-info" data-test="session-none">
              Aucune session de caisse ouverte : cet encaissement ne sera rattaché à aucun tiroir.
            </p>

            <div class="vc-field">
              <label for="vc-cash-given">Montant en espèces reçu du serveur (F CFA)</label>
              <input
                id="vc-cash-given"
                v-model.number="cashGiven"
                type="number"
                :min="total"
                step="100"
                class="vc-input vc-input--lg"
                data-test="cash-given"
              />
              <div class="vc-quicks">
                <button type="button" class="vc-quick" @click="cashGiven = total">Montant exact</button>
                <button
                  v-for="amount in quickAmounts"
                  :key="amount"
                  type="button"
                  class="vc-quick"
                  @click="cashGiven = amount"
                >
                  {{ formatMoney(amount) }}
                </button>
              </div>
            </div>

            <div class="vc-change-row">
              <span>Rendu monnaie à restituer :</span>
              <strong data-test="change">{{ formatMoney(rules.changeAmount) }}</strong>
            </div>
          </div>
                 <p v-if="hint" class="vc-hint" data-test="hint">{{ hint }}</p>
        </div>

        <footer class="vc-foot">
          <button type="button" class="vc-btn vc-btn--ghost" :disabled="submitting" data-test="cancel" @click="$emit('close')">
            Annuler
          </button>
          <button type="button" class="vc-btn vc-btn--primary" :disabled="!canConfirm || submitting" data-test="confirm" @click="confirm">
            {{ submitting ? 'Validation...' : `✓ Confirmer l'encaissement (${formatMoney(total)})` }}
          </button>
        </footer>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import {
  buildValidationPayload,
  formatMoney,
  operatorLabel,
  placeLabel,
  validationRules,
  validationHint,
} from '@/utils/cashDisplay'

const props = defineProps({
  requestItem: { type: Object, default: null },
  cashierName: { type: String, default: '' },
  sessionTarget: {
    type: Object,
    default: () => ({ state: 'none', label: '', blocked: false, message: '' }),
  },
  submitting: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'confirm'])

const MODES = [
  { key: 'mobile_money', title: 'Mobile Money', hint: 'MTN, Moov, Celtiis' },
  { key: 'cash', title: 'Espèces', hint: 'Main propre' },
  { key: 'card', title: 'Carte bancaire', hint: 'Terminal TPE' },
]

const reference = ref('')
const receiptConfirmed = ref(false)
const cashGiven = ref(0)

const method = computed(() => props.requestItem?.method)
const total = computed(() => Number(props.requestItem?.total_amount ?? 0))
const place = computed(() => placeLabel(props.requestItem?.table))

watch(
  () => props.requestItem,
  (item) => {
    if (item) {
      reference.value = ''
      receiptConfirmed.value = false
      cashGiven.value = Number(item.total_amount ?? 0)
    }
  },
  { immediate: true },
)

const ordersLabel = computed(() =>
  (props.requestItem?.orders ?? []).map((order) => `#${order.order_number}`).join(', '),
)

const quickAmounts = computed(() => [5000, 10000, 20000].filter((amount) => amount > total.value))

const rules = computed(() =>
  validationRules(props.requestItem, {
    receiptConfirmed: receiptConfirmed.value,
    reference: reference.value,
    cashGiven: cashGiven.value,
  }),
)

const canConfirm = computed(
  () => rules.value.canConfirm && !(method.value === 'cash' && props.sessionTarget.blocked),
)
const hint = computed(() =>
  validationHint(props.requestItem, {
    receiptConfirmed: receiptConfirmed.value,
    reference: reference.value,
    cashGiven: cashGiven.value,
    sessionBlocked: props.sessionTarget.blocked,
  }),
)

const confirm = () => {
  if (!canConfirm.value || props.submitting || !props.requestItem) return
  emit('confirm', buildValidationPayload(props.requestItem, reference.value))
}
</script>

<style scoped>
.vc-overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px; background: rgba(15, 8, 24, 0.5); }
.vc-modal { width: 100%; max-width: 580px; max-height: 92vh; overflow-y: auto; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 20px; }
.vc-head { display: flex; justify-content: space-between; align-items: flex-start; padding: 20px 24px 12px; }
.vc-head-top { display: flex; align-items: center; gap: 10px; margin-bottom: 4px; flex-wrap: wrap; }
.vc-tag { padding: 3px 8px; border-radius: 6px; background: color-mix(in srgb, var(--gold) 18%, transparent); color: var(--gold-text); font-size: 10.5px; font-weight: 800; }
.vc-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: var(--text-muted); }
.vc-head h2 { margin: 0; font-family: var(--font-serif); font-size: 21px; }
.vc-close { border: 0; background: transparent; color: var(--text-muted); font-size: 18px; cursor: pointer; }
.vc-body { display: flex; flex-direction: column; gap: 16px; padding: 10px 24px 18px; }
.vc-hero { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 18px 20px; border-radius: 16px; background: var(--brand); color: #fff; }
.vc-hero-label { display: block; font-size: 11px; color: rgba(255, 255, 255, 0.75); font-weight: 700; }
.vc-hero-amount { font-size: 30px; font-weight: 800; font-variant-numeric: tabular-nums; }
.vc-hero-meta { text-align: right; font-size: 12px; color: rgba(255, 255, 255, 0.8); display: flex; flex-direction: column; gap: 3px; }
.vc-gold { color: var(--gold); }
.vc-sec-label { font-size: 11px; font-weight: 700; color: var(--text-muted); margin-bottom: 8px; }
.vc-modes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.vc-mode-card { display: flex; flex-direction: column; gap: 2px; padding: 12px; border-radius: 12px; border: 1.5px solid var(--border); opacity: 0.5; font-size: 13px; }
.vc-mode-card span { font-size: 11px; color: var(--text-muted); }
.vc-mode-card.is-active { opacity: 1; border-color: var(--brand-text); background: var(--brand-soft); }
.vc-panel { display: flex; flex-direction: column; gap: 12px; padding: 16px; border-radius: 14px; border: 1px solid; }
.vc-panel--mm { background: color-mix(in srgb, var(--gold) 10%, transparent); border-color: color-mix(in srgb, var(--gold) 40%, transparent); }
.vc-panel--card { background: color-mix(in srgb, var(--brand-text) 8%, transparent); border-color: color-mix(in srgb, var(--brand-text) 30%, transparent); }
.vc-panel--cash { background: color-mix(in srgb, var(--success) 8%, transparent); border-color: color-mix(in srgb, var(--success) 35%, transparent); }
.vc-panel-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
.vc-mini-label { display: block; font-size: 10.5px; font-weight: 700; color: var(--gold-text); }
.vc-op-name { font-size: 16px; }
.vc-right { text-align: right; }
.vc-hint { margin: 0; font-size: 12px; font-weight: 600; color: var(--gold-text); }
.vc-reg-pill { padding: 3px 10px; border-radius: 99px; background: var(--surface); border: 1px solid color-mix(in srgb, var(--success) 40%, transparent); color: var(--success); font-size: 11.5px; font-weight: 700; }
.vc-alert { margin: 0; padding: 10px 12px; border-radius: 10px; background: color-mix(in srgb, var(--danger) 10%, transparent); border: 1px solid color-mix(in srgb, var(--danger) 35%, transparent); color: var(--danger); font-size: 12.5px; font-weight: 600; }
.vc-info { margin: 0; padding: 10px 12px; border-radius: 10px; background: color-mix(in srgb, var(--gold) 12%, transparent); border: 1px solid color-mix(in srgb, var(--gold) 35%, transparent); color: var(--gold-text); font-size: 12.5px; }
.vc-check-box { display: flex; align-items: flex-start; gap: 10px; padding: 12px; border-radius: 10px; background: var(--surface); border: 1px solid var(--border); font-size: 12.5px; cursor: pointer; }
.vc-field { display: flex; flex-direction: column; gap: 6px; font-size: 12.5px; font-weight: 700; }
.vc-field-head { display: flex; justify-content: space-between; align-items: center; }
.vc-req { font-size: 10.5px; font-weight: 800; color: var(--danger); }
.vc-input { padding: 11px 12px; border: 1.5px solid var(--gold); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; font-size: 13.5px; }
.vc-input--soft { border-color: var(--border); }
.vc-input--lg { font-size: 17px; font-weight: 800; border-color: var(--success); }
.vc-note { font-size: 11px; font-weight: 400; color: var(--text-muted); }
.vc-quicks { display: flex; flex-wrap: wrap; gap: 8px; }
.vc-quick { padding: 6px 10px; border-radius: 8px; border: 1px solid color-mix(in srgb, var(--success) 40%, transparent); background: color-mix(in srgb, var(--success) 10%, transparent); color: var(--success); font-size: 12px; font-weight: 700; cursor: pointer; }
.vc-change-row { display: flex; justify-content: space-between; align-items: center; padding-top: 10px; border-top: 1px solid color-mix(in srgb, var(--success) 35%, transparent); color: var(--success); font-size: 14px; }
.vc-foot { display: flex; justify-content: space-between; align-items: center; padding: 14px 24px 20px; border-top: 1px solid var(--border); }
.vc-btn { padding: 11px 18px; border-radius: 12px; font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; }
.vc-btn--ghost { background: transparent; border: 0; color: var(--text); }
.vc-btn--primary { background: var(--brand-button); color: #fff; border: 0; }
.vc-btn:disabled { opacity: 0.45; cursor: not-allowed; }
@media (max-width: 560px) { .vc-modes { grid-template-columns: 1fr; } .vc-hero { flex-direction: column; align-items: flex-start; } .vc-hero-meta { text-align: left; } }
/* ── Téléphone : plein écran ── */
@media (max-width: 720px) {
  .vc-overlay { padding: 0; place-items: stretch; }
  .vc-modal { max-width: none; max-height: 100vh; max-height: 100dvh; height: 100vh; height: 100dvh; border-radius: 0; border-width: 0; }
  .vc-head { padding: 14px 14px 8px; }
  .vc-head h2 { font-size: 18px; }
  .vc-close { min-width: 44px; min-height: 44px; }
  .vc-body { padding: 8px 14px 14px; }
  .vc-hero { padding: 14px; }
  .vc-hero-amount { font-size: 24px; }
  .vc-input { font-size: 16px; }
  .vc-quick { min-height: 44px; }
  .vc-foot { position: sticky; bottom: 0; flex-direction: column-reverse; gap: 8px; padding: 12px 14px; background: var(--surface); }
  .vc-btn { width: 100%; min-height: 44px; }
}
</style>
