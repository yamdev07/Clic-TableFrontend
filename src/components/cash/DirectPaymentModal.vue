<template>
  <Transition name="modal">
    <div v-if="order" class="dp-overlay" @click="$emit('close')">
      <div class="dp-modal" role="dialog" aria-modal="true" @click.stop>
        <header class="dp-head">
          <div>
            <p class="dp-eyebrow">Encaissement direct</p>
            <h2>Commande #{{ order.order_number }}</h2>
          </div>
          <button type="button" class="dp-close" aria-label="Fermer" @click="$emit('close')">✕</button>
        </header>

        <div class="dp-body">
          <div class="dp-summary">
            <div class="dp-row">
              <span>Emplacement</span>
              <strong>{{ placeLabel }}</strong>
            </div>
            <div class="dp-row">
              <span>Total TTC</span>
              <strong>{{ formatMoney(order.total) }}</strong>
            </div>
            <div class="dp-row">
              <span>Déjà payé</span>
              <span>{{ formatMoney(order.paid_amount || 0) }}</span>
            </div>
            <div class="dp-row dp-row--due">
              <span>Reste à payer</span>
              <strong>{{ formatMoney(dueAmount) }}</strong>
            </div>
          </div>

          <div class="dp-field">
            <span class="dp-label">Mode de paiement</span>
            <div class="dp-methods">
              <button
                type="button"
                class="dp-method-btn"
                :class="{ active: method === 'cash' }"
                @click="method = 'cash'"
              >
                💵 Espèces
              </button>
              <button
                type="button"
                class="dp-method-btn"
                :class="{ active: method === 'mobile_money' }"
                @click="method = 'mobile_money'"
              >
                📱 Mobile Money
              </button>
            </div>
          </div>

          <div v-if="method === 'mobile_money'" class="dp-field">
            <span class="dp-label">Opérateur Mobile Money *</span>
            <div class="dp-ops">
              <button
                v-for="op in operators"
                :key="op.value"
                type="button"
                class="dp-op-btn"
                :class="{ active: operator === op.value }"
                @click="operator = op.value"
              >
                {{ op.label }}
              </button>
            </div>
          </div>

          <div class="dp-field">
            <label for="dp-amount" class="dp-label">Montant à encaisser (F CFA) *</label>
            <input
              id="dp-amount"
              v-model.number="amount"
              type="number"
              min="1"
              :max="method === 'mobile_money' ? dueAmount : undefined"
              step="100"
              class="dp-input"
            />
            <div class="dp-quicks">
              <button type="button" class="dp-quick" @click="amount = dueAmount">Montant exact</button>
              <button type="button" class="dp-quick" @click="amount = Math.ceil(dueAmount / 500) * 500">
                Arrondir 500
              </button>
              <button type="button" class="dp-quick" @click="amount = Math.ceil(dueAmount / 1000) * 1000">
                Arrondir 1000
              </button>
            </div>
          </div>

          <template v-if="method === 'cash'">
            <div class="dp-field">
              <label for="dp-cash-given" class="dp-label">Reçu du client (optionnel)</label>
              <input
                id="dp-cash-given"
                v-model.number="cashGiven"
                type="number"
                min="0"
                step="500"
                :placeholder="String(amount || dueAmount)"
                class="dp-input"
              />
              <div class="dp-quicks">
                <button type="button" class="dp-quick" @click="cashGiven = amount">Exact</button>
                <button type="button" class="dp-quick" @click="cashGiven = Math.ceil(amount / 1000) * 1000">
                  +1 000
                </button>
                <button type="button" class="dp-quick" @click="cashGiven = Math.ceil(amount / 5000) * 5000">
                  +5 000
                </button>
              </div>
            </div>

            <div v-if="changeAmount > 0" class="dp-change">
              <span>Monnaie à rendre</span>
              <strong>{{ formatMoney(changeAmount) }}</strong>
            </div>
          </template>

          <div v-if="method === 'mobile_money'" class="dp-field">
            <label for="dp-ref" class="dp-label">Référence transaction Mobile Money *</label>
            <input
              id="dp-ref"
              v-model.trim="reference"
              type="text"
              placeholder="Ex: TX-MOMO-123456"
              class="dp-input"
            />
          </div>

          <label class="dp-check">
            <input v-model="receiptConfirmed" type="checkbox" />
            <span>Je confirme avoir bien reçu le paiement du client.</span>
          </label>
        </div>

        <footer class="dp-foot">
          <button type="button" class="dp-btn dp-btn--ghost" :disabled="submitting" @click="$emit('close')">
            Annuler
          </button>
          <button
            type="button"
            class="dp-btn dp-btn--primary"
            :disabled="!canSubmit || submitting"
            @click="submit"
          >
            {{ submitting ? 'Encaissement...' : `Encaisser ${formatMoney(recordedAmount)}` }}
          </button>
        </footer>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  order: { type: Object, default: null },
  submitting: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'submit'])

const operators = [
  { value: 'mtn_momo', label: 'MTN MoMo' },
  { value: 'moov_money', label: 'Moov Money' },
  { value: 'celtiis_cash', label: 'Celtiis Cash' },
]

const method = ref('cash')
const operator = ref('mtn_momo')
const amount = ref(0)
const cashGiven = ref(null)
const reference = ref('')
const receiptConfirmed = ref(true)

const dueAmount = computed(() => Math.max(0, Number(props.order?.due_amount ?? props.order?.total ?? 0)))

watch(
  () => props.order,
  (nextOrder) => {
    if (nextOrder) {
      const due = Math.max(0, Number(nextOrder.due_amount ?? nextOrder.total ?? 0))
      method.value = 'cash'
      operator.value = 'mtn_momo'
      amount.value = due
      cashGiven.value = due
      reference.value = ''
      receiptConfirmed.value = true
    }
  },
  { immediate: true },
)

const placeLabel = computed(() =>
  props.order?.table?.number ? `Table ${props.order.table.number}` : 'Comptoir / À emporter',
)

const recordedAmount = computed(() => {
  const raw = Number(amount.value || 0)
  if (raw <= 0) return 0
  return Math.min(raw, dueAmount.value)
})

const changeAmount = computed(() => {
  if (method.value !== 'cash') return 0
  const given = Number(cashGiven.value || 0)
  const paid = Number(amount.value || 0)
  return given > paid && paid > 0 ? given - paid : 0
})

const canSubmit = computed(() => {
  if (!props.order || !receiptConfirmed.value) return false
  if (Number(amount.value || 0) <= 0) return false
  if (method.value === 'mobile_money') {
    if (!operator.value || !reference.value.trim()) return false
    if (Number(amount.value) > dueAmount.value) return false
  }
  return true
})

const formatMoney = (val) => {
  const formatted = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(val || 0))
  return `${formatted.replace(/\u202f/g, ' ')} F CFA`
}

const submit = () => {
  if (!canSubmit.value || props.submitting || !props.order) return
  const isMm = method.value === 'mobile_money'
  emit('submit', {
    amount: Number(amount.value),
    method: method.value,
    operator: isMm ? operator.value : null,
    reference: isMm ? reference.value.trim() : reference.value.trim() || null,
    cash_given: method.value === 'cash' && Number(cashGiven.value || 0) > 0 ? Number(cashGiven.value) : null,
    receipt_confirmed: true,
  })
}
</script>

<style scoped>
.dp-overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px; background: rgba(15, 8, 24, 0.5); }
.dp-modal { width: 100%; max-width: 500px; max-height: 90vh; overflow-y: auto; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 18px; }
.dp-head { display: flex; align-items: flex-start; justify-content: space-between; padding: 18px 22px; border-bottom: 1px solid var(--border); }
.dp-eyebrow { margin: 0 0 2px; font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--text-muted); }
.dp-head h2 { margin: 0; font-size: 20px; }
.dp-close { border: 0; background: transparent; color: var(--text-muted); font-size: 18px; cursor: pointer; }
.dp-body { display: flex; flex-direction: column; gap: 14px; padding: 20px 22px; }
.dp-summary { display: flex; flex-direction: column; gap: 6px; padding: 14px; border-radius: 12px; background: var(--surface-2); border: 1px solid var(--border); font-size: 13px; }
.dp-row { display: flex; justify-content: space-between; align-items: center; }
.dp-row--due { padding-top: 8px; border-top: 1px solid var(--border); font-size: 15px; color: var(--brand-text, #6d28d9); }
.dp-field { display: flex; flex-direction: column; gap: 6px; }
.dp-label { font-size: 12px; font-weight: 700; color: var(--text-muted); }
.dp-methods, .dp-ops { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.dp-ops { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.dp-method-btn, .dp-op-btn { padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
.dp-method-btn.active, .dp-op-btn.active { border-color: var(--brand, #6d28d9); background: var(--brand-soft, rgba(109, 40, 217, 0.1)); color: var(--brand-text, #6d28d9); }
.dp-input { padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; font-size: 15px; font-weight: 700; }
.dp-quicks { display: flex; flex-wrap: wrap; gap: 6px; }
.dp-quick { padding: 5px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); color: var(--text); font-size: 11.5px; font-weight: 600; cursor: pointer; }
.dp-change { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; border-radius: 10px; background: rgba(5, 150, 105, 0.1); border: 1px solid rgba(5, 150, 105, 0.3); color: #047857; font-size: 13px; }
.dp-check { display: flex; align-items: flex-start; gap: 8px; font-size: 13px; cursor: pointer; }
.dp-foot { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 22px; border-top: 1px solid var(--border); }
.dp-btn { padding: 10px 16px; border-radius: 10px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.dp-btn--ghost { background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.dp-btn--primary { background: var(--brand-button, #6d28d9); color: #fff; border: 0; }
.dp-btn:disabled { opacity: 0.55; cursor: not-allowed; }
</style>
