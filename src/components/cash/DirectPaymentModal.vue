<template>
  <Transition name="modal">
    <div v-if="card" class="dp-overlay" @click="$emit('close')">
      <div class="dp-modal" role="dialog" aria-modal="true" @click.stop>
        <header class="dp-head">
          <div>
            <p class="dp-eyebrow">Encaissement direct</p>
            <h2>Commande {{ card.orderNumber }}</h2>
          </div>
          <button type="button" class="dp-close" aria-label="Fermer" @click="$emit('close')">✕</button>
        </header>

        <div class="dp-body">
          <div class="dp-summary">
            <div class="dp-row"><span>Emplacement</span><strong>{{ card.tableLabel }}</strong></div>
            <div class="dp-row"><span>Total TTC</span><strong>{{ formatMoney(card.amount) }}</strong></div>
            <div class="dp-row dp-row--due"><span>Reste à payer</span><strong data-test="due">{{ formatMoney(card.dueAmount) }}</strong></div>
          </div>

          <div class="dp-field">
            <span class="dp-label">Mode de paiement</span>
            <div class="dp-choices dp-choices--3">
              <button
                v-for="choice in DIRECT_METHOD_CHOICES"
                :key="choice.key"
                type="button"
                class="dp-choice"
                :class="{ active: method === choice.key }"
                :data-test="`method-${choice.key}`"
                @click="method = choice.key"
              >
                <strong>{{ choice.label }}</strong>
                <small>{{ choice.hint }}</small>
              </button>
            </div>
          </div>

          <div v-if="method === 'mobile_money'" class="dp-field">
            <span class="dp-label">Opérateur Mobile Money *</span>
            <div class="dp-choices dp-choices--3">
              <button
                v-for="choice in OPERATOR_CHOICES"
                :key="choice.key"
                type="button"
                class="dp-choice"
                :class="{ active: operator === choice.key }"
                :data-test="`operator-${choice.key}`"
                @click="operator = choice.key"
              >
                <OperatorLogo :operator="choice.key" size="xs" />
                <strong>{{ choice.label }}</strong>
              </button>
            </div>
          </div>

          <template v-if="method === 'cash'">
            <p v-if="sessionTarget.blocked" class="dp-alert" data-test="session-blocked">{{ sessionTarget.message }}</p>
            <p v-else-if="sessionTarget.state === 'ok'" class="dp-ok" data-test="session-label">
              Caisse créditée : {{ sessionTarget.label }}
            </p>
            <p v-else class="dp-info">Aucune session de caisse ouverte : cet encaissement ne sera rattaché à aucun tiroir.</p>

            <div class="dp-field">
              <label for="dp-cash-given" class="dp-label">Montant reçu du client (F CFA)</label>
              <input id="dp-cash-given" v-model.number="cashGiven" type="number" min="0" step="100" class="dp-input" data-test="cash-given" />
              <div class="dp-quicks">
                <button type="button" class="dp-quick" @click="cashGiven = card.dueAmount">Montant exact</button>
                <button
                  v-for="amount in quickAmounts"
                  :key="amount"
                  type="button"
                  class="dp-quick"
                  @click="cashGiven = amount"
                >
                  {{ formatMoney(amount) }}
                </button>
              </div>
            </div>
            <div class="dp-change"><span>Monnaie à rendre</span><strong data-test="change">{{ formatMoney(rules.changeAmount) }}</strong></div>
          </template>

          <label v-else class="dp-check">
            <input v-model="receiptConfirmed" type="checkbox" data-test="receipt-check" />
            <span v-if="method === 'card'">Je confirme que le paiement par carte de <strong>{{ formatMoney(card.dueAmount) }}</strong> a été accepté sur le TPE.</span>
            <span v-else>Je confirme avoir reçu la notification de crédit de <strong>{{ formatMoney(card.dueAmount) }}</strong> sur le téléphone de caisse.</span>
          </label>

          <div v-if="method !== 'cash'" class="dp-field">
            <label for="dp-ref" class="dp-label">
              {{ method === 'card' ? 'Numéro du ticket TPE (facultatif)' : 'Référence de la transaction Mobile Money *' }}
            </label>
            <input
              id="dp-ref"
              v-model="reference"
              type="text"
              :placeholder="method === 'card' ? 'EX: TPE-004217' : 'EX: TXN-492019'"
              class="dp-input"
              data-test="reference"
            />
          </div>

          <p v-if="hint" class="dp-hint" data-test="hint">{{ hint }}</p>
        </div>

        <footer class="dp-foot">
          <button type="button" class="dp-btn dp-btn--ghost" :disabled="submitting" data-test="cancel" @click="$emit('close')">Annuler</button>
          <button type="button" class="dp-btn dp-btn--primary" :disabled="!canConfirm || submitting" data-test="confirm" @click="confirm">
            {{ submitting ? 'Encaissement...' : `Encaisser ${formatMoney(card.dueAmount)}` }}
          </button>
        </footer>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import OperatorLogo from '@/components/cash/OperatorLogo.vue'
import {
  DIRECT_METHOD_CHOICES,
  OPERATOR_CHOICES,
  buildDirectPayload,
  directPaymentHint,
  directPaymentRules,
  formatMoney,
} from '@/utils/cashDisplay'

const props = defineProps({
  card: { type: Object, default: null },
  cashierName: { type: String, default: '' },
  sessionTarget: {
    type: Object,
    default: () => ({ state: 'none', label: '', blocked: false, message: '' }),
  },
  submitting: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'confirm'])

const method = ref('cash')
const operator = ref(null)
const reference = ref('')
const receiptConfirmed = ref(false)
const cashGiven = ref(0)

watch(
  () => props.card,
  (card) => {
    if (!card) return
    method.value = 'cash'
    operator.value = null
    reference.value = ''
    receiptConfirmed.value = false
    cashGiven.value = Number(card.dueAmount) || 0
  },
  { immediate: true },
)

const due = computed(() => Number(props.card?.dueAmount) || 0)
const quickAmounts = computed(() => [5000, 10000, 20000].filter((amount) => amount > due.value))

const state = computed(() => ({
  method: method.value,
  operator: operator.value,
  reference: reference.value,
  receiptConfirmed: receiptConfirmed.value,
  cashGiven: cashGiven.value,
}))

const rules = computed(() => directPaymentRules(due.value, state.value))
const canConfirm = computed(() => rules.value.canConfirm && !(method.value === 'cash' && props.sessionTarget.blocked))
const hint = computed(() =>
  directPaymentHint(due.value, { ...state.value, sessionBlocked: props.sessionTarget.blocked }),
)

const confirm = () => {
  if (!canConfirm.value || props.submitting || !props.card) return
  emit('confirm', buildDirectPayload(due.value, state.value))
}
</script>

<style scoped>
.dp-overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px; background: rgba(15, 8, 24, 0.5); }
.dp-modal { width: 100%; max-width: 520px; max-height: 92vh; overflow-y: auto; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 20px; }
.dp-head { display: flex; align-items: flex-start; justify-content: space-between; padding: 18px 22px; border-bottom: 1px solid var(--border); }
.dp-eyebrow { margin: 0 0 2px; font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--text-muted); }
.dp-head h2 { margin: 0; font-family: var(--font-serif); font-size: 20px; }
.dp-close { border: 0; background: transparent; color: var(--text-muted); font-size: 18px; cursor: pointer; }
.dp-body { display: flex; flex-direction: column; gap: 14px; padding: 20px 22px; }
.dp-summary { display: flex; flex-direction: column; gap: 6px; padding: 14px; border-radius: 12px; background: var(--surface-2); border: 1px solid var(--border); font-size: 13px; }
.dp-row { display: flex; justify-content: space-between; }
.dp-row--due { padding-top: 8px; border-top: 1px solid var(--border); font-size: 15px; color: var(--brand-text); }
.dp-field { display: flex; flex-direction: column; gap: 6px; }
.dp-label { font-size: 12px; font-weight: 700; color: var(--text-muted); }
.dp-choices { display: grid; gap: 8px; }
.dp-choices--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.dp-choice { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px 8px; border-radius: 12px; font: inherit; font-size: 12px; text-align: center; cursor: pointer; background: var(--surface); color: var(--text); border: 1.5px solid var(--border); }
.dp-choice small { font-size: 10px; color: var(--text-muted); }
.dp-choice.active { border-color: var(--brand-text); background: var(--brand-soft); color: var(--brand-text); }
.dp-input { padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; font-size: 15px; font-weight: 700; }
.dp-quicks { display: flex; flex-wrap: wrap; gap: 6px; }
.dp-quick { padding: 5px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); color: var(--text); font-size: 11.5px; font-weight: 600; cursor: pointer; }
.dp-change { display: flex; justify-content: space-between; padding: 10px 14px; border-radius: 10px; font-size: 13px; background: color-mix(in srgb, var(--success) 10%, transparent); border: 1px solid color-mix(in srgb, var(--success) 30%, transparent); color: var(--success); }
.dp-check { display: flex; align-items: flex-start; gap: 8px; padding: 12px; border-radius: 10px; font-size: 12.5px; cursor: pointer; background: var(--surface-2); border: 1px solid var(--border); }
.dp-alert { margin: 0; padding: 10px 12px; border-radius: 10px; font-size: 12.5px; font-weight: 600; background: color-mix(in srgb, var(--danger) 10%, transparent); border: 1px solid color-mix(in srgb, var(--danger) 35%, transparent); color: var(--danger); }
.dp-ok { margin: 0; font-size: 12px; font-weight: 700; color: var(--success); }
.dp-info { margin: 0; padding: 10px 12px; border-radius: 10px; font-size: 12.5px; background: color-mix(in srgb, var(--gold) 12%, transparent); border: 1px solid color-mix(in srgb, var(--gold) 35%, transparent); color: var(--gold-text); }
.dp-hint { margin: 0; font-size: 12px; font-weight: 600; color: var(--gold-text); }
.dp-foot { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 22px 20px; border-top: 1px solid var(--border); }
.dp-btn { padding: 10px 16px; border-radius: 10px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.dp-btn--ghost { background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.dp-btn--primary { background: var(--brand-button); color: #fff; border: 0; }
.dp-btn:disabled { opacity: 0.5; cursor: not-allowed; }
/* ── Téléphone : plein écran ── */
@media (max-width: 720px) {
  .dp-overlay { padding: 0; place-items: stretch; }
  .dp-modal { max-width: none; max-height: 100vh; max-height: 100dvh; height: 100vh; height: 100dvh; border-radius: 0; border-width: 0; }
  .dp-head { padding: 14px; }
  .dp-close { min-width: 44px; min-height: 44px; }
  .dp-body { padding: 14px; }
  .dp-choices--3 { grid-template-columns: 1fr; }
  .dp-choice { min-height: 44px; }
  .dp-input { font-size: 16px; }
  .dp-quick { min-height: 44px; }
  .dp-foot { position: sticky; bottom: 0; flex-direction: column-reverse; gap: 8px; padding: 12px 14px; background: var(--surface); }
  .dp-btn { width: 100%; min-height: 44px; }
}
</style>
