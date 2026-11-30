<template>
  <div class="cash-view">
    <header class="cv-head">
      <div class="cv-title-block">
        <div class="cv-icon-box">
          <CashIcon name="card" :size="20" />
        </div>
        <div>
          <div class="cv-title-row">
            <h1>Caisse &amp; <span>Encaissements</span></h1>
            <span v-if="pendingRequests.length" class="cv-badge-purple">
              {{ pendingRequests.length }} demande(s) en attente
            </span>
          </div>
          <p>Validation en temps réel · Espèces, MTN MoMo, Moov Money &amp; Celtiis Cash</p>
        </div>
      </div>

      <div class="cv-actions">
        <button type="button" class="cv-btn cv-btn--ghost" @click="openMobileMoneyModal">
          <CashIcon name="phone" :size="15" />
          <span>Numéros Mobile Money</span>
        </button>

        <!-- [COMMENTÉ TEMPORAIREMENT] Fond de caisse & sessions physiques
        <button
          type="button"
          class="cv-btn"
          :class="activeSession ? 'cv-btn--ok-soft' : 'cv-btn--warn-soft'"
          @click="openSessionModal"
        >
          <span>{{ activeSession ? 'Session ouverte' : 'Fond de caisse' }}</span>
        </button>
        -->

        <button type="button" class="cv-btn cv-btn--primary" @click="openZReportModal">
          <CashIcon name="receipt" :size="15" />
          <span>Rapport Z (Clôture)</span>
        </button>

        <button type="button" class="cv-btn cv-btn--ghost" :disabled="loading" @click="cashStore.refreshAll()">
          <CashIcon name="refresh" :size="15" />
          <span>Actualiser</span>
        </button>
      </div>
    </header>

    <!-- 1. KPIs -->
    <section class="cv-kpis">
      <div class="cv-kpi cv-kpi--purple">
        <div class="cv-kpi-top">
          <span>Chiffre d'affaires du jour</span>
          <span class="cv-kpi-ico"><CashIcon name="card" :size="16" /></span>
        </div>
        <strong>{{ formatMoney(summary.revenue_today) }}</strong>
        <small>{{ summary.payments_count ?? 0 }} règlement(s) aujourd'hui</small>
      </div>

      <div class="cv-kpi cv-kpi--green">
        <div class="cv-kpi-top">
          <span>Encaissé &amp; enregistré</span>
          <span class="cv-kpi-ico"><CashIcon name="cash" :size="16" /></span>
        </div>
        <strong>{{ formatMoney(summary.collected_today) }}</strong>
        <small>Espèces &amp; Mobile Money vérifiés</small>
      </div>

      <div class="cv-kpi cv-kpi--amber">
        <div class="cv-kpi-top">
          <span>En attente d'encaissement</span>
          <span class="cv-kpi-ico"><CashIcon name="clock" :size="16" /></span>
        </div>
        <strong>{{ formatMoney(summary.pending_amount) }}</strong>
        <small>{{ pendingRequests.length }} demande(s) active(s)</small>
      </div>
    </section>

    <!-- [COMMENTÉ TEMPORAIREMENT] Section Fond de Caisse & Tiroirs Physiques
    <section class="cv-panel">
      <div class="cv-panel-head">
        <div class="cv-panel-title">
          <span class="cv-sec-ico" :class="activeSession ? 'is-ok' : 'is-lock'">
            <CashIcon :name="activeSession ? 'cash' : 'lock'" :size="18" />
          </span>
          <div>
            <div class="cv-inline-badges">
              <h2>Fond de Caisse &amp; Tiroirs Physiques</h2>
              <span class="cv-pill" :class="activeSession ? 'is-ok' : 'is-danger'">
                {{ activeSession ? 'Session ouverte' : 'Aucune session ouverte' }}
              </span>
            </div>
            <p>Gestion des sessions et tiroirs physiques (à réactiver prochainement).</p>
          </div>
        </div>
        <button type="button" class="cv-btn cv-btn--ghost" @click="openSessionModal">
          Gérer le Fond de caisse
        </button>
      </div>
    </section>
    -->

    <!-- 2. Demandes d'encaissement en temps réel -->
    <section class="cv-panel">
      <div class="cv-panel-head">
        <div class="cv-panel-title">
          <span class="cv-sec-ico is-amber">
            <CashIcon name="clock" :size="18" />
          </span>
          <div>
            <div class="cv-inline-badges">
              <h2>Demandes d'encaissement en temps réel</h2>
              <span class="cv-pill is-amber">{{ realtimeQueue.length }} active(s)</span>
            </div>
            <p>Transmises par les serveurs en salle · Vérification caisse</p>
          </div>
        </div>
      </div>

      <p v-if="!realtimeQueue.length" class="cv-empty">
        Aucune commande servie ni demande d'encaissement en attente.
      </p>

      <div v-else class="cv-req-grid">
        <article v-for="item in realtimeQueue" :key="item.key" class="cv-req-card">
          <div class="cv-req-top">
            <div>
              <div class="cv-ticket-tags">
                <span v-for="ord in item.orders" :key="ord.id" class="cv-ticket-pill">
                  #{{ ord.order_number }}
                </span>
                <strong>{{ item.tableNumber ? `Table ${item.tableNumber}` : 'Comptoir' }}</strong>
              </div>
              <div class="cv-muted">Serveur : <strong>{{ item.serverName }}</strong></div>
            </div>
            <div class="cv-req-right">
              <strong class="cv-amount">{{ formatMoney(item.amount) }}</strong>
              <span class="cv-muted">TTC</span>
            </div>
          </div>

          <template v-if="item.kind === 'awaiting_server'">
            <div class="cv-method-box">
              <span>Moyen choisi</span>
              <em class="cv-wait-label">En attente choix serveur</em>
            </div>
            <button type="button" class="cv-btn cv-btn--locked cv-btn--full" disabled>
              <CashIcon name="lock" :size="14" />
              <span>En attente du choix serveur</span>
            </button>
          </template>

          <template v-else>
            <div class="cv-method-box">
              <div class="cv-method-row">
                <span>Moyen choisi</span>
                <strong class="cv-method-val">{{ item.method === 'cash' ? 'Espèces' : item.method === 'card' ? 'Carte' : 'Mobile Money' }}</strong>
              </div>
              <div v-if="item.method === 'mobile_money'" class="cv-mm-detail">
                <div class="cv-op-inline">
                  <OperatorLogo :operator="item.operator" size="xs" />
                  <strong>{{ formatOperator(item.operator) }}</strong>
                </div>
                <span v-if="item.phoneNumber" class="cv-muted">{{ item.phoneNumber }}</span>
              </div>
            </div>

            <button
              type="button"
              class="cv-btn cv-btn--primary cv-btn--full"
              :disabled="submittingValidation"
              @click="openValidateModal(item.request)"
            >
              <CashIcon name="card" :size="15" />
              <span>Encaisser {{ formatMoney(item.amount) }}</span>
            </button>
          </template>
        </article>
      </div>
    </section>

    <!-- 3. Historique et traçabilité comptable des règlements -->
    <section class="cv-panel">
      <div class="cv-panel-head">
        <div class="cv-panel-title">
          <span class="cv-sec-ico is-purple">
            <CashIcon name="clock" :size="18" />
          </span>
          <div>
            <h2>Historique et traçabilité comptable des règlements</h2>
            <p>Références Mobile Money et identité de la caissière</p>
          </div>
        </div>

        <div class="cv-seg-tabs">
          <button
            v-for="tab in statusTabs"
            :key="tab.key"
            type="button"
            class="cv-seg-btn"
            :class="{ active: activeStatusTab === tab.key }"
            @click="activeStatusTab = tab.key"
          >
            {{ tab.label }}
          </button>
        </div>
      </div>

      <div class="cv-channel-bar">
        <span class="cv-channel-label">Canal :</span>
        <button
          type="button"
          class="cv-ch-pill"
          :class="{ active: channelFilter === 'all' }"
          @click="channelFilter = 'all'"
        >
          Tous
        </button>
        <button
          type="button"
          class="cv-ch-pill"
          :class="{ active: channelFilter === 'cash' }"
          @click="channelFilter = 'cash'"
        >
          <CashIcon name="cash" :size="15" />
          <span>Espèces</span>
        </button>
        <button
          type="button"
          class="cv-ch-pill"
          :class="{ active: channelFilter === 'card' }"
          @click="channelFilter = 'card'"
        >
          <CashIcon name="card" :size="15" />
          <span>Carte</span>
        </button>
        <button
          type="button"
          class="cv-ch-pill"
          :class="{ active: channelFilter === 'mtn_momo' }"
          @click="channelFilter = 'mtn_momo'"
        >
          <OperatorLogo operator="mtn_momo" size="xs" />
          <span>MTN MoMo</span>
        </button>
        <button
          type="button"
          class="cv-ch-pill"
          :class="{ active: channelFilter === 'moov_money' }"
          @click="channelFilter = 'moov_money'"
        >
          <OperatorLogo operator="moov_money" size="xs" />
          <span>Moov Money</span>
        </button>
        <button
          type="button"
          class="cv-ch-pill"
          :class="{ active: channelFilter === 'celtiis_cash' }"
          @click="channelFilter = 'celtiis_cash'"
        >
          <OperatorLogo operator="celtiis_cash" size="xs" />
          <span>Celtiis Cash</span>
        </button>
      </div>

      <p v-if="!historyCards.length" class="cv-empty">
        Aucun élément correspondant aux filtres sélectionnés.
      </p>

      <div v-else class="cv-hist-grid">
        <article v-for="card in historyCards" :key="card.key" class="cv-hist-card">
          <div class="cv-hist-top">
            <div class="cv-hist-meta-left">
              <span class="cv-ticket-pill">{{ card.orderNumber }}</span>
              <span>{{ card.tableLabel }}</span>
            </div>
            <span class="cv-state-pill" :class="card.isPaid ? 'is-paid' : 'is-unpaid'">
              {{ card.isPaid ? 'Payé' : 'Impayé' }}
            </span>
          </div>

          <div class="cv-muted">
            Serveur : <strong>{{ card.serverName }}</strong>
            <template v-if="card.dateLabel"> · {{ card.dateLabel }}</template>
          </div>

          <div class="cv-hist-amount">{{ formatMoney(card.amount) }}</div>

          <template v-if="!card.isPaid">
            <div class="cv-due-banner">
              <span>Reste à payer</span>
              <strong>{{ formatMoney(card.dueAmount) }}</strong>
            </div>

            <div class="cv-card-btns">
              <button
                v-if="card.requestItem"
                type="button"
                class="cv-btn cv-btn--primary cv-btn--grow"
                @click="openValidateModal(card.requestItem)"
              >
                <CashIcon name="card" :size="14" />
                <span>Encaisser</span>
              </button>
              <button
                v-else
                type="button"
                class="cv-btn cv-btn--locked cv-btn--grow"
                disabled
                title="En attente de la demande du serveur"
              >
                <CashIcon name="lock" :size="14" />
                <span>Attente serveur</span>
              </button>
              <button type="button" class="cv-btn cv-btn--ghost" @click="openInvoiceModal(card)">
                <CashIcon name="receipt" :size="14" />
                <span>Facture</span>
              </button>
            </div>
          </template>

          <template v-else>
            <div class="cv-paid-box">
              <div class="cv-paid-method">
                <OperatorLogo v-if="card.operator" :operator="card.operator" size="xs" />
                <CashIcon v-else name="cash" :size="15" />
                <strong>{{ card.methodLabel }}</strong>
              </div>
              <div v-if="card.reference" class="cv-paid-ref">
                Réf. Tx : <strong>{{ card.reference }}</strong>
              </div>
              <div class="cv-paid-by">
                Encaissé par : <strong>{{ card.cashierName || 'Caissier' }}</strong>
              </div>
            </div>

            <div class="cv-card-btns">
              <span class="cv-settled-pill cv-btn--grow">Règlement effectué</span>
              <button type="button" class="cv-btn cv-btn--ghost" @click="openInvoiceModal(card)">
                <CashIcon name="receipt" :size="14" />
                <span>Facture</span>
              </button>
            </div>
          </template>
        </article>
      </div>
    </section>

    <ValidateCollectionModal
      :request-item="selectedRequest"
      :cashier-name="authStore.user?.name || 'Caissier'"
      :submitting="submittingValidation"
      @close="selectedRequest = null"
      @confirm="handleValidateRequest"
    />

    <MobileMoneyModal
      :open="mobileMoneyModalOpen"
      :numbers="paymentNumbers"
      :submitting="submittingSession"
      @close="mobileMoneyModalOpen = false"
      @create="handleCreatePaymentNumber"
      @toggle="handleTogglePaymentNumber"
      @delete="handleDeletePaymentNumber"
    />

    <ZReportModal
      :open="zReportModalOpen"
      :report="zReport"
      :closed-reports="closedZReports"
      :restaurant-name="authStore.user?.restaurant?.name || authStore.user?.restaurant_name || ''"
      :submitting="submittingSession"
      @close="zReportModalOpen = false"
      @close-z="handleCloseZReport"
    />

    <InvoiceModal :invoice-data="selectedInvoice" @close="selectedInvoice = null" />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { toast } from '@/composables/useNotif'
import { useEcho } from '@/composables/useEcho'
import { useAuthStore } from '@/stores/auth'
import { useCashStore } from '@/stores/cash'
import CashIcon from '@/components/cash/CashIcons.vue'
import OperatorLogo from '@/components/cash/OperatorLogo.vue'
import ValidateCollectionModal from '@/components/cash/ValidateCollectionModal.vue'
import MobileMoneyModal from '@/components/cash/MobileMoneyModal.vue'
import ZReportModal from '@/components/cash/ZReportModal.vue'
import InvoiceModal from '@/components/cash/InvoiceModal.vue'

const authStore = useAuthStore()
const cashStore = useCashStore()

const {
  pendingRequests,
  realtimeQueue,
  orders,
  paymentsHistory,
  summary,
  paymentNumbers,
  zReport,
  closedZReports,
  loading,
  submittingValidation,
  submittingSession,
} = storeToRefs(cashStore)

const OPERATOR_LABELS = {
  mtn_momo: 'MTN MoMo',
  moov_money: 'Moov Money',
  celtiis_cash: 'Celtiis Cash',
}

const statusTabs = [
  { key: 'all', label: 'Toutes' },
  { key: 'unpaid', label: 'En attente' },
  { key: 'paid', label: 'Payées' },
]

const activeStatusTab = ref('all')
const channelFilter = ref('all')
const selectedRequest = ref(null)
const mobileMoneyModalOpen = ref(false)
const zReportModalOpen = ref(false)
const selectedInvoice = ref(null)

const formatMoney = (val) => {
  const formatted = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(val || 0))
  return `${formatted.replace(/\u202f/g, ' ')} F CFA`
}

const formatOperator = (op) => OPERATOR_LABELS[op] || op || 'Mobile Money'

const formatShortDate = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const datePart = d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const timePart = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return `${datePart} à ${timePart}`
}

const historyCards = computed(() => {
  const requestByOrderId = new Map()
  for (const req of pendingRequests.value || []) {
    for (const o of req.orders || []) {
      requestByOrderId.set(o.id, req)
    }
  }

  const paidCards = (paymentsHistory.value || []).map((row) => {
    const firstOrder = (row.orders || [])[0]
    const matchedOrder = firstOrder ? (orders.value || []).find((o) => o.id === firstOrder.order_id) : null
    const opLabel = row.operator ? formatOperator(row.operator) : ''
    return {
      key: `paid-${row.id}`,
      isPaid: true,
      orderNumber: firstOrder?.order_number ? `#${firstOrder.order_number}` : '#RÈGLEMENT',
      tableLabel: matchedOrder?.table?.number ? `Table ${matchedOrder.table.number}` : 'Comptoir',
      serverName: matchedOrder?.user?.name || row.cashier?.name || 'Serveur',
      dateLabel: formatShortDate(row.created_at),
      createdAt: row.created_at,
      amount: Number(row.total_amount || 0),
      dueAmount: 0,
      method: row.method,
      operator: row.operator || null,
      methodLabel: row.method === 'cash' ? 'Espèces' : row.method === 'card' ? 'Carte' : `Mobile Money (${opLabel})`,
      reference: row.reference || null,
      cashierName: row.cashier?.name || null,
      requestItem: null,
    }
  })

  const unpaidCards = (orders.value || [])
    .filter((o) => o.status === 'served' && Number(o.due_amount ?? o.total ?? 0) > 0)
    .map((o) => {
      const reqItem = requestByOrderId.get(o.id) || null
      return {
        key: `unpaid-${o.id}`,
        isPaid: false,
        orderNumber: `#${o.order_number}`,
        tableLabel: o.table?.number ? `Table ${o.table.number}` : 'Comptoir',
        serverName: o.user?.name || 'Serveur',
        dateLabel: formatShortDate(o.created_at),
        createdAt: o.created_at,
        amount: Number(o.total || 0),
        dueAmount: Number(o.due_amount ?? o.total ?? 0),
        method: reqItem?.method || null,
        operator: reqItem?.operator || null,
        methodLabel: '',
        reference: null,
        cashierName: null,
        requestItem: reqItem,
      }
    })

  return [...unpaidCards, ...paidCards].filter((card) => {
    if (activeStatusTab.value === 'unpaid' && card.isPaid) return false
    if (activeStatusTab.value === 'paid' && !card.isPaid) return false

    if (channelFilter.value === 'all') return true
    if (!card.isPaid) return false
    if (channelFilter.value === 'cash') return card.method === 'cash'
    if (channelFilter.value === 'card') return card.method === 'card'
    return card.operator === channelFilter.value
  })
})

const openInvoiceModal = (card) => {
  const matchedOrder = (orders.value || []).find(
    (o) => `#${o.order_number}` === card.orderNumber || o.id === card.orderId,
  )

  const rawItems = Array.isArray(matchedOrder?.items)
    ? matchedOrder.items.map((it) => ({
        id: it.id,
        name: it.item_name || it.name || 'Article',
        quantity: Number(it.quantity || 1),
        total: Number(it.total_price ?? Number(it.unit_price || 0) * Number(it.quantity || 1)),
        note: it.notes || it.note || '',
      }))
    : []

  selectedInvoice.value = {
    isPaid: card.isPaid,
    invoiceNumber: card.invoiceNumber || `FA-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-0002`,
    issuedAt: card.createdAt || new Date().toISOString(),
    totalTtc: card.amount,
    paidAmount: card.isPaid ? card.amount : 0,
    items: rawItems,
    order: {
      id: matchedOrder?.id || card.orderId,
      order_number: card.orderNumber.replace(/^#/, ''),
      type: matchedOrder?.type || 'dine_in',
      tableNumber: matchedOrder?.table?.number || card.tableNumber || null,
      guestsCount: matchedOrder?.guest_count || 2,
      serverName: card.serverName,
      total: card.amount,
    },
    payment: {
      method: card.method,
      operator: card.operator,
      reference: card.reference,
      cashierName: card.cashierName,
    },
  }
}

const openValidateModal = (reqItem) => {
  selectedRequest.value = reqItem
}

const handleValidateRequest = async (payload) => {
  const reqItem = selectedRequest.value
  if (!reqItem) return
  const ok = await cashStore.validateCollectionRequest(reqItem.id, payload)
  if (ok) {
    toast.success(`Encaissement validé (${formatMoney(reqItem.total_amount)})`)
    selectedRequest.value = null
  }
}

const openMobileMoneyModal = async () => {
  await cashStore.loadPaymentNumbers()
  mobileMoneyModalOpen.value = true
}

const handleCreatePaymentNumber = async (payload) => {
  const ok = await cashStore.createPaymentNumber(payload)
  if (ok) toast.success('Numéro Mobile Money ajouté')
}

const handleTogglePaymentNumber = async (item) => {
  const ok = await cashStore.togglePaymentNumber(item)
  if (ok) toast.success('Statut du numéro mis à jour')
}

const handleDeletePaymentNumber = async (id) => {
  const ok = await cashStore.deletePaymentNumber(id)
  if (ok) toast.success('Numéro supprimé')
}

const openZReportModal = async () => {
  await cashStore.loadZReport()
  zReportModalOpen.value = true
}

const handleCloseZReport = async (payload) => {
  const ok = await cashStore.closeZReport(payload)
  if (ok) toast.success('Rapport Z clôturé')
}

const { subscribeRestaurant, disconnect: disconnectEcho } = useEcho()
const restaurantId = computed(() => authStore.user?.restaurant_id ?? null)

watch(
  restaurantId,
  async (id) => {
    disconnectEcho()
    if (!id) return
    const reload = () => cashStore.handleRealtimeEvent()
    const channel = await subscribeRestaurant(id, {
      'collection.request.created': reload,
      'collection.request.validated': reload,
      'collection.request.cancelled': reload,
      'order.created': reload,
      'order.status.changed': reload,
      'payment.processed': reload,
    })
    if (channel) cashStore.refreshAll()
  },
  { immediate: true },
)

onMounted(() => {
  cashStore.refreshAll()
  cashStore.loadPaymentNumbers()
})

onBeforeUnmount(() => {
  disconnectEcho()
})
</script>

<style scoped>
.cash-view { display: flex; flex-direction: column; gap: 18px; padding: 26px 32px; min-height: 100vh; background: var(--bg); color: var(--text); }
.cv-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.cv-title-block { display: flex; align-items: flex-start; gap: 14px; }
.cv-icon-box { width: 46px; height: 46px; display: grid; place-items: center; border-radius: 14px; background: rgba(109, 40, 217, 0.1); color: #6d28d9; }
.cv-title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.cv-head h1 { margin: 0 0 4px; font-size: 26px; }
.cv-head h1 span { color: #6d28d9; }
.cv-head p { margin: 0; font-size: 13px; color: var(--text-muted); }
.cv-badge-purple { padding: 4px 12px; border-radius: 99px; background: rgba(109, 40, 217, 0.12); color: #6d28d9; font-size: 12px; font-weight: 700; }
.cv-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.cv-kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.cv-kpi { display: flex; flex-direction: column; gap: 6px; padding: 18px 20px; border-radius: 16px; background: var(--surface); border: 1.5px solid var(--border); }
.cv-kpi--purple { border-color: rgba(109, 40, 217, 0.25); }
.cv-kpi--green { border-color: rgba(16, 185, 129, 0.35); }
.cv-kpi--amber { border-color: rgba(245, 158, 11, 0.35); }
.cv-kpi-top { display: flex; justify-content: space-between; align-items: center; font-size: 13px; font-weight: 700; }
.cv-kpi--purple .cv-kpi-top { color: #5b21b6; }
.cv-kpi--green .cv-kpi-top { color: #047857; }
.cv-kpi--amber .cv-kpi-top { color: #b45309; }
.cv-kpi-ico { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; }
.cv-kpi--purple .cv-kpi-ico { background: rgba(109, 40, 217, 0.1); color: #6d28d9; }
.cv-kpi--green .cv-kpi-ico { background: rgba(16, 185, 129, 0.12); color: #059669; }
.cv-kpi--amber .cv-kpi-ico { background: rgba(245, 158, 11, 0.12); color: #d97706; }
.cv-kpi strong { font-size: 26px; font-weight: 800; }
.cv-kpi--green strong { color: #059669; }
.cv-kpi small { font-size: 12px; color: var(--text-muted); }

.cv-panel { display: flex; flex-direction: column; gap: 14px; padding: 22px; border-radius: 18px; background: var(--surface); border: 1px solid var(--border); }
.cv-panel-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
.cv-panel-title { display: flex; align-items: flex-start; gap: 12px; }
.cv-sec-ico { width: 38px; height: 38px; border-radius: 11px; display: grid; place-items: center; flex-shrink: 0; }
.cv-sec-ico.is-amber { background: rgba(245, 158, 11, 0.14); color: #b45309; }
.cv-sec-ico.is-purple { background: rgba(109, 40, 217, 0.12); color: #6d28d9; }
.cv-inline-badges { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 3px; }
.cv-panel-head h2 { margin: 0; font-size: 18px; }
.cv-panel-head p { margin: 0; font-size: 12.5px; color: var(--text-muted); }
.cv-pill { padding: 3px 10px; border-radius: 99px; font-size: 11.5px; font-weight: 700; }
.cv-pill.is-amber { background: rgba(245, 158, 11, 0.14); color: #b45309; }

.cv-req-grid, .cv-hist-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.cv-req-card, .cv-hist-card { display: flex; flex-direction: column; justify-content: space-between; gap: 12px; padding: 16px; border: 1.5px solid var(--border); border-radius: 16px; background: var(--surface); }
.cv-req-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
.cv-ticket-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 4px; }
.cv-ticket-pill { padding: 3px 9px; border-radius: 8px; background: rgba(109, 40, 217, 0.12); color: #6d28d9; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; font-weight: 700; }
.cv-req-right { text-align: right; display: flex; flex-direction: column; }
.cv-amount { font-size: 18px; font-weight: 800; }
.cv-method-box { display: flex; flex-direction: column; gap: 6px; padding: 11px 12px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface-2); font-size: 12.5px; }
.cv-method-row { display: flex; justify-content: space-between; align-items: center; }
.cv-method-val { color: #6d28d9; }
.cv-wait-label { color: #b45309; font-style: italic; font-weight: 600; }
.cv-mm-detail { display: flex; flex-direction: column; gap: 2px; padding-top: 6px; border-top: 1px solid var(--border); }
.cv-op-inline { display: flex; align-items: center; gap: 6px; }

.cv-seg-tabs { display: flex; border: 1px solid var(--border); border-radius: 11px; overflow: hidden; background: var(--surface-2); }
.cv-seg-btn { padding: 7px 14px; border: 0; background: transparent; color: var(--text-muted); font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.cv-seg-btn.active { background: #3b0764; color: #fff; }

.cv-channel-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.cv-channel-label { font-size: 12.5px; font-weight: 600; color: var(--text-muted); margin-right: 4px; }
.cv-ch-pill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.cv-ch-pill.active { background: #3b0764; color: #fff; border-color: #3b0764; }

.cv-hist-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.cv-hist-meta-left { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; }
.cv-state-pill { padding: 3px 9px; border-radius: 99px; font-size: 11.5px; font-weight: 700; }
.cv-state-pill.is-unpaid { background: rgba(239, 68, 68, 0.12); color: #dc2626; }
.cv-state-pill.is-paid { background: rgba(16, 185, 129, 0.14); color: #059669; }
.cv-hist-amount { font-size: 22px; font-weight: 800; }
.cv-due-banner { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; border-radius: 11px; background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.2); font-size: 12.5px; }
.cv-due-banner strong { color: #dc2626; }
.cv-paid-box { display: flex; flex-direction: column; gap: 4px; padding: 11px 13px; border-radius: 12px; background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.25); font-size: 12.5px; }
.cv-paid-method { display: flex; align-items: center; gap: 6px; color: #047857; }
.cv-paid-ref, .cv-paid-by { color: var(--text-muted); font-size: 12px; }
.cv-card-btns { display: flex; gap: 8px; align-items: center; }
.cv-btn--grow { flex: 1; }
.cv-settled-pill { display: inline-flex; justify-content: center; align-items: center; padding: 9px 12px; border-radius: 10px; background: rgba(16, 185, 129, 0.14); color: #047857; font-size: 12.5px; font-weight: 700; }

.cv-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 9px 14px; border-radius: 10px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.cv-btn--full { width: 100%; }
.cv-btn--ghost { background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.cv-btn--primary { background: #3b0764; color: #fff; border: 0; }
.cv-btn--locked { background: var(--surface-2); color: var(--text-muted); border: 1px solid var(--border); cursor: not-allowed; }
.cv-btn:disabled { opacity: 0.7; }
.cv-muted { color: var(--text-muted); font-size: 12px; }
.cv-empty { margin: 0; padding: 18px; text-align: center; color: var(--text-muted); font-size: 13px; }

@media (max-width: 1080px) {
  .cv-kpis, .cv-req-grid, .cv-hist-grid { grid-template-columns: 1fr; }
}
</style>
