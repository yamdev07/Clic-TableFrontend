<template>
  <Transition name="modal">
        <div v-if="order" class="cr-overlay" @click="$emit('close')">
      <div class="cr-modal" @click.stop>
        <!-- En-tête -->
        <div class="cr-header">
          <div class="cr-badge-row">
            <span class="cr-type-badge">
              {{ order.type === 'takeaway' || !order.table ? 'À EMPORTER' : 'SERVICE EN SALLE' }}
            </span>
            <span class="cr-order-num">#{{ order.order_number }}</span>
          </div>
          <div class="cr-title-row">
            <h2 class="cr-title">
              Demande d'encaissement · {{ order.table?.number ? `Table ${order.table.number}${order.table.space ? ' · ' + order.table.space : ''}` : 'Comptoir' }}
            </h2>
            <button type="button" class="cr-close" aria-label="Fermer" @click="$emit('close')">✕</button>
          </div>
        </div>

        <div class="cr-body">
          <!-- Encart Montant -->
          <div class="cr-amount-box">
            <div>
              <div class="cr-amount-label">MONTANT À ENCAISSER</div>
              <div class="cr-amount-value">{{ formatAmount(dueAmount) }}</div>
            </div>
            <div class="cr-amount-meta">
              <div class="cr-items-count">{{ itemsCount }} article(s)</div>
              <div class="cr-waiter-name">Serveur : {{ order.user?.name || currentUserName || 'Serveur' }}</div>
            </div>
          </div>

          <!-- Étape 1 : Moyen de paiement -->
          <div class="cr-step-label">1. SÉLECTIONNEZ LE MOYEN DE PAIEMENT DU CLIENT</div>
          <div class="cr-methods-grid">
            <button
              type="button"
              class="cr-method-card"
              :class="{ 'is-selected cr-method-card--cash': selectedMethod === 'cash' }"
              @click="selectMethod('cash')"
            >
              <span class="cr-method-icon cr-method-icon--cash">💵</span>
              <span class="cr-method-title">Espèces</span>
              <span class="cr-method-sub">Billets &amp; pièces</span>
            </button>

            <button
              type="button"
              class="cr-method-card"
              :class="{ 'is-selected cr-method-card--mm': selectedMethod === 'mobile_money' }"
              @click="selectMethod('mobile_money')"
            >
              <span class="cr-method-icon cr-method-icon--mm">📱</span>
              <span class="cr-method-title">Mobile Money</span>
              <span class="cr-method-sub">MTN, Moov, Celtiis</span>
            </button>

            <button
              type="button"
              class="cr-method-card"
              :class="{ 'is-selected cr-method-card--card': selectedMethod === 'card' }"
              @click="selectMethod('card')"
            >
              <span class="cr-method-icon cr-method-icon--card">💳</span>
              <span class="cr-method-title">Carte</span>
              <span class="cr-method-sub">Visa, Mastercard, TPE</span>
            </button>
          </div>

          <!-- Cas Espèces -->
          <div v-if="selectedMethod === 'cash'" class="cr-procedure-box cr-procedure-box--cash">
            <div class="cr-procedure-title">
              <span class="cr-check-circle">✓</span>
              <span>Procédure Espèces</span>
            </div>
            <ol class="cr-procedure-list">
              <li>Récupérez les billets/pièces auprès du client ({{ formatAmount(dueAmount) }}).</li>
              <li>Transmettez la demande à la caissière.</li>
              <li>Remettez les fonds à la caissière qui validera l'encaissement et éditera le ticket.</li>
            </ol>
          </div>

          <!-- Cas Mobile Money -->
          <template v-else-if="selectedMethod === 'mobile_money'">
            <div class="cr-step-label">2. RÉSEAU MOBILE MONEY CHOISI PAR LE CLIENT</div>
            <div class="cr-operators-grid">
              <button
                v-for="op in operators"
                :key="op.value"
                type="button"
                class="cr-operator-card"
                :class="{ 'is-selected': selectedOperator === op.value }"
                @click="selectedOperator = op.value"
              >
                <img
                  v-if="op.logo"
                  :src="op.logo"
                  :alt="op.label"
                  class="cr-operator-logo"
                />
                <span
                  v-else
                  class="cr-operator-badge"
                  :style="{ background: op.badgeBg, color: op.badgeColor }"
                >
                  {{ op.shortLabel }}
                </span>
                <span class="cr-operator-name">{{ op.label }}</span>
                <span v-if="selectedOperator === op.value" class="cr-operator-selected">✓ Sélectionné</span>
              </button>
            </div>

            <div class="cr-step-row">
              <span class="cr-step-label">
                3. NUMÉRO DE RÉCEPTION {{ activeOperatorMeta?.label?.toUpperCase() }} DU RESTAURANT
              </span>
              <span class="cr-step-hint">
                {{ activeNumberInfo ? '1 numéro(s) enregistré(s)' : 'Configuré à la transmission' }}
              </span>
            </div>

            <div v-if="activeNumberInfo" class="cr-phone-card">
              <div class="cr-phone-icon">📞</div>
              <div class="cr-phone-details">
                <div class="cr-phone-number">{{ activeNumberInfo.phone_number }}</div>
                <div class="cr-phone-beneficiary">
                  Bénéficiaire : <strong>{{ activeNumberInfo.beneficiary_name || 'Caisse Principale' }}</strong>
                </div>
              </div>
              <button type="button" class="cr-copy-btn" @click="copyPhone(activeNumberInfo.phone_number)">
                {{ copied ? 'Copié' : 'Copier' }}
              </button>
            </div>
            <div v-else class="cr-phone-card cr-phone-card--muted">
              <div class="cr-phone-details">
                <div class="cr-phone-beneficiary">
                  Le numéro actif {{ activeOperatorMeta?.label }} sera vérifié et rattaché à la demande lors de l'envoi.
                </div>
              </div>
            </div>
          </template>

          <!-- Cas Carte Bancaire (TPE) -->
          <div v-else-if="selectedMethod === 'card'" class="cr-procedure-box cr-procedure-box--card">
            <div class="cr-procedure-title">
              <span class="cr-card-mini-icon">💳</span>
              <span>Procédure Carte Bancaire (TPE)</span>
            </div>
            <ol class="cr-procedure-list">
              <li>Transmettez la demande d'encaissement par carte ({{ formatAmount(dueAmount) }}) à la caisse.</li>
              <li>Présentez le terminal TPE au client ou accompagnez-le au comptoir.</li>
              <li>La caissière confirmera la validation TPE et imprimera la facture certifiée.</li>
            </ol>
          </div>
        </div>

        <!-- Pied -->
        <div class="cr-footer">
          <button type="button" class="cr-btn-cancel" :disabled="submitting" @click="$emit('close')">
            Annuler
          </button>
          <button
            type="button"
            class="cr-btn-submit"
            :disabled="!canSubmit || submitting"
            @click="submit"
          >
            <span>{{ submitting ? 'Transmission...' : 'Transmettre la demande à la caisse' }}</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import mtnMomoLogo from '@/assets/images/operators/mtn-momo.png'
import moovMoneyLogo from '@/assets/images/operators/moov-money.png'
import celtiisCashLogo from '@/assets/images/operators/celtiis-cash.png'

const props = defineProps({
  order: { type: Object, default: null },
  currentUserName: { type: String, default: '' },
  submitting: { type: Boolean, default: false },
  paymentNumbers: { type: Array, default: () => [] },
})

const emit = defineEmits(['close', 'submit'])

const selectedMethod = ref('cash')
const selectedOperator = ref('mtn_momo')
const copied = ref(false)

const operators = [
  {
    value: 'mtn_momo',
    label: 'MTN MoMo',
    logo: mtnMomoLogo,
    shortLabel: 'MoMo',
    badgeBg: '#FEF08A',
    badgeColor: '#854D0E',
  },
  {
    value: 'moov_money',
    label: 'Moov Money',
    logo: moovMoneyLogo,
    shortLabel: 'Moov',
    badgeBg: '#FFEDD5',
    badgeColor: '#9A3412',
  },
  {
    value: 'celtiis_cash',
    label: 'Celtiis Cash',
    logo: celtiisCashLogo,
    shortLabel: 'Celtiis',
    badgeBg: '#DBEAFE',
    badgeColor: '#1E40AF',
  },
]

watch(
  () => props.order,
  (nextOrder) => {
    if (nextOrder) {
      selectedMethod.value = 'cash'
      selectedOperator.value = 'mtn_momo'
      copied.value = false
    }
  },
)

const dueAmount = computed(() => {
  if (!props.order) return 0
  return Number(props.order.due_amount ?? props.order.total ?? 0)
})

const itemsCount = computed(() => {
  const items = props.order?.items || []
  return items.reduce((sum, item) => sum + Number(item.quantity || 1), 0)
})

const activeOperatorMeta = computed(() =>
  operators.find((op) => op.value === selectedOperator.value) || operators[0],
)

const activeNumberInfo = computed(() =>
  props.paymentNumbers.find(
    (n) => n.operator === selectedOperator.value && (n.is_active === undefined || Boolean(n.is_active)),
  ) || null,
)

const canSubmit = computed(() => {
  if (!props.order) return false
  if (selectedMethod.value === 'mobile_money') {
    return Boolean(selectedOperator.value)
  }
  return true
})

const selectMethod = (method) => {
  selectedMethod.value = method
}

const formatAmount = (amount) => {
  const formatted = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(amount || 0))
  return `${formatted.replace(/\u202f/g, ' ')} F CFA`
}

const copyPhone = async (phone) => {
  if (!phone || typeof navigator === 'undefined' || !navigator.clipboard) return
  try {
    await navigator.clipboard.writeText(phone)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    copied.value = false
  }
}

const submit = () => {
  if (!canSubmit.value || props.submitting || !props.order) return
  emit('submit', {
    order_ids: [props.order.id],
    method: selectedMethod.value,
    operator: selectedMethod.value === 'mobile_money' ? selectedOperator.value : null,
  })
}
</script>

<style scoped>
.cr-overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px; background: rgba(15, 8, 24, 0.5); }
.cr-modal {
  width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto; background: var(--surface); color: var(--text);
  border: 1px solid var(--border); border-radius: 20px; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.25);
}
.cr-header { padding: 20px 24px 16px; background: rgba(245, 158, 11, 0.07); border-bottom: 1px solid var(--border); }
.cr-badge-row { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
.cr-type-badge { padding: 3px 8px; border-radius: 6px; background: rgba(245, 158, 11, 0.18); color: #b45309; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; }
.cr-order-num { font-size: 12px; font-weight: 600; color: var(--text-muted); }
.cr-title-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.cr-title { margin: 0; font-family: var(--font-serif); font-size: 22px; font-weight: 400; }
.cr-close { padding: 4px 8px; border: 0; border-radius: 8px; background: transparent; color: var(--text-muted); font-size: 18px; cursor: pointer; }
.cr-close:hover { background: var(--surface-2); color: var(--text); }
.cr-body { display: flex; flex-direction: column; gap: 16px; padding: 20px 24px; }
.cr-amount-box { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 18px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface-2); }
.cr-amount-label, .cr-step-label { font-size: 11px; font-weight: 700; letter-spacing: 0.05em; color: var(--text-muted); text-transform: uppercase; }
.cr-amount-value { margin-top: 2px; font-size: 28px; font-weight: 800; }
.cr-amount-meta { text-align: right; font-size: 12px; color: var(--text-muted); }
.cr-items-count { font-weight: 600; color: var(--text); }
.cr-step-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cr-step-hint { font-size: 11px; color: var(--text-muted); }
.cr-methods-grid, .cr-operators-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.cr-method-card, .cr-operator-card {
  display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 14px; border: 1.5px solid var(--border);
  border-radius: 14px; background: var(--surface); color: var(--text); text-align: left; cursor: pointer; transition: border-color 0.15s ease;
}
.cr-method-card:hover, .cr-operator-card:hover { border-color: var(--text-muted); }
.cr-method-card--cash.is-selected { border-color: var(--success); background: rgba(5, 150, 105, 0.08); }
.cr-method-card--mm.is-selected { border-color: var(--brand); background: var(--brand-soft); }
.cr-method-card--card.is-selected { border-color: #0ea5e9; background: rgba(14, 165, 233, 0.08); }
.cr-operator-card { align-items: center; text-align: center; }
.cr-operator-card.is-selected { border-color: #f59e0b; background: rgba(245, 158, 11, 0.08); }
.cr-method-icon { display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; margin-bottom: 4px; border-radius: 10px; font-size: 16px; }
.cr-method-icon--cash { background: rgba(5, 150, 105, 0.15); }
.cr-method-icon--mm { background: var(--brand-soft); }
.cr-method-icon--card { background: rgba(14, 165, 233, 0.15); }
.cr-method-title, .cr-operator-name { font-size: 14px; font-weight: 700; }
.cr-method-sub { font-size: 11px; color: var(--text-muted); }
.cr-operator-logo { width: 44px; height: 44px; border-radius: 10px; object-fit: contain; }
.cr-operator-badge { padding: 4px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; }
.cr-operator-selected { font-size: 11px; font-weight: 600; color: #b45309; }
.cr-procedure-box { padding: 16px; border-radius: 14px; }
.cr-procedure-box--cash { background: rgba(5, 150, 105, 0.08); border: 1px solid rgba(5, 150, 105, 0.3); }
.cr-procedure-box--card { background: rgba(14, 165, 233, 0.08); border: 1px solid rgba(14, 165, 233, 0.3); }
.cr-procedure-title { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 14px; font-weight: 700; }
.cr-procedure-box--cash .cr-procedure-title { color: var(--success); }
.cr-procedure-box--card .cr-procedure-title { color: #0369a1; }
.cr-procedure-list { margin: 0; padding-left: 18px; font-size: 13px; line-height: 1.55; color: var(--text-muted); }
.cr-phone-card { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border: 1.5px solid #f59e0b; border-radius: 14px; background: rgba(245, 158, 11, 0.08); }
.cr-phone-card--muted { border-color: var(--border); background: var(--surface-2); }
.cr-phone-icon { display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 10px; background: rgba(245, 158, 11, 0.18); }
.cr-phone-details { flex: 1; }
.cr-phone-number { font-size: 16px; font-weight: 800; }
.cr-phone-beneficiary { font-size: 12px; color: var(--text-muted); }
.cr-copy-btn { padding: 6px 12px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text); font-size: 12px; font-weight: 600; cursor: pointer; }
.cr-footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 24px 20px; border-top: 1px solid var(--border); }
.cr-btn-cancel { padding: 12px 20px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--text); font-size: 14px; font-weight: 600; cursor: pointer; }
.cr-btn-submit { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 12px 20px; border: 0; border-radius: 12px; background: var(--text); color: var(--surface); font-size: 14px; font-weight: 700; cursor: pointer; }
.cr-btn-submit:disabled { opacity: 0.55; cursor: not-allowed; }
@media (max-width: 600px) {
  .cr-methods-grid, .cr-operators-grid { grid-template-columns: 1fr; }
  .cr-footer { flex-direction: column-reverse; }
  .cr-btn-cancel, .cr-btn-submit { width: 100%; }
}
/* ── Téléphone : plein écran ── */
@media (max-width: 720px) {
  .cr-overlay { padding: 0; place-items: stretch; }
  .cr-modal { max-width: none; max-height: 100vh; max-height: 100dvh; height: 100vh; height: 100dvh; border-radius: 0; border-width: 0; }
  .cr-header { padding: 14px; }
  .cr-title { font-size: 18px; }
  .cr-close { min-width: 44px; min-height: 44px; }
  .cr-body { padding: 14px; }
  .cr-amount-box { flex-direction: column; align-items: flex-start; }
  .cr-amount-meta { text-align: left; }
  .cr-method-card, .cr-operator-card { min-height: 56px; }
  .cr-copy-btn { min-height: 44px; padding: 6px 16px; }
  .cr-footer { position: sticky; bottom: 0; padding: 12px 14px; background: var(--surface); }
  .cr-btn-cancel, .cr-btn-submit { min-height: 48px; }
}
/* ── Mode sombre : modale Demande d'encaissement en crème ── */
:global([data-theme="dark"] .cr-modal) {
  background: #F3EBDD;
  border-color: rgba(31, 61, 43, 0.18);
  color: #1F3D2B;
}
:global([data-theme="dark"] .cr-modal .cr-header) {
  background: #EDE3D1;
  border-bottom-color: rgba(31, 61, 43, 0.14);
}
:global([data-theme="dark"] .cr-modal .cr-footer) {
  background: #F3EBDD;
  border-top-color: rgba(31, 61, 43, 0.14);
}
:global([data-theme="dark"] .cr-modal .cr-title),
:global([data-theme="dark"] .cr-modal .cr-amount-value),
:global([data-theme="dark"] .cr-modal .cr-items-count),
:global([data-theme="dark"] .cr-modal .cr-method-title),
:global([data-theme="dark"] .cr-modal .cr-operator-name),
:global([data-theme="dark"] .cr-modal .cr-phone-number) {
  color: #1F3D2B;
}
:global([data-theme="dark"] .cr-modal .cr-order-num),
:global([data-theme="dark"] .cr-modal .cr-amount-label),
:global([data-theme="dark"] .cr-modal .cr-step-label),
:global([data-theme="dark"] .cr-modal .cr-step-hint),
:global([data-theme="dark"] .cr-modal .cr-amount-meta),
:global([data-theme="dark"] .cr-modal .cr-method-sub),
:global([data-theme="dark"] .cr-modal .cr-procedure-list),
:global([data-theme="dark"] .cr-modal .cr-phone-beneficiary),
:global([data-theme="dark"] .cr-modal .cr-close) {
  color: #5C665F;
}
:global([data-theme="dark"] .cr-modal .cr-close:hover) {
  background: rgba(31, 61, 43, 0.08);
  color: #1F3D2B;
}
:global([data-theme="dark"] .cr-modal .cr-amount-box),
:global([data-theme="dark"] .cr-modal .cr-phone-card--muted) {
  background: #FAF6EE;
  border-color: rgba(31, 61, 43, 0.16);
}
:global([data-theme="dark"] .cr-modal .cr-method-card),
:global([data-theme="dark"] .cr-modal .cr-operator-card),
:global([data-theme="dark"] .cr-modal .cr-copy-btn),
:global([data-theme="dark"] .cr-modal .cr-btn-cancel) {
  background: #FAF6EE;
  border-color: rgba(31, 61, 43, 0.18);
  color: #1F3D2B;
}
:global([data-theme="dark"] .cr-modal .cr-method-card--cash.is-selected) {
  border-color: var(--success);
  background: rgba(5, 150, 105, 0.14);
}
:global([data-theme="dark"] .cr-modal .cr-method-card--mm.is-selected) {
  border-color: var(--brand);
  background: rgba(21, 128, 61, 0.14);
}
:global([data-theme="dark"] .cr-modal .cr-method-card--card.is-selected) {
  border-color: #0ea5e9;
  background: rgba(14, 165, 233, 0.14);
}
:global([data-theme="dark"] .cr-modal .cr-operator-card.is-selected) {
  border-color: #f59e0b;
  background: rgba(245, 158, 11, 0.14);
}
:global([data-theme="dark"] .cr-modal .cr-btn-submit) {
  background: #1F3D2B;
  color: #F3EBDD;
}
</style>
