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
            <h2>Encaissement · {{ placeLabel }}</h2>
          </div>
          <button type="button" class="vc-close" aria-label="Fermer" @click="$emit('close')">✕</button>
        </header>

        <div class="vc-body">
          <div class="vc-hero">
            <div>
              <span class="vc-hero-label">MONTANT À ENCAISSER</span>
              <strong class="vc-hero-amount">{{ formatMoney(totalAmount) }}</strong>
            </div>
            <div class="vc-hero-meta">
              <div>Table : <strong>{{ requestItem.table?.number ? `#${requestItem.table.number}` : 'Comptoir' }}</strong></div>
              <div>Serveur demandeur : <strong>{{ requestItem.requester?.name || 'Serveur' }}</strong></div>
              <div>Caissière : <strong class="vc-gold">{{ cashierName }}</strong></div>
            </div>
          </div>

          <div>
            <div class="vc-sec-label">MODE DE PAIEMENT DEMANDÉ PAR LE SERVEUR</div>
            <div class="vc-modes">
              <div class="vc-mode-card" :class="{ 'is-mm': method === 'mobile_money' }">
                <strong>Mobile Money</strong>
                <span>MTN, Moov, Celtiis</span>
              </div>
              <div class="vc-mode-card" :class="{ 'is-cash': method === 'cash' }">
                <strong>Espèces</strong>
                <span>Main propre</span>
              </div>
            </div>
          </div>

          <!-- Bloc Mobile Money -->
          <div v-if="method === 'mobile_money'" class="vc-panel vc-panel--mm">
            <div class="vc-panel-top">
              <div>
                <span class="vc-mini-label">RÉSEAU UTILISÉ</span>
                <strong class="vc-op-name">{{ operatorLabel }}</strong>
              </div>
              <div v-if="requestItem.phone_number" class="vc-right">
                <span class="vc-mini-label">Numéro réception :</span>
                <strong class="vc-mono">{{ requestItem.phone_number }}</strong>
              </div>
            </div>

            <label class="vc-check-box">
              <input v-model="receiptConfirmed" type="checkbox" />
              <span>
                <strong>1. Vérification téléphone caisse :</strong> Je confirme avoir consulté le téléphone de
                caisse et reçu la notification de crédit de <strong>{{ formatMoney(totalAmount) }}</strong>.
              </span>
            </label>

            <div class="vc-field">
              <div class="vc-field-head">
                <label for="vc-ref"># 2. Référence de la transaction (ID / Réf. MoMo) *</label>
                <span class="vc-req">OBLIGATOIRE</span>
              </div>
              <input
                id="vc-ref"
                v-model.trim="reference"
                type="text"
                placeholder="EX: MOM-20261030-89124 OU TXN-492019"
                class="vc-input"
              />
              <span class="vc-note">Référence obligatoire pour valider un encaissement Mobile Money.</span>
            </div>
          </div>

          <!-- Bloc Espèces -->
          <div v-else class="vc-panel vc-panel--cash">
            <div class="vc-panel-top">
              <strong>Vérification des espèces &amp; rendu de monnaie</strong>
              <span v-if="activeRegisterName" class="vc-reg-pill">{{ activeRegisterName }}</span>
            </div>

            <div class="vc-field">
              <label for="vc-cash-given">Montant en espèces reçu du serveur (F CFA)</label>
              <input
                id="vc-cash-given"
                v-model.number="cashGiven"
                type="number"
                :min="totalAmount"
                step="100"
                class="vc-input vc-input--lg"
              />
              <div class="vc-quicks">
                <button type="button" class="vc-quick" @click="cashGiven = totalAmount">Montant exact</button>
                <button type="button" class="vc-quick" @click="cashGiven = 5000">5 000 F CFA</button>
                <button type="button" class="vc-quick" @click="cashGiven = 10000">10 000 F CFA</button>
                <button type="button" class="vc-quick" @click="cashGiven = 20000">20 000 F CFA</button>
              </div>
            </div>

            <div class="vc-change-row">
              <span>Rendu monnaie à restituer :</span>
              <strong>{{ formatMoney(changeAmount) }}</strong>
            </div>
          </div>
        </div>

        <footer class="vc-foot">
          <button type="button" class="vc-btn vc-btn--ghost" :disabled="submitting" @click="$emit('close')">
            Annuler
          </button>
          <button
            type="button"
            class="vc-btn vc-btn--primary"
            :disabled="!canConfirm || submitting"
            @click="confirm"
          >
            {{ submitting ? 'Validation...' : `✓ Confirmer l'encaissement (${formatMoney(totalAmount)})` }}
          </button>
        </footer>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  requestItem: { type: Object, default: null },
  cashierName: { type: String, default: '' },
  activeRegisterName: { type: String, default: '' },
  submitting: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'confirm'])

const reference = ref('')
const receiptConfirmed = ref(false)
const cashGiven = ref(0)

const OPERATOR_LABELS = {
  mtn_momo: 'MTN MoMo',
  moov_money: 'Moov Money',
  celtiis_cash: 'Celtiis Cash',
}

const method = computed(() => props.requestItem?.method || 'cash')
const totalAmount = computed(() => Number(props.requestItem?.total_amount || 0))
const isCash = computed(() => method.value === 'cash')

watch(
  () => props.requestItem,
  (item) => {
    if (item) {
      reference.value = ''
      receiptConfirmed.value = item.method === 'cash'
      cashGiven.value = Number(item.total_amount || 0)
    }
  },
  { immediate: true },
)

const operatorLabel = computed(
  () => OPERATOR_LABELS[props.requestItem?.operator] || props.requestItem?.operator || 'Mobile Money',
)

const placeLabel = computed(() =>
  props.requestItem?.table?.number ? `Table ${props.requestItem.table.number}` : 'Comptoir',
)

const ordersLabel = computed(() => {
  const list = props.requestItem?.orders || []
  return list.length ? list.map((o) => `#${o.order_number}`).join(', ') : ''
})

const changeAmount = computed(() => {
  if (!isCash.value) return 0
  const given = Number(cashGiven.value || 0)
  return given > totalAmount.value ? given - totalAmount.value : 0
})

const canConfirm = computed(() => {
  if (!props.requestItem) return false
  if (isCash.value) return Number(cashGiven.value || 0) >= totalAmount.value
  return receiptConfirmed.value && reference.value.trim().length > 0
})

const formatMoney = (val) => {
  const formatted = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(val || 0))
  return `${formatted.replace(/\u202f/g, ' ')} F CFA`
}

const confirm = () => {
  if (!canConfirm.value || props.submitting || !props.requestItem) return
  emit('confirm', {
    receipt_confirmed: true,
    reference: isCash.value ? null : reference.value.trim(),
  })
}
</script>

<style scoped>
.vc-overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px; background: rgba(15, 8, 24, 0.5); }
.vc-modal { width: 100%; max-width: 580px; max-height: 92vh; overflow-y: auto; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 20px; }
.vc-head { display: flex; justify-content: space-between; align-items: flex-start; padding: 20px 24px 12px; }
.vc-head-top { display: flex; align-items: center; gap: 10px; margin-bottom: 4px; }
.vc-tag { padding: 3px 8px; border-radius: 6px; background: #fef3c7; color: #b45309; font-size: 10.5px; font-weight: 800; }
.vc-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: var(--text-muted); }
.vc-head h2 { margin: 0; font-size: 21px; }
.vc-close { border: 0; background: transparent; color: var(--text-muted); font-size: 18px; cursor: pointer; }
.vc-body { display: flex; flex-direction: column; gap: 16px; padding: 10px 24px 18px; }
.vc-hero { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 18px 20px; border-radius: 16px; background: #1c140d; color: #fff; }
.vc-hero-label { display: block; font-size: 11px; color: #d6c7b2; font-weight: 700; }
.vc-hero-amount { font-size: 30px; font-weight: 800; }
.vc-hero-meta { text-align: right; font-size: 12px; color: #d6c7b2; display: flex; flex-direction: column; gap: 3px; }
.vc-gold { color: #fbbf24; }
.vc-sec-label { font-size: 11px; font-weight: 700; color: var(--text-muted); margin-bottom: 8px; }
.vc-modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.vc-mode-card { display: flex; flex-direction: column; gap: 2px; padding: 12px; border-radius: 12px; border: 1.5px solid var(--border); opacity: 0.55; font-size: 13px; }
.vc-mode-card span { font-size: 11px; color: var(--text-muted); }
.vc-mode-card.is-mm { opacity: 1; border-color: #9333ea; background: rgba(147, 51, 234, 0.06); }
.vc-mode-card.is-cash { opacity: 1; border-color: #10b981; background: rgba(16, 185, 129, 0.06); }
.vc-panel { display: flex; flex-direction: column; gap: 12px; padding: 16px; border-radius: 14px; border: 1px solid; }
.vc-panel--mm { background: rgba(254, 243, 199, 0.35); border-color: #fcd34d; }
.vc-panel--cash { background: rgba(209, 250, 229, 0.4); border-color: #6ee7b7; }
.vc-panel-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.vc-mini-label { display: block; font-size: 10.5px; font-weight: 700; color: #b45309; }
.vc-op-name { font-size: 16px; }
.vc-right { text-align: right; }
.vc-reg-pill { padding: 3px 10px; border-radius: 99px; background: #fff; border: 1px solid #6ee7b7; color: #047857; font-size: 11.5px; font-weight: 700; }
.vc-check-box { display: flex; align-items: flex-start; gap: 10px; padding: 12px; border-radius: 10px; background: var(--surface); border: 1px solid var(--border); font-size: 12.5px; cursor: pointer; }
.vc-field { display: flex; flex-direction: column; gap: 6px; font-size: 12.5px; font-weight: 700; }
.vc-field-head { display: flex; justify-content: space-between; align-items: center; }
.vc-req { font-size: 10.5px; font-weight: 800; color: #dc2626; }
.vc-input { padding: 11px 12px; border: 1.5px solid #f59e0b; border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; font-size: 13.5px; }
.vc-input--lg { font-size: 17px; font-weight: 800; border-color: #10b981; }
.vc-note { font-size: 11px; font-weight: 400; color: var(--text-muted); }
.vc-quicks { display: flex; flex-wrap: wrap; gap: 8px; }
.vc-quick { padding: 6px 10px; border-radius: 8px; border: 1px solid #a7f3d0; background: #ecfdf5; color: #047857; font-size: 12px; font-weight: 700; cursor: pointer; }
.vc-change-row { display: flex; justify-content: space-between; align-items: center; padding-top: 10px; border-top: 1px solid #a7f3d0; color: #047857; font-size: 14px; }
.vc-foot { display: flex; justify-content: space-between; align-items: center; padding: 14px 24px 20px; border-top: 1px solid var(--border); }
.vc-btn { padding: 11px 18px; border-radius: 12px; font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; }
.vc-btn--ghost { background: transparent; border: 0; color: var(--text); }
.vc-btn--primary { background: #1e162b; color: #fff; border: 0; }
.vc-btn:disabled { opacity: 0.45; cursor: not-allowed; }
</style>
