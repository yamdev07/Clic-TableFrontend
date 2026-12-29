<template>
  <div class="cash-view">
    <CashHeader
      :pending-count="pendingQueue.length"
      :open-sessions-count="drawer.openCount"
      :loading="loading"
      @open-mobile-money="openMobileMoneyModal"
      @open-drawer="openDrawer()"
      @open-z="openZReportModal"
      @refresh="cashStore.refreshAll()"
    />

    <CashKpiCards :cards="kpis" />

    <CashDrawerSection :summary="drawer" :registers="registerCards" @manage="openDrawer()" @open-register="openDrawer" />

    <CashRequestsSection :queue="pendingQueue" :submitting="submittingValidation" @validate="openValidateModal" />
        <ZReportPanel :view="zView" :pdf-busy="zPdfBusy" @open="openZReportModal" @pdf="downloadZPdf" />

    <CashHistorySection
      :cards="historyCards"
      :has-more="hasMorePayments"
      :loading-more="loadingMorePayments"
      @collect="openCollect"
      @invoice="openInvoice"
      @load-more="cashStore.loadMorePayments()"
    />

    <CashDrawerModal
      :open="drawerOpen"
      :registers="registers"
      :sessions="registerSessions"
      :detail="sessionDetail"
      :initial-register-id="drawerRegisterPick"
      :restaurant-name="authStore.restaurantName"
      :user-name="authStore.userName"
      :user-role-label="authStore.userRoleLabel"
      :can-manage-registers="authStore.isAdmin || authStore.isManager"
      :submitting="submittingSession"
      :handlers="drawerHandlers"
      @close="closeDrawerModal"
    />

    <ValidateCollectionModal
      :request-item="selectedRequest"
      :cashier-name="authStore.user?.name || ''"
      :session-target="sessionTarget"
      :submitting="submittingValidation"
      @close="selectedRequest = null"
      @confirm="handleValidateRequest"
    />

    <DirectPaymentModal
      :card="directCard"
      :cashier-name="authStore.user?.name || ''"
      :session-target="sessionTarget"
      :submitting="submittingPayment"
      @close="directCard = null"
      @confirm="handleDirectPayment"
    />

        <MobileMoneyModal
      :open="mobileMoneyModalOpen"
      :numbers="paymentNumbers"
      :submitting="submittingSession"
      :handlers="numberHandlers"
      @close="mobileMoneyModalOpen = false"
    />

         <ZReportModal
      :open="zReportModalOpen"
      :view="zView"
      :archive="archiveView"
      :history="zHistory"
      :cashier-name="authStore.userName"
      :submitting="submittingSession"
      :pdf-busy="zPdfBusy"
      @close="closeZReportModal"
      @close-z="handleCloseZReport"
      @pdf="downloadZPdf"
      @select-archive="cashStore.loadZArchive($event)"
      @clear-archive="cashStore.clearZArchive()"
    />

    <InvoiceModal
      :open="invoice.open"
      :loading="invoice.loading"
      :error="invoice.error"
      :receipt="invoice.receipt"
      :pdf-busy="invoice.pdfBusy"
      @close="closeInvoice"
      @retry="loadInvoice"
      @pdf="downloadReceiptPdf"
    />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { toast } from '@/composables/useNotif'
import { useEcho } from '@/composables/useEcho'
import { useAuthStore } from '@/stores/auth'
import { useCashStore } from '@/stores/cash'
import ValidateCollectionModal from '@/components/cash/ValidateCollectionModal.vue'
import DirectPaymentModal from '@/components/cash/DirectPaymentModal.vue'
import MobileMoneyModal from '@/components/cash/MobileMoneyModal.vue'
import ZReportModal from '@/components/cash/ZReportModal.vue'
import ZReportPanel from '@/components/cash/ZReportPanel.vue'
import { archiveToReport, historyRows, zReportView } from '@/utils/zReport'
import InvoiceModal from '@/components/cash/InvoiceModal.vue'
import CashHeader from '@/components/cash/CashHeader.vue'
import CashKpiCards from '@/components/cash/CashKpiCards.vue'
import CashDrawerSection from '@/components/cash/CashDrawerSection.vue'
import CashRequestsSection from '@/components/cash/CashRequestsSection.vue'
import CashHistorySection from '@/components/cash/CashHistorySection.vue'
import CashDrawerModal from '@/components/cash/CashDrawerModal.vue'
import { cashSessionTarget, drawerSummary, formatMoney, kpiCards, registerCard } from '@/utils/cashDisplay'
import { saveBlob } from '@/utils/download'

const authStore = useAuthStore()
const cashStore = useCashStore()

const {
  pendingQueue,
  historyCards,
  hasMorePayments,
  loadingMorePayments,
  registers,
  registerSessions,
  sessionDetail,
  loaded,
  summary,
  paymentNumbers,
   zReport,
  zArchive,
  closedZReports,
  loading,
  submittingValidation,
  submittingPayment,
  submittingSession,
} = storeToRefs(cashStore)

const selectedRequest = ref(null)
const directCard = ref(null)
const mobileMoneyModalOpen = ref(false)
const zReportModalOpen = ref(false)

const kpis = computed(() => kpiCards(summary.value, loaded.value))
const drawer = computed(() =>
  drawerSummary(registers.value, loaded.value ? (summary.value.require_open_session ?? null) : null),
)
const registerCards = computed(() => registers.value.map(registerCard))
const sessionTarget = computed(() =>
  cashSessionTarget(
    registers.value,
    authStore.user?.id ?? null,
    loaded.value ? (summary.value.require_open_session ?? null) : null,
    authStore.user?.role === 'cashier',
  ),
)

// ── Fond de caisse ──
const drawerOpen = ref(false)
const drawerRegisterPick = ref(null)

const openDrawer = (registerId = null) => {
  drawerRegisterPick.value = typeof registerId === 'string' ? registerId : null
  drawerOpen.value = true
}

const closeDrawerModal = () => {
  drawerOpen.value = false
  cashStore.closeDrawer()
}

const withToast = (call, message) => async (...args) => {
  const ok = await call(...args)
  if (ok) toast.success(message)
  return ok
}

const downloadSessionPdf = async (sessionId, code) => {
  const blob = await cashStore.downloadSessionPdf(sessionId)
  if (!blob) return false
  saveBlob(blob, `Rapport_Caisse_${code || sessionId}.pdf`)
  return true
}

const drawerHandlers = {
  selectRegister: (id) => cashStore.loadRegisterSessions(id),
  loadDetail: (id) => cashStore.loadSessionDetail(id),
  openSession: withToast((payload) => cashStore.openSession(payload), 'Session de caisse ouverte'),
  addMovement: withToast((sessionId, payload) => cashStore.addMovement(sessionId, payload), 'Mouvement enregistré'),
  closeSession: withToast((sessionId, payload) => cashStore.closeSession(sessionId, payload), 'Session clôturée'),
  createRegister: withToast((payload) => cashStore.createRegister(payload), 'Caisse créée'),
  downloadPdf: downloadSessionPdf,
}

// ── Encaissement : demande du serveur ou encaissement direct ──
const openValidateModal = (requestItem) => {
  selectedRequest.value = requestItem
}

// « Encaisser » sur une carte de l'historique : validation si le serveur a fait une demande, sinon encaissement direct
const openCollect = (card) => {
  if (card.collectState === 'request') selectedRequest.value = card.requestItem
  else if (card.collectState === 'direct') directCard.value = card
}

const handleValidateRequest = async (payload) => {
  const requestItem = selectedRequest.value
  if (!requestItem) return
  const ok = await cashStore.validateCollectionRequest(requestItem.id, payload)
  if (ok) {
    toast.success(`Encaissement validé (${formatMoney(requestItem.total_amount)})`)
    selectedRequest.value = null
  }
}

const handleDirectPayment = async (payload) => {
  const card = directCard.value
  if (!card) return
  const ok = await cashStore.createOrderPayment(card.orderId, payload)
  if (ok) {
    toast.success(`Encaissement enregistré (${formatMoney(card.dueAmount)})`)
    directCard.value = null
  }
}

// ── Facture ──
const invoice = reactive({ open: false, loading: false, error: false, receipt: null, card: null, pdfBusy: false })
let invoiceToken = 0

const loadInvoice = async () => {
  const card = invoice.card
  if (!card) return
  const token = ++invoiceToken
  invoice.loading = true
  invoice.error = false
  invoice.receipt = null
  const receipt = await cashStore.loadReceipt(card.orderId, { preview: !card.isPaid })
  if (token !== invoiceToken) return
  invoice.loading = false
  invoice.receipt = receipt
  invoice.error = !receipt
}

const openInvoice = (card) => {
  if (!card.orderId) return
  invoice.card = card
  invoice.open = true
  loadInvoice()
}

const closeInvoice = () => {
  invoiceToken++
  invoice.open = false
  invoice.loading = false
  invoice.receipt = null
  invoice.card = null
}

const downloadReceiptPdf = async (format) => {
  const card = invoice.card
  if (!card || invoice.pdfBusy) return
  invoice.pdfBusy = true
  try {
    const blob = await cashStore.downloadReceiptPdf(card.orderId, { preview: !card.isPaid, format })
    if (blob) {
      const name = invoice.receipt?.receipt_number || card.orderNumber.replace(/^#/, '')
      saveBlob(blob, `Facture_${name}${format === 'ticket' ? '_ticket' : ''}.pdf`)
    }
  } finally {
    invoice.pdfBusy = false
  }
}

// ── Numéros Mobile Money et Rapport Z (anciennes fenêtres, refaites aux lots suivants) ──
const openMobileMoneyModal = async () => {
  await cashStore.loadPaymentNumbers()
  mobileMoneyModalOpen.value = true
}
const numberHandlers = {
  create: withToast((payload) => cashStore.createPaymentNumber(payload), 'Numéro Mobile Money ajouté'),
  toggle: withToast((item) => cashStore.togglePaymentNumber(item), 'Statut du numéro mis à jour'),
  remove: withToast((id) => cashStore.deletePaymentNumber(id), 'Numéro supprimé'),
}

const zView = computed(() => zReportView(zReport.value))
const archiveView = computed(() => zReportView(archiveToReport(zArchive.value)))
const zHistory = computed(() => historyRows(closedZReports.value))
const zPdfBusy = ref(false)

const openZReportModal = async () => {
  zReportModalOpen.value = true
  await cashStore.loadZReport()
}

const closeZReportModal = () => {
  zReportModalOpen.value = false
  cashStore.clearZArchive()
}

const handleCloseZReport = async () => {
  const date = zReport.value?.date
  if (!date) return
  const ok = await cashStore.closeZReport({ date })
  if (ok) toast.success('Rapport Z clôturé')
}

const downloadZPdf = async ({ format = 'a4', date = null, code = '' } = {}) => {
  if (zPdfBusy.value) return
  zPdfBusy.value = true
  try {
    const blob = await cashStore.downloadZPdf({ format, date })
    if (blob) saveBlob(blob, `Rapport_Z_${code || date || 'jour'}${format === 'ticket' ? '_ticket' : ''}.pdf`)
  } finally {
    zPdfBusy.value = false
  }
}

// ── Temps réel et rechargement de secours ──
const { subscribeRestaurant, disconnect: disconnectEcho } = useEcho()
const restaurantId = computed(() => authStore.user?.restaurant_id ?? null)

watch(
  restaurantId,
  async (id) => {
    disconnectEcho()
    if (!id) return
    const reload = () => cashStore.handleRealtimeEvent()
    const channel = await subscribeRestaurant(id, {
      'cash.updated': reload,
      'order.status.changed': reload,
    })
    if (channel) cashStore.refreshAll()
  },
  { immediate: true },
)

onMounted(() => {
  cashStore.refreshAll()
  cashStore.startAutoRefresh(20000)
})

onBeforeUnmount(() => {
  cashStore.closeDrawer()
  cashStore.stopAutoRefresh()
  disconnectEcho()
})
</script>

<style scoped>
.cash-view {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 26px 32px;
  min-height: 100vh;
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-sans);
}
/* ── Téléphone ── */
@media (max-width: 720px) {
  .cash-view { padding: 16px 12px 32px; gap: 14px; }
}
/* ── Mode sombre : fond crème (cet onglet seulement) ── */
:global([data-theme="dark"] .cash-view) {
  background: #F3EBDD;
  color: #1F3D2B;
}
</style>
