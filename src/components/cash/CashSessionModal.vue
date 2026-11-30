<template>
  <Transition name="modal">
    <div v-if="open" class="cs-overlay" @click="$emit('close')">
      <div class="cs-modal" role="dialog" aria-modal="true" @click.stop>
        <header class="cs-head">
          <div>
            <p class="cs-eyebrow">Fond de caisse &amp; Session</p>
            <h2>{{ activeSession ? 'Session de caisse ouverte' : 'Ouvrir une session de caisse' }}</h2>
          </div>
          <button type="button" class="cs-close" aria-label="Fermer" @click="$emit('close')">✕</button>
        </header>

        <div class="cs-body">
          <!-- Aucune session ouverte : ouverture -->
          <template v-if="!activeSession">
            <div v-if="!availableRegisters.length" class="cs-warn">
              Aucune caisse active disponible pour ouvrir une session.
            </div>

            <template v-else>
              <div class="cs-field">
                <label for="cs-reg" class="cs-label">Caisse *</label>
                <select id="cs-reg" v-model="selectedRegisterId" class="cs-input">
                  <option v-for="reg in availableRegisters" :key="reg.id" :value="reg.id">
                    {{ reg.name }}
                  </option>
                </select>
              </div>

              <div class="cs-field">
                <label for="cs-open-bal" class="cs-label">Fond de caisse initial (F CFA) *</label>
                <input
                  id="cs-open-bal"
                  v-model.number="openingBalance"
                  type="number"
                  min="0"
                  step="500"
                  class="cs-input"
                />
              </div>

              <button
                type="button"
                class="cs-btn cs-btn--primary cs-btn--full"
                :disabled="submitting || !selectedRegisterId || Number(openingBalance) < 0"
                @click="submitOpen"
              >
                {{ submitting ? 'Ouverture...' : 'Ouvrir la session' }}
              </button>
            </template>
          </template>

          <!-- Session ouverte : résumé, mouvement et clôture -->
          <template v-else>
            <div class="cs-summary">
              <div class="cs-row">
                <span>Caisse</span>
                <strong>{{ report?.cash_register?.name || activeSession.cash_register?.name || 'Caisse' }}</strong>
              </div>
              <div class="cs-row">
                <span>Fond initial</span>
                <strong>{{ formatMoney(report?.opening_balance ?? activeSession.opening_balance) }}</strong>
              </div>
              <div class="cs-row">
                <span>Espèces encaissées</span>
                <strong>{{ formatMoney(report?.cash_collected ?? 0) }}</strong>
              </div>
              <div class="cs-row">
                <span>Apports (+) / Retraits (-)</span>
                <span>
                  +{{ formatMoney(report?.movements_in ?? 0) }} / -{{ formatMoney(report?.movements_out ?? 0) }}
                </span>
              </div>
              <div class="cs-row cs-row--highlight">
                <span>Solde théorique attendu</span>
                <strong>{{ formatMoney(expectedBalance) }}</strong>
              </div>
            </div>

            <!-- Mouvement d'entrée / sortie -->
            <div class="cs-box">
              <h3>Nouveau mouvement de caisse</h3>
              <div class="cs-grid-2">
                <div class="cs-field">
                  <label for="cs-mov-type" class="cs-label">Type</label>
                  <select id="cs-mov-type" v-model="movementType" class="cs-input">
                    <option value="in">Apport (+)</option>
                    <option value="out">Retrait (-)</option>
                  </select>
                </div>
                <div class="cs-field">
                  <label for="cs-mov-amt" class="cs-label">Montant (F CFA) *</label>
                  <input
                    id="cs-mov-amt"
                    v-model.number="movementAmount"
                    type="number"
                    min="1"
                    step="100"
                    class="cs-input"
                  />
                </div>
              </div>
              <div class="cs-field">
                <label for="cs-mov-reason" class="cs-label">Motif *</label>
                <input
                  id="cs-mov-reason"
                  v-model.trim="movementReason"
                  type="text"
                  placeholder="Ex: Appoint monnaie, achat urgent..."
                  class="cs-input"
                />
              </div>
              <button
                type="button"
                class="cs-btn cs-btn--ghost"
                :disabled="submitting || Number(movementAmount) <= 0 || !movementReason"
                @click="submitMovement"
              >
                Enregistrer le mouvement
              </button>

              <div v-if="movements.length" class="cs-mov-list">
                <div v-for="m in movements" :key="m.id" class="cs-mov-item">
                  <span>
                    <strong>{{ m.type === 'in' ? '+' : '-' }}{{ formatMoney(m.amount) }}</strong>
                    · {{ m.reason }}
                  </span>
                  <span class="cs-muted">{{ m.creator?.name || '' }}</span>
                </div>
              </div>
            </div>

            <!-- Clôture de session -->
            <div class="cs-box cs-box--close">
              <h3>Clôturer la session</h3>
              <div class="cs-field">
                <label for="cs-close-bal" class="cs-label">Montant compté en caisse (F CFA) *</label>
                <input
                  id="cs-close-bal"
                  v-model.number="closingBalance"
                  type="number"
                  min="0"
                  step="100"
                  class="cs-input"
                />
              </div>
              <div class="cs-row">
                <span>Écart constaté</span>
                <strong :class="diffAmount === 0 ? 'cs-ok' : 'cs-warn-text'">
                  {{ diffAmount > 0 ? `+${formatMoney(diffAmount)}` : formatMoney(diffAmount) }}
                </strong>
              </div>
              <button
                type="button"
                class="cs-btn cs-btn--danger cs-btn--full"
                :disabled="submitting || closingBalance === null || Number(closingBalance) < 0"
                @click="submitClose"
              >
                {{ submitting ? 'Clôture...' : 'Clôturer la session' }}
              </button>
            </div>
          </template>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  registers: { type: Array, default: () => [] },
  activeSession: { type: Object, default: null },
  report: { type: Object, default: null },
  movements: { type: Array, default: () => [] },
  submitting: { type: Boolean, default: false },
})

const DENOMINATIONS = [10000, 5000, 2000, 1000, 500, 200, 100, 50, 25]
const newRegisterName = ref("")
const showDenominations = ref(false)
const denomCounts = reactive(Object.fromEntries(DENOMINATIONS.map((d) => [d, 0])))
const applyDenoms = () => {
  closingBalance.value = DENOMINATIONS.reduce((sum, d) => sum + d * Math.max(0, Number(denomCounts[d] || 0)), 0)
}
const submitCreateRegister = () => {
  if (!newRegisterName.value || props.submitting) return
  emit("create-register", { name: newRegisterName.value })
  newRegisterName.value = ""
}
const emit = defineEmits(["create-register",'close', 'open-session', 'add-movement', 'close-session'])

const selectedRegisterId = ref('')
const openingBalance = ref(0)
const movementType = ref('in')
const movementAmount = ref(0)
const movementReason = ref('')
const closingBalance = ref(0)

const availableRegisters = computed(() =>
  props.registers.filter((r) => r.is_active !== false && !r.open_session),
)

const expectedBalance = computed(() => {
  if (props.report?.expected_balance !== undefined && props.report?.expected_balance !== null) {
    return Number(props.report.expected_balance)
  }
  const open = Number(props.activeSession?.opening_balance || 0)
  const cash = Number(props.report?.cash_collected || 0)
  const movIn = Number(props.report?.movements_in || 0)
  const movOut = Number(props.report?.movements_out || 0)
  return open + cash + movIn - movOut
})

const diffAmount = computed(() => Number(closingBalance.value || 0) - expectedBalance.value)

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    selectedRegisterId.value = availableRegisters.value[0]?.id || ''
    openingBalance.value = 0
    movementType.value = 'in'
    movementAmount.value = 0
    movementReason.value = ''
    closingBalance.value = expectedBalance.value
  },
)

watch(expectedBalance, (val) => {
  if (props.open && props.activeSession) {
    closingBalance.value = val
  }
})

const formatMoney = (val) => {
  const formatted = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(val || 0))
  return `${formatted.replace(/\u202f/g, ' ')} F CFA`
}

const submitOpen = () => {
  if (!selectedRegisterId.value || props.submitting) return
  emit('open-session', {
    cash_register_id: selectedRegisterId.value,
    opening_balance: Number(openingBalance.value || 0),
  })
}

const submitMovement = () => {
  if (!props.activeSession?.id || props.submitting) return
  emit('add-movement', props.activeSession.id, {
    type: movementType.value,
    amount: Number(movementAmount.value),
    reason: movementReason.value.trim(),
  })
  movementAmount.value = 0
  movementReason.value = ''
}

const submitClose = () => {
  if (!props.activeSession?.id || props.submitting) return
  emit('close-session', props.activeSession.id, {
    closing_balance: Number(closingBalance.value || 0),
  })
}
</script>

<style scoped>
.cs-overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px; background: rgba(15, 8, 24, 0.5); }
.cs-modal { width: 100%; max-width: 540px; max-height: 90vh; overflow-y: auto; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 18px; }
.cs-head { display: flex; justify-content: space-between; align-items: flex-start; padding: 18px 22px; border-bottom: 1px solid var(--border); }
.cs-eyebrow { margin: 0 0 2px; font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--text-muted); }
.cs-head h2 { margin: 0; font-size: 19px; }
.cs-close { border: 0; background: transparent; color: var(--text-muted); font-size: 18px; cursor: pointer; }
.cs-body { display: flex; flex-direction: column; gap: 14px; padding: 20px 22px; }
.cs-summary, .cs-box { display: flex; flex-direction: column; gap: 8px; padding: 14px; border-radius: 12px; background: var(--surface-2); border: 1px solid var(--border); }
.cs-box h3 { margin: 0; font-size: 14px; }
.cs-row { display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
.cs-row--highlight { padding-top: 8px; border-top: 1px solid var(--border); font-size: 15px; color: var(--brand-text, #6d28d9); }
.cs-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.cs-field { display: flex; flex-direction: column; gap: 5px; }
.cs-label { font-size: 12px; font-weight: 700; color: var(--text-muted); }
.cs-input { padding: 9px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; font-size: 13.5px; }
.cs-mov-list { display: flex; flex-direction: column; gap: 6px; margin-top: 4px; }
.cs-mov-item { display: flex; justify-content: space-between; font-size: 12px; padding: 6px 8px; border-radius: 8px; background: var(--surface); border: 1px solid var(--border); }
.cs-btn { padding: 10px 14px; border-radius: 10px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.cs-btn--full { width: 100%; }
.cs-btn--primary { background: var(--brand-button, #6d28d9); color: #fff; border: 0; }
.cs-btn--ghost { background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.cs-btn--danger { background: #dc2626; color: #fff; border: 0; }
.cs-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.cs-warn { padding: 12px; border-radius: 10px; background: rgba(245, 158, 11, 0.14); color: #b45309; font-size: 13px; }
.cs-muted { color: var(--text-muted); font-size: 11.5px; }
.cs-ok { color: #059669; }
.cs-warn-text { color: #d97706; }
</style>
