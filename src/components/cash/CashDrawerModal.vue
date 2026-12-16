<template>
  <Transition name="modal">
    <div v-if="open" class="dm-overlay" @click="$emit('close')">
      <div class="dm-modal" role="dialog" aria-modal="true" @click.stop>
        <header class="dm-head">
          <div class="dm-head-main">
            <span class="dm-logo"><CashIcon name="coins" :size="24" /></span>
            <div>
              <div class="dm-line">
                <h2>Fond de Caisse &amp; Sessions Physiques</h2>
                <span class="dm-badge" data-test="open-count">{{ openCount }} caisse(s) ouverte(s)</span>
              </div>
              <p>{{ restaurantName }} · Contrôle des espèces, mouvements traçables et comptage physique</p>
            </div>
          </div>
          <button type="button" class="dm-x" aria-label="Fermer" data-test="close" @click="$emit('close')">✕</button>
        </header>

        <div class="dm-bar">
          <div class="dm-regs">
            <span class="dm-regs-label"><CashIcon name="store" :size="14" /> CAISSES :</span>
            <button
              v-for="reg in registers"
              :key="reg.id"
              type="button"
              class="dm-reg"
              :class="{ active: reg.id === activeId }"
              data-test="reg-pill"
              @click="chooseRegister(reg.id)"
            >
              <span class="dm-dot" :class="{ on: reg.open_session }"></span>
              <span>{{ reg.name }}</span>
              <small>{{ reg.open_session ? 'Ouverte' : 'Fermée' }}</small>
            </button>
            <button v-if="canManageRegisters" type="button" class="dm-reg dm-reg--new" data-test="new-register" @click="showNew = !showNew">
              + Nouvelle caisse
            </button>
          </div>

          <nav class="dm-tabs">
            <button type="button" :class="{ active: tab === 'session' }" data-test="tab-session" @click="tab = 'session'">
              {{ openSession ? 'Session active' : 'Ouverture' }}
            </button>
            <button type="button" :class="{ active: tab === 'movements' }" :disabled="!openSession" data-test="tab-movements" @click="tab = 'movements'">
              Mouvements{{ movementCount === null ? '' : ` (${movementCount})` }}
            </button>
            <button type="button" :class="{ active: tab === 'close' }" :disabled="!openSession || !canCloseOpenSession" data-test="tab-close" @click="tab = 'close'">
              Clôturer &amp; Compter
            </button>
            <button type="button" :class="{ active: tab === 'reports' }" data-test="tab-reports" @click="tab = 'reports'">
              Rapports ({{ sessions.length }})
            </button>
          </nav>
        </div>

        <div v-if="showNew && canManageRegisters" class="dm-new">
          <div class="dm-new-field">
            <label for="dm-new-name">NOM DE LA CAISSE *</label>
            <input id="dm-new-name" v-model="newName" type="text" maxlength="100" placeholder="ex : Caisse VIP, Caisse Jardin..." class="dm-input" data-test="new-name" />
          </div>
          <div class="dm-new-field">
            <label for="dm-new-location">EMPLACEMENT (OPTIONNEL)</label>
            <input id="dm-new-location" v-model="newLocation" type="text" maxlength="150" placeholder="ex : 1er Étage, Comptoir Jardin..." class="dm-input" data-test="new-location" />
          </div>
          <button type="button" class="dm-btn dm-btn--violet" :disabled="!newName.trim() || submitting" data-test="create-register" @click="submitNewRegister">
            Créer la caisse
          </button>
          <button type="button" class="dm-link" @click="showNew = false">Annuler</button>
        </div>

        <div class="dm-body">
          <p v-if="!activeRegister" class="dm-empty">Aucune caisse configurée. Un administrateur ou un gérant peut en créer une.</p>

          <!-- Ouverture -->
          <div v-else-if="tab === 'session' && !openSession" class="dm-card dm-open">
            <div class="dm-open-head">
              <span class="dm-open-ico"><CashIcon name="unlock" :size="20" /></span>
              <div>
                <h3>Ouvrir une session sur « {{ activeRegister.name }} »</h3>
                <p class="dm-sub">Déclarez le fond initial présent dans le tiroir pour démarrer les encaissements en espèces.</p>
              </div>
            </div>
            <label class="dm-lbl" for="dm-open-bal">Fond de caisse initial (F CFA) *</label>
            <input id="dm-open-bal" v-model.number="openingBalance" type="number" min="0" class="dm-input dm-input--xl" data-test="opening-balance" />
            <div class="dm-chips">
              <button
                v-for="preset in OPENING_PRESETS"
                :key="preset"
                type="button"
                class="dm-chip"
                :class="{ active: openingBalance === preset }"
                :data-test="`preset-${preset}`"
                @click="openingBalance = preset"
              >
                {{ formatMoney(preset) }}
              </button>
            </div>
            <label class="dm-lbl" for="dm-open-note">Note d’ouverture (optionnel)</label>
            <input id="dm-open-note" v-model="openingNote" type="text" maxlength="500" placeholder="ex : Monnaie vérifiée (billets de 1000 &amp; 500 FCFA)" class="dm-input" data-test="opening-note" />
            <p class="dm-trace">Ouverture tracée sous l’identité de <strong>{{ userName }}</strong> ({{ userRoleLabel }}).</p>
            <button type="button" class="dm-btn dm-btn--green" :disabled="!openingValid || submitting" data-test="submit-open" @click="submitOpen">
              Ouvrir la session avec {{ formatMoney(openingBalance) }}
            </button>
          </div>

          <!-- Session active -->
          <template v-else-if="tab === 'session' && openSession">
            <div class="dm-banner" data-test="session-banner">
              <span class="dm-dot on"></span>
              <div>
                <strong>Session ouverte · {{ activeRegister.name }}</strong>
                <code>{{ openSession.code }}</code>
                <div class="dm-sub">
                  Ouverte par <strong>{{ openSession.opened_by?.name }}</strong> le {{ formatDateTime(openSession.opened_at) }}
                </div>
              </div>
              <div class="dm-banner-actions">
                <button type="button" class="dm-btn dm-btn--ghost" @click="tab = 'movements'">+ Apport / Retrait</button>
                <button type="button" class="dm-btn dm-btn--dark" :disabled="!canCloseOpenSession" data-test="banner-close" @click="tab = 'close'"><CashIcon name="lock" :size="14" /> Clôturer &amp; Compter</button>
              </div>
            </div>

            <p v-if="!canCloseOpenSession" class="dm-trace" data-test="close-restricted-note">
              Seule la personne ayant ouvert cette session (ou un gérant / administrateur) peut la clôturer.
            </p>

            <div class="dm-kpis">
              <div class="dm-kpi"><small>1. Fond initial</small><strong>{{ formatMoney(openSession.opening_balance) }}</strong></div>
              <div class="dm-kpi"><small>2. (+) Ventes Espèces</small><strong class="is-ok">+{{ formatMoney(openSession.cash_collected) }}</strong><em>{{ view ? view.payments.length : 0 }} encaissement(s)</em></div>
              <div class="dm-kpi"><small>3. (+) Apports</small><strong class="is-info">+{{ formatMoney(openSession.movements_in) }}</strong></div>
              <div class="dm-kpi"><small>4. (−) Retraits</small><strong class="is-danger">-{{ formatMoney(openSession.movements_out) }}</strong></div>
              <div class="dm-kpi dm-kpi--total" data-test="balance"><small>(=) Solde théorique</small><strong>{{ formatMoney(openSession.expected_balance) }}</strong><em>Attendu en tiroir</em></div>
            </div>

            <div class="dm-two">
              <section class="dm-card dm-list">
                <h4>Encaissements espèces de la session</h4>
                <p v-if="!view || !view.payments.length" class="dm-empty">Aucun règlement en espèces encore encaissé sur cette session.</p>
                <div v-for="p in view?.payments ?? []" :key="p.id" class="dm-row">
                  <div><strong>{{ p.orderNumber }}</strong> · {{ p.place }}<small>{{ p.cashier }} · {{ p.at }}</small></div>
                  <span class="is-ok">+{{ p.amount }}</span>
                </div>
              </section>
              <section class="dm-card dm-list">
                <h4>Mouvements manuels (Apports / Retraits)</h4>
                <p v-if="!view || !view.movements.length" class="dm-empty">Aucun apport ni retrait enregistré sur cette session.</p>
                <div v-for="m in view?.movements ?? []" :key="m.id" class="dm-row">
                  <div><strong>{{ m.reason }}</strong><small>{{ m.by }} · {{ m.at }}</small></div>
                  <span :class="m.type === 'in' ? 'is-info' : 'is-danger'">{{ m.sign }}{{ m.amount }}</span>
                </div>
              </section>
            </div>
          </template>

          <!-- Mouvements -->
          <div v-else-if="tab === 'movements' && openSession" class="dm-two">
            <section class="dm-card">
              <h3>Nouveau mouvement de tiroir</h3>
              <p class="dm-sub">Session {{ openSession.code }} · Solde théorique actuel : <strong>{{ formatMoney(openSession.expected_balance) }}</strong></p>
              <div class="dm-types">
                <button type="button" class="dm-type dm-type--out" :class="{ active: movementType === 'out' }" data-test="type-out" @click="movementType = 'out'">
                  <strong>Retrait (−)</strong><small>Sortie d’espèces</small>
                </button>
                <button type="button" class="dm-type dm-type--in" :class="{ active: movementType === 'in' }" data-test="type-in" @click="movementType = 'in'">
                  <strong>Apport (+)</strong><small>Entrée d’espèces</small>
                </button>
              </div>
              <label class="dm-lbl" for="dm-mov-amount">Montant (F CFA) *</label>
              <input id="dm-mov-amount" v-model.number="movementAmount" type="number" min="1" placeholder="ex : 10000" class="dm-input dm-input--lg" data-test="movement-amount" />
              <label class="dm-lbl" for="dm-mov-reason">Motif traçable obligatoire *</label>
              <input id="dm-mov-reason" v-model="movementReason" type="text" maxlength="255" placeholder="ex : Paiement livreur, Dépôt en banque, Apport monnaie..." class="dm-input" data-test="movement-reason" />
              <div class="dm-chips">
                <button v-for="reason in MOVEMENT_REASONS[movementType]" :key="reason" type="button" class="dm-chip" data-test="reason-chip" @click="movementReason = reason">
                  {{ reason }}
                </button>
              </div>
              <button type="button" class="dm-btn" :class="movementType === 'out' ? 'dm-btn--red' : 'dm-btn--blue'" :disabled="!movementValid || submitting" data-test="submit-movement" @click="submitMovement">
                {{ movementType === 'out' ? 'Enregistrer le retrait (−)' : 'Enregistrer l’apport (+)' }}
              </button>
            </section>
            <section class="dm-card dm-list">
              <h4>Journal des mouvements · {{ activeRegister.name }} <small>{{ view?.movements.length ?? 0 }} mouvement(s)</small></h4>
              <p v-if="!view || !view.movements.length" class="dm-empty">Aucun mouvement manuel enregistré pour cette session.</p>
              <div v-for="m in view?.movements ?? []" :key="m.id" class="dm-row">
                <div><strong>{{ m.reason }}</strong><small>{{ m.by }} · {{ m.at }}</small></div>
                <span :class="m.type === 'in' ? 'is-info' : 'is-danger'">{{ m.sign }}{{ m.amount }}</span>
              </div>
            </section>
          </div>

          <!-- Clôture -->
          <div v-else-if="tab === 'close' && openSession && canCloseOpenSession" class="dm-two dm-two--close">
            <section class="dm-card">
              <div class="dm-card-head">
                <div>
                  <h3>Comptage physique du tiroir-caisse</h3>
                  <p class="dm-sub">Comptez les billets et pièces présents dans « {{ activeRegister.name }} »</p>
                </div>
                <button type="button" class="dm-btn dm-btn--ghost" data-test="toggle-counter" @click="toggleCounter">
                  {{ useCounter ? 'Saisie directe' : 'Compteur coupures' }}
                </button>
              </div>
              <div v-if="useCounter" class="dm-denoms">
                <label v-for="value in DENOMINATIONS" :key="value" class="dm-denom">
                  <span>{{ formatMoney(value) }}</span>
                  <input v-model.number="counts[value]" type="number" min="0" placeholder="0" class="dm-input" :data-test="`denom-${value}`" />
                </label>
              </div>
              <label class="dm-lbl" for="dm-counted">Montant total compté physiquement (F CFA) *</label>
              <input id="dm-counted" v-model.number="counted" type="number" min="0" :readonly="useCounter" class="dm-input dm-input--xl" data-test="counted" />
              <label class="dm-lbl" for="dm-close-note">Observation / Justification d’écart (Optionnel)</label>
              <textarea id="dm-close-note" v-model="closingNote" rows="2" maxlength="500" placeholder="Ex : Erreur de rendu de monnaie identifiée, ou tiroir parfaitement conforme..." class="dm-input" data-test="closing-note"></textarea>
            </section>

            <div class="dm-side">
              <section class="dm-card">
                <small class="dm-cap">RAPPROCHEMENT COMPTABLE</small>
                <div class="dm-rec"><span>Fond initial</span><strong>{{ formatMoney(openSession.opening_balance) }}</strong></div>
                <div class="dm-rec"><span>(+) Encaissements espèces</span><strong class="is-ok">+{{ formatMoney(openSession.cash_collected) }}</strong></div>
                <div class="dm-rec"><span>(+) Apports de caisse</span><strong class="is-info">+{{ formatMoney(openSession.movements_in) }}</strong></div>
                <div class="dm-rec"><span>(−) Retraits de caisse</span><strong class="is-danger">-{{ formatMoney(openSession.movements_out) }}</strong></div>
                <div class="dm-rec dm-rec--big"><span>Solde théorique</span><strong>{{ formatMoney(openSession.expected_balance) }}</strong></div>
                <div class="dm-rec dm-rec--big"><span>Comptage physique</span><strong class="is-violet">{{ formatMoney(counted) }}</strong></div>
                <div class="dm-preview" :class="`is-${preview.tone}`">
                  <div><small>Écart de caisse</small><strong data-test="preview-label">{{ preview.label }}</strong></div>
                  <span data-test="preview-amount">{{ preview.amount }}</span>
                </div>
              </section>
              <button type="button" class="dm-btn dm-btn--violet dm-btn--full" :disabled="submitting" data-test="submit-close" @click="submitClose">
                <CashIcon name="lock" :size="16" /> Clôturer la session &amp; Générer le rapport
              </button>
            </div>
          </div>

          <!-- Rapports -->
          <div v-else-if="tab === 'reports'" class="dm-two dm-two--reports">
            <aside class="dm-sessions">
              <small class="dm-cap">SESSIONS ARCHIVÉES &amp; EN COURS</small>
              <p v-if="!sessionItems.length" class="dm-empty">Aucune session pour cette caisse.</p>
              <button
                v-for="item in sessionItems"
                :key="item.id"
                type="button"
                class="dm-session"
                :class="{ active: item.id === detailTarget }"
                data-test="session-item"
                @click="reportId = item.id"
              >
                <div class="dm-session-top"><code>{{ item.code }}</code><span class="dm-tag" :class="{ on: item.isOpen }">{{ item.statusLabel }}</span></div>
                <strong>{{ activeRegister.name }}</strong>
                <div class="dm-session-bottom"><span>{{ item.dateLabel }}</span><strong>{{ item.amount }}</strong></div>
                <small v-if="item.differenceLabel" :class="`is-${item.differenceTone}`">{{ item.differenceLabel }}</small>
              </button>
            </aside>

            <section v-if="view" class="dm-card dm-print-area">
              <div class="dm-card-head">
                <div>
                  <h3 data-test="report-title">{{ view.title }}</h3>
                  <p class="dm-sub">{{ view.subtitle }}</p>
                </div>
                <div class="dm-actions">
                  <button type="button" class="dm-btn dm-btn--dark" :disabled="pdfBusy" data-test="pdf" @click="downloadPdf">
                    {{ pdfBusy ? 'Génération…' : 'Exporter en PDF' }}
                  </button>
                </div>
              </div>
              <div class="dm-meta">
                <div><small>OUVERTURE</small><strong>{{ view.openedBy }}</strong><em>{{ view.openedAt }}</em></div>
                <div><small>CLÔTURE</small><strong>{{ view.closedBy }}</strong><em>{{ view.closedAt }}</em></div>
                <div><small>SOLDE THÉORIQUE</small><strong>{{ view.expected }}</strong></div>
                <div><small>COMPTÉ / ÉCART</small><strong>{{ view.counted }}</strong><em :class="`is-${view.differenceTone}`">{{ view.difference }}</em></div>
              </div>
              <div class="dm-table">
                <div v-for="line in view.lines" :key="line.key" class="dm-rec"><span>{{ line.label }}</span><strong :class="line.tone ? `is-${line.tone}` : ''">{{ line.value }}</strong></div>
                <div class="dm-rec dm-rec--big"><span>{{ view.total.label }}</span><strong>{{ view.total.value }}</strong></div>
              </div>
              <h4>Détail des mouvements ({{ view.movements.length }})</h4>
              <p v-if="!view.movements.length" class="dm-empty">Aucun mouvement manuel enregistré.</p>
              <div v-for="m in view.movements" :key="m.id" class="dm-row">
                <div><strong>{{ m.reason }}</strong><small>{{ m.by }} · {{ m.at }}</small></div>
                <span :class="m.type === 'in' ? 'is-info' : 'is-danger'">{{ m.sign }}{{ m.amount }}</span>
              </div>
              <p v-if="view.openingNote" class="dm-note"><strong>Note d’ouverture :</strong> {{ view.openingNote }}</p>
              <p v-if="view.closingNote" class="dm-note"><strong>Note de clôture :</strong> {{ view.closingNote }}</p>
            </section>
            <p v-else class="dm-empty">Choisissez une session pour afficher son rapport.</p>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import CashIcon from '@/components/cash/CashIcons.vue'
import {
  DENOMINATIONS,
  MOVEMENT_REASONS,
  OPENING_PRESETS,
  closingPreview,
  formatDateTime,
  formatMoney,
  sessionListItem,
  sessionReportView,
  sumDenominations,
} from '@/utils/cashDisplay'

const props = defineProps({
  open: { type: Boolean, default: false },
  registers: { type: Array, default: () => [] },
  sessions: { type: Array, default: () => [] },
  detail: { type: Object, default: null },
  initialRegisterId: { type: String, default: null },
  restaurantName: { type: String, default: '' },
  userName: { type: String, default: '' },
  userId: { type: [String, Number], default: null },
  userRoleLabel: { type: String, default: '' },
  canManageRegisters: { type: Boolean, default: false },
  submitting: { type: Boolean, default: false },
  handlers: { type: Object, required: true },
})

defineEmits(['close'])

const selectedId = ref(null)
const tab = ref('session')
const reportId = ref(null)
const showNew = ref(false)
const newName = ref('')
const newLocation = ref('')
const openingBalance = ref(50000)
const openingNote = ref('')
const movementType = ref('out')
const movementAmount = ref(null)
const movementReason = ref('')
const useCounter = ref(false)
const counts = reactive({})
const counted = ref(0)
const closingNote = ref('')
const pdfBusy = ref(false)

const activeRegister = computed(
  () => props.registers.find((register) => register.id === selectedId.value) ?? props.registers[0] ?? null,
)
const activeId = computed(() => activeRegister.value?.id ?? null)
const openSession = computed(() => activeRegister.value?.open_session ?? null)
const openCount = computed(() => props.registers.filter((register) => register.open_session).length)

const isOwnOpenSession = computed(() => {
  if (!openSession.value || props.userId === null || props.userId === undefined || props.userId === '') return false
  return String(openSession.value.opened_by?.id ?? '') === String(props.userId)
})

const canCloseOpenSession = computed(() => {
  if (!openSession.value) return false
  return props.canManageRegisters || isOwnOpenSession.value
})

const detailTarget = computed(() =>
  tab.value === 'reports'
    ? (reportId.value ?? openSession.value?.id ?? props.sessions[0]?.id ?? null)
    : (openSession.value?.id ?? null),
)
const view = computed(() =>
  props.detail && props.detail.session_id === detailTarget.value
    ? sessionReportView(props.detail, props.restaurantName)
    : null,
)
const movementCount = computed(() => (view.value && tab.value !== 'reports' ? view.value.movements.length : null))
const sessionItems = computed(() => props.sessions.map(sessionListItem))

const openingValid = computed(() => openingBalance.value !== '' && openingBalance.value !== null && Number(openingBalance.value) >= 0)
const movementValid = computed(() => Number(movementAmount.value) > 0 && movementReason.value.trim().length > 0)
const preview = computed(() => closingPreview(openSession.value?.expected_balance, counted.value))

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    selectedId.value = props.initialRegisterId ?? props.registers[0]?.id ?? null
    tab.value = 'session'
    reportId.value = null
    showNew.value = false
  },
  { immediate: true },
)

watch(
  [() => props.open, activeId],
  ([isOpen, id]) => {
    if (isOpen && id) props.handlers.selectRegister(id)
  },
  { immediate: true },
)

watch(
  [() => props.open, detailTarget],
  ([isOpen, id]) => {
    if (isOpen) props.handlers.loadDetail(id)
  },
  { immediate: true },
)

watch(
  [() => tab.value, () => openSession.value?.id],
  ([current]) => {
    if (current !== 'close' || !openSession.value || !canCloseOpenSession.value) return
    counted.value = Number(openSession.value.expected_balance) || 0
    useCounter.value = false
    Object.keys(counts).forEach((key) => delete counts[key])
    closingNote.value = ''
  },
)

watch(
  () => sumDenominations(counts),
  (sum) => {
    if (useCounter.value) counted.value = sum
  },
)

const chooseRegister = (id) => {
  selectedId.value = id
  tab.value = 'session'
  reportId.value = null
}

const toggleCounter = () => {
  useCounter.value = !useCounter.value
  if (useCounter.value) counted.value = sumDenominations(counts)
}

const submitOpen = async () => {
  if (!activeRegister.value || props.submitting || !openingValid.value) return
  const ok = await props.handlers.openSession({
    cash_register_id: activeRegister.value.id,
    opening_balance: Number(openingBalance.value),
    opening_note: openingNote.value.trim() || null,
  })
  if (ok) {
    openingNote.value = ''
    tab.value = 'session'
  }
}

const submitMovement = async () => {
  if (!openSession.value || props.submitting || !movementValid.value) return
  const ok = await props.handlers.addMovement(openSession.value.id, {
    type: movementType.value,
    amount: Number(movementAmount.value),
    reason: movementReason.value.trim(),
  })
  if (ok) {
    movementAmount.value = null
    movementReason.value = ''
  }
}

const submitClose = async () => {
  const session = openSession.value
  if (!session || !canCloseOpenSession.value || props.submitting) return
  const ok = await props.handlers.closeSession(session.id, {
    closing_balance: Number(counted.value) || 0,
    closing_note: closingNote.value.trim() || null,
  })
  if (ok) {
    reportId.value = session.id
    tab.value = 'reports'
  }
}

const downloadPdf = async () => {
  const targetId = detailTarget.value ?? props.detail?.session_id
  const code = props.detail?.code ?? props.sessions.find((s) => s.id === targetId)?.code
  if (!targetId || pdfBusy.value || !props.handlers?.downloadPdf) return

  pdfBusy.value = true
  try {
    await props.handlers.downloadPdf(targetId, code)
  } finally {
    pdfBusy.value = false
  }
}

const submitNewRegister = async () => {
  if (!newName.value.trim() || props.submitting) return
  const ok = await props.handlers.createRegister({
    name: newName.value.trim(),
    location: newLocation.value.trim() || null,
  })
  if (ok) {
    newName.value = ''
    newLocation.value = ''
    showNew.value = false
  }
}
</script>

<style>
@media print {
  body.printing-session * { visibility: hidden !important; }
  body.printing-session .dm-print-area { position: fixed; inset: 0; padding: 24px; background: #fff; color: #000; overflow: visible; }
}
</style>

<style scoped>
.dm-overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px; background: rgba(15, 8, 24, 0.55); }
.dm-modal { width: 100%; max-width: 1020px; max-height: 94vh; display: flex; flex-direction: column; overflow: hidden; border-radius: 24px; background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.dm-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 24px; border-bottom: 1px solid var(--border); background: var(--surface-2); }
.dm-head-main { display: flex; align-items: center; gap: 12px; }
.dm-logo { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 16px; background: var(--success); color: #fff; }
.dm-line { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.dm-head h2 { margin: 0; font-family: var(--font-serif); font-size: 18px; }
.dm-head p { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); }
.dm-badge { padding: 2px 8px; border-radius: 6px; font-size: 10px; font-weight: 700; background: color-mix(in srgb, var(--success) 14%, transparent); color: var(--success); border: 1px solid color-mix(in srgb, var(--success) 35%, transparent); }
.dm-x { border: 0; background: transparent; font-size: 18px; color: var(--text-muted); cursor: pointer; }
.dm-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 12px 24px; border-bottom: 1px solid var(--border); }
.dm-regs { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.dm-regs-label { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 700; color: var(--text-muted); }
.dm-reg { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 12px; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; background: var(--surface-2); color: var(--text); border: 1px solid var(--border); }
.dm-reg.active { background: var(--sidebar-bg); color: #fff; border-color: var(--sidebar-bg); }
.dm-reg small { padding: 1px 6px; border-radius: 4px; font-size: 10px; background: rgba(127, 127, 127, 0.2); }
.dm-reg--new { border-style: dashed; color: var(--brand-text); background: transparent; }
.dm-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--silver); }
.dm-dot.on { background: var(--success); }
.dm-tabs { display: flex; gap: 4px; padding: 4px; border-radius: 12px; background: var(--surface-2); }
.dm-tabs button { padding: 6px 12px; border: 0; border-radius: 8px; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; background: transparent; color: var(--text-muted); }
.dm-tabs button.active { background: var(--surface); color: var(--text); }
.dm-tabs button:disabled { opacity: 0.4; cursor: not-allowed; }
.dm-new { display: flex; align-items: flex-end; gap: 12px; flex-wrap: wrap; padding: 12px 24px; background: var(--brand-soft); border-bottom: 1px solid var(--border); }
.dm-new-field { flex: 1; min-width: 180px; display: flex; flex-direction: column; gap: 4px; }
.dm-new-field label { font-size: 10px; font-weight: 700; color: var(--brand-text); }
.dm-link { border: 0; background: transparent; font: inherit; font-size: 12px; font-weight: 600; color: var(--text-muted); cursor: pointer; }
.dm-body { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; padding: 24px; }
.dm-card { display: flex; flex-direction: column; gap: 10px; padding: 18px; border-radius: 18px; background: var(--surface-2); border: 1px solid var(--border); }
.dm-card h3, .dm-card h4 { margin: 0; font-size: 14px; }
.dm-open { max-width: 560px; margin: 0 auto; width: 100%; }
.dm-open-head { display: flex; align-items: center; gap: 12px; }
.dm-open-ico { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 16px; background: var(--gold); color: #fff; }
.dm-sub { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); }
.dm-lbl { font-size: 12px; font-weight: 700; }
.dm-input { padding: 10px 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; }
.dm-input--lg { font-size: 16px; font-weight: 800; }
.dm-input--xl { font-size: 22px; font-weight: 800; padding: 12px 16px; }
.dm-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.dm-chip { padding: 5px 10px; border-radius: 8px; font: inherit; font-size: 11px; font-weight: 700; cursor: pointer; background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.dm-chip.active { background: var(--success); color: #fff; border-color: var(--success); }
.dm-trace { margin: 0; padding: 10px 12px; border-radius: 12px; font-size: 11px; background: color-mix(in srgb, var(--gold) 12%, transparent); border: 1px solid color-mix(in srgb, var(--gold) 35%, transparent); color: var(--gold-text); }
.dm-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 12px 16px; border-radius: 14px; border: 0; font: inherit; font-size: 12px; font-weight: 800; cursor: pointer; color: #fff; }
.dm-btn--full { width: 100%; }
.dm-btn--green { background: var(--success); }
.dm-btn--violet { background: var(--brand-button); }
.dm-btn--dark { background: var(--sidebar-bg); }
.dm-btn--red { background: var(--danger); }
.dm-btn--blue { background: #2563eb; }
.dm-btn--ghost { background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.dm-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.dm-banner { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 14px 18px; border-radius: 18px; background: color-mix(in srgb, var(--success) 10%, transparent); border: 1px solid color-mix(in srgb, var(--success) 35%, transparent); }
.dm-banner code, .dm-session code { margin-left: 8px; padding: 2px 8px; border-radius: 4px; font-size: 11px; background: var(--surface); border: 1px solid var(--border); }
.dm-banner-actions { margin-left: auto; display: flex; gap: 8px; }
.dm-kpis { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
.dm-kpi { display: flex; flex-direction: column; gap: 4px; padding: 16px; border-radius: 16px; background: var(--surface-2); border: 1px solid var(--border); }
.dm-kpi small { font-size: 11px; color: var(--text-muted); }
.dm-kpi strong { font-size: 16px; font-variant-numeric: tabular-nums; }
.dm-kpi em { font-size: 10px; font-style: normal; color: var(--text-muted); }
.dm-kpi--total { background: var(--brand); border-color: var(--brand); }
.dm-kpi--total small, .dm-kpi--total em, .dm-kpi--total strong { color: #fff; }
.dm-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.dm-two--close { grid-template-columns: 7fr 5fr; }
.dm-two--reports { grid-template-columns: 4fr 8fr; }
.dm-side { display: flex; flex-direction: column; gap: 12px; }
.dm-list { padding: 0; overflow: hidden; }
.dm-list h4 { padding: 12px 16px; border-bottom: 1px solid var(--border); background: var(--surface); }
.dm-list h4 small { float: right; font-weight: 600; color: var(--text-muted); }
.dm-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 16px; font-size: 12px; border-bottom: 1px solid var(--border); }
.dm-row small, .dm-meta em { display: block; font-size: 10px; font-style: normal; color: var(--text-muted); }
.dm-empty { margin: 0; padding: 20px; text-align: center; font-size: 12px; color: var(--text-muted); }
.dm-types { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.dm-type { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 12px; border-radius: 14px; font: inherit; text-align: left; cursor: pointer; background: var(--surface); color: var(--text); border: 2px solid var(--border); }
.dm-type small { font-size: 10px; opacity: 0.75; }
.dm-type--out.active { border-color: var(--danger); background: color-mix(in srgb, var(--danger) 10%, transparent); }
.dm-type--in.active { border-color: #2563eb; background: color-mix(in srgb, #2563eb 10%, transparent); }
.dm-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.dm-denoms { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; padding: 12px; border-radius: 14px; background: var(--surface); border: 1px solid var(--border); }
.dm-denom { display: flex; flex-direction: column; gap: 4px; font-size: 10px; font-weight: 700; color: var(--text-muted); }
.dm-cap { font-size: 11px; font-weight: 800; letter-spacing: 0.05em; color: var(--text-muted); }
.dm-rec { display: flex; justify-content: space-between; gap: 8px; padding: 6px 0; font-size: 12px; }
.dm-rec--big { padding-top: 8px; border-top: 1px solid var(--border); font-size: 14px; font-weight: 800; }
.dm-preview { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 14px; border-radius: 14px; background: var(--surface); border: 1px solid var(--border); }
.dm-preview small { display: block; font-size: 11px; color: var(--text-muted); }
.dm-preview span { font-size: 18px; font-weight: 800; }
.dm-preview.is-ok span { color: var(--success); }
.dm-preview.is-surplus span { color: var(--gold-text); }
.dm-preview.is-missing span { color: var(--danger); }
.dm-sessions { display: flex; flex-direction: column; gap: 10px; max-height: 540px; overflow-y: auto; }
.dm-session { display: flex; flex-direction: column; gap: 6px; padding: 14px; border-radius: 16px; font: inherit; text-align: left; cursor: pointer; background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.dm-session.active { border-color: var(--brand-text); background: var(--brand-soft); }
.dm-session-top, .dm-session-bottom { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; }
.dm-tag { padding: 2px 8px; border-radius: 6px; font-size: 10px; font-weight: 700; background: var(--surface-2); }
.dm-tag.on { background: color-mix(in srgb, var(--success) 15%, transparent); color: var(--success); }
.dm-actions { display: flex; gap: 8px; }
.dm-meta { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; padding: 14px; border-radius: 14px; font-size: 12px; background: var(--surface); border: 1px solid var(--border); }
.dm-meta small { display: block; font-size: 10px; font-weight: 700; color: var(--text-muted); }
.dm-table { border-radius: 14px; background: var(--surface); border: 1px solid var(--border); padding: 4px 14px; }
.dm-note { margin: 0; padding: 10px 12px; border-radius: 12px; font-size: 12px; background: var(--surface); border: 1px solid var(--border); }
.is-ok { color: var(--success); }
.is-success { color: var(--success); }
.is-info { color: #2563eb; }
.is-danger, .is-missing { color: var(--danger); }
.is-surplus { color: var(--gold-text); }
.is-violet { color: var(--brand-text); }
@media (max-width: 860px) { .dm-kpis, .dm-two, .dm-two--close, .dm-two--reports { grid-template-columns: 1fr; } .dm-meta { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
/* ── Téléphone : la fenêtre prend tout l'écran ── */
@media (max-width: 720px) {
  .dm-overlay { padding: 0; place-items: stretch; }
  .dm-modal { max-width: none; max-height: 100vh; max-height: 100dvh; height: 100vh; height: 100dvh; border-radius: 0; border-width: 0; }
  .dm-head { padding: 12px 14px; }
  .dm-head h2 { font-size: 16px; }
  .dm-x { min-width: 44px; min-height: 44px; }
  .dm-bar { padding: 10px 14px; }
  .dm-tabs { width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
  .dm-tabs button { white-space: normal; text-align: center; min-height: 44px; }
  .dm-reg, .dm-chip { min-height: 44px; }
  .dm-new { padding: 12px 14px; }
  .dm-body { padding: 14px; }
  .dm-card { padding: 14px; }
  .dm-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dm-banner-actions { margin-left: 0; width: 100%; flex-wrap: wrap; }
  .dm-btn { min-height: 44px; }
  .dm-sessions { max-height: none; }
}
</style>
