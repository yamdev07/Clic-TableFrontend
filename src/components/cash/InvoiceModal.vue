<template>
  <Transition name="modal">
    <div v-if="invoiceData" class="inv-overlay" @click="$emit('close')">
      <div class="inv-modal" @click.stop>
        <!-- Barre supérieure modale -->
        <div class="inv-topbar no-print">
          <div class="inv-topbar-title">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
            <strong>{{ isPaid ? 'Facture Définitive Client' : 'Aperçu Facture Provisoire' }}</strong>
          </div>

          <div class="inv-topbar-actions">
            <button type="button" class="inv-print-btn" @click="triggerPrint">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
              <span>Imprimer</span>
            </button>
            <button type="button" class="inv-close-btn" aria-label="Fermer" @click="$emit('close')">✕</button>
          </div>
        </div>

        <!-- Corps ticket -->
        <div class="inv-scroll">
          <div class="inv-ticket">
            <!-- Bandeau statut -->
            <div v-if="isPaid" class="inv-status-banner is-certified">
              <span class="inv-check-dot">✓</span>
              <span>FACTURE CERTIFIÉE &amp; FIGÉE</span>
            </div>
            <div v-else class="inv-status-banner is-provisional">
              <div class="inv-prov-head">
                <span class="inv-clock-dot">🕒</span>
                <strong>APERÇU PROVISOIRE (?PREVIEW=1)</strong>
              </div>
              <small>Commande non payée · Numéro officiel attribué après encaissement</small>
            </div>

            <!-- En-tête établissement -->
            <div class="inv-shop">
              <div class="inv-shop-name">{{ restaurant.name }}</div>
              <div v-if="restaurant.tagline" class="inv-shop-sub">{{ restaurant.tagline }}</div>
              <div v-if="restaurant.address" class="inv-shop-sub">{{ restaurant.address }}</div>
              <div v-if="restaurant.phone" class="inv-shop-sub">Tél : {{ restaurant.phone }}</div>

              <div v-if="restaurant.ifu || restaurant.rccm" class="inv-legal-box">
                <div v-if="restaurant.ifu">IFU : <strong>{{ restaurant.ifu }}</strong></div>
                <div v-if="restaurant.rccm">RCCM : <strong>{{ restaurant.rccm }}</strong></div>
              </div>
            </div>

            <div class="inv-dashed"></div>

            <!-- Métadonnées commande -->
            <div class="inv-meta">
              <div class="inv-meta-row">
                <span>FACTURE N° :</span>
                <span v-if="isPaid" class="inv-invoice-num">{{ invoiceNumber }}</span>
                <em v-else class="inv-pending-num">[En attente de paiement]</em>
              </div>
              <div class="inv-meta-row">
                <span>COMMANDE :</span>
                <strong>#{{ order.order_number }}</strong>
              </div>
              <div class="inv-meta-row">
                <span>TYPE :</span>
                <strong>{{ orderTypeLabel }}</strong>
              </div>
              <div class="inv-meta-row">
                <span>TABLE :</span>
                <strong>{{ tableLabel }}</strong>
              </div>
              <div class="inv-meta-row">
                <span>COUVERTS :</span>
                <span>{{ guestsCount }} pers.</span>
              </div>
              <div class="inv-meta-row">
                <span>DATE ÉMISSION :</span>
                <span>{{ emissionDate }}</span>
              </div>
              <div class="inv-meta-row">
                <span>SERVI PAR :</span>
                <span>{{ serverName }}</span>
              </div>
            </div>

            <div class="inv-dashed"></div>

            <!-- Articles -->
            <div class="inv-items-head">
              <span>QTÉ · DÉSIGNATION</span>
              <span>TOTAL</span>
            </div>

            <div class="inv-items-list">
              <div v-for="(item, idx) in items" :key="item.id || idx" class="inv-item-block">
                <div class="inv-item-main">
                  <span class="inv-item-title">
                    <strong>{{ item.quantity }}x</strong> {{ item.name }}
                  </span>
                  <strong class="inv-item-price">{{ formatMoney(item.total) }}</strong>
                </div>
                <div v-if="item.note" class="inv-item-note">
                  <span>↳ {{ item.note }}</span>
                  <span class="inv-note-tag">Inclus</span>
                </div>
              </div>
            </div>

            <div class="inv-dotted"></div>

            <!-- Totaux -->
            <div class="inv-totals">
              <div class="inv-tot-row">
                <span>Sous-total HT</span>
                <span>{{ formatMoney(subtotalHt) }}</span>
              </div>
              <div class="inv-tot-row">
                <span>TVA ({{ taxRate }} %)</span>
                <span>{{ formatMoney(taxAmount) }}</span>
              </div>
              <div class="inv-tot-row">
                <span>Frais de service ({{ serviceRate }} %)</span>
                <span>{{ formatMoney(serviceAmount) }}</span>
              </div>

              <div class="inv-tot-main">
                <span>TOTAL TTC</span>
                <strong class="inv-purple-total">{{ formatMoney(totalTtc) }}</strong>
              </div>

              <div v-if="isPaid" class="inv-tot-paid">
                <span>MONTANT RÉGLÉ</span>
                <strong>{{ formatMoney(paidAmount) }}</strong>
              </div>
            </div>

            <div class="inv-dashed"></div>

            <!-- Bloc paiement (Payé vs Provisoire) -->
            <template v-if="isPaid">
              <div class="inv-payment-block">
                <div class="inv-pay-method-line">
                  <span>MODE DE RÈGLEMENT :</span>
                  <span class="inv-op-chip">
                    <OperatorLogo v-if="payment.operator" :operator="payment.operator" size="xs" />
                    <strong>{{ paymentMethodUpper }}</strong>
                  </span>
                </div>

                <div v-if="payment.reference" class="inv-ref-box">
                  Réf Transaction : <strong>{{ payment.reference }}</strong>
                </div>

                <div class="inv-cashier-line">
                  Encaissé par : <strong>{{ payment.cashierName || 'Caissière' }}</strong>
                </div>

                <div class="inv-settled-foot">
                  <span>✓ PAYÉ INTÉGRALEMENT · QUITTANCE VALIDÉE</span>
                </div>
              </div>
              <div class="inv-dashed"></div>
            </template>

            <div v-else class="inv-awaiting-box">
              <span>🕒 EN ATTENTE DU RÈGLEMENT EN CAISSE</span>
            </div>

            <!-- QR Code & Footer -->
            <div class="inv-qr-wrap">
              <div class="inv-qr-box" aria-hidden="true">
                <svg width="56" height="56" viewBox="0 0 21 21" fill="#1e1b4b">
                  <rect x="1" y="1" width="7" height="7" rx="1" fill="none" stroke="#1e1b4b" stroke-width="1.6" />
                  <rect x="3" y="3" width="3" height="3" />
                  <rect x="13" y="1" width="7" height="7" rx="1" fill="none" stroke="#1e1b4b" stroke-width="1.6" />
                  <rect x="15" y="3" width="3" height="3" />
                  <rect x="1" y="13" width="7" height="7" rx="1" fill="none" stroke="#1e1b4b" stroke-width="1.6" />
                  <rect x="3" y="15" width="3" height="3" />
                  <rect x="10" y="2" width="1.5" height="4" />
                  <rect x="10" y="9" width="4" height="1.5" />
                  <rect x="2" y="10" width="5" height="1.5" />
                  <rect x="12" y="12" width="3" height="3" />
                  <rect x="17" y="12" width="3" height="2" />
                  <rect x="11" y="17" width="4" height="2.5" />
                  <rect x="17" y="16" width="3" height="4" />
                </svg>
              </div>
              <div class="inv-thanks">MERCI DE VOTRE VISITE ET À TRÈS BIENTÔT !</div>
              <div class="inv-footer-brand">Système de caisse certifié Clic&amp;Table POS · Bénin / Côte d'Ivoire</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed } from 'vue'
import OperatorLogo from '@/components/cash/OperatorLogo.vue'

const props = defineProps({
  invoiceData: { type: Object, default: null },
})

defineEmits(['close'])

const OPERATOR_LABELS = {
  mtn_momo: 'MTN MoMo',
  moov_money: 'Moov Money',
  celtiis_cash: 'Celtiis Cash',
}

const isPaid = computed(() => Boolean(props.invoiceData?.isPaid))

const restaurant = computed(() => ({
  name: props.invoiceData?.restaurant?.name || 'CHEZ AWA',
  tagline: props.invoiceData?.restaurant?.tagline || 'Gastronomie Ouest-Africaine & Grillades au Feu de Bois',
  address: props.invoiceData?.restaurant?.address || 'Plateau, Rue du Commerce, Immeuble Horizon, Abidjan',
  phone: props.invoiceData?.restaurant?.phone || '+225 07 88 12 34 56',
  ifu: props.invoiceData?.restaurant?.ifu || '0201810034567',
  rccm: props.invoiceData?.restaurant?.rccm || 'CI-ABJ-2022-B-12345',
}))

const order = computed(() => props.invoiceData?.order || {})

const invoiceNumber = computed(() => props.invoiceData?.invoiceNumber || 'FA-20261126-0002')

const orderTypeLabel = computed(() =>
  order.value.type === 'takeaway' || !order.value.tableNumber ? 'À EMPORTER' : 'SUR PLACE',
)

const tableLabel = computed(() =>
  order.value.tableNumber ? `Table #${order.value.tableNumber}` : 'Comptoir',
)

const guestsCount = computed(() => Number(order.value.guestsCount || 2))

const emissionDate = computed(() => {
  const raw = props.invoiceData?.issuedAt
  const d = raw ? new Date(raw) : new Date()
  if (Number.isNaN(d.getTime())) return '26/11/2026 à 12:02:00'
  const day = d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  return `${day} à ${time}`
})

const serverName = computed(() => order.value.serverName || 'Serveur')

const items = computed(() => {
  const list = props.invoiceData?.items || []
  if (list.length) return list
  return [
    {
      id: 'fallback-1',
      name: `Commande ${order.value.order_number || ''}`.trim(),
      quantity: 1,
      total: Number(order.value.total || 0),
      note: '',
    },
  ]
})

const totalTtc = computed(() => {
  if (props.invoiceData?.totalTtc != null) return Number(props.invoiceData.totalTtc)
  return Number(order.value.total || 0)
})

const taxRate = computed(() => Number(props.invoiceData?.taxRate ?? 18))
const serviceRate = computed(() => Number(props.invoiceData?.serviceRate ?? 5))

const subtotalHt = computed(() => {
  if (props.invoiceData?.subtotalHt != null) return Number(props.invoiceData.subtotalHt)
  const factor = 1 + taxRate.value / 100 + serviceRate.value / 100
  return Math.round(totalTtc.value / factor)
})

const taxAmount = computed(() => {
  if (props.invoiceData?.taxAmount != null) return Number(props.invoiceData.taxAmount)
  return Math.round((subtotalHt.value * taxRate.value) / 100)
})

const serviceAmount = computed(() => {
  if (props.invoiceData?.serviceAmount != null) return Number(props.invoiceData.serviceAmount)
  return Math.round((subtotalHt.value * serviceRate.value) / 100)
})

const paidAmount = computed(() => {
  if (props.invoiceData?.paidAmount != null) return Number(props.invoiceData.paidAmount)
  return totalTtc.value
})

const payment = computed(() => props.invoiceData?.payment || {})

const paymentMethodUpper = computed(() => {
  if (payment.value.method === 'cash') return 'ESPÈCES'
  if (payment.value.method === 'card') return 'CARTE BANCAIRE'
  const op = payment.value.operator
  return (OPERATOR_LABELS[op] || op || 'MOBILE MONEY').toUpperCase()
})

const formatMoney = (val) => {
  const n = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(val || 0))
  return `${n.replace(/\u202f/g, ' ')} F CFA`
}

const triggerPrint = () => {
  window.print()
}
</script>

<style scoped>
.inv-overlay {
  position: fixed;
  inset: 0;
  z-index: 1060;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(15, 10, 25, 0.52);
  backdrop-filter: blur(2px);
}

.inv-modal {
  width: 100%;
  max-width: 460px;
  max-height: 92vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #ffffff;
  color: #111827;
  border-radius: 22px;
  box-shadow: 0 24px 64px rgba(15, 10, 25, 0.28);
}

.inv-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 18px;
  border-bottom: 1px solid #eceaf2;
  background: #ffffff;
}

.inv-topbar-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #111827;
}

.inv-topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.inv-print-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: 0;
  border-radius: 10px;
  background: #6d28d9;
  color: #ffffff;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.inv-print-btn:hover {
  background: #5b21b6;
}

.inv-close-btn {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #6b7280;
  font-size: 16px;
  cursor: pointer;
}

.inv-close-btn:hover {
  background: #f3f4f6;
  color: #111827;
}

.inv-scroll {
  padding: 18px;
  overflow-y: auto;
  background: #f6f5fa;
}

.inv-ticket {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 16px;
  padding: 20px 18px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  color: #1f2937;
}

.inv-status-banner {
  border-radius: 12px;
  padding: 10px 12px;
  text-align: center;
  margin-bottom: 16px;
}

.inv-status-banner.is-certified {
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #047857;
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.inv-status-banner.is-provisional {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #b45309;
  font-family: inherit;
}

.inv-prov-head {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 800;
}

.inv-status-banner.is-provisional small {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: #d97706;
}

.inv-shop {
  text-align: center;
  margin-bottom: 14px;
}

.inv-shop-name {
  font-family: inherit;
  font-size: 16px;
  font-weight: 900;
  color: #111827;
  margin-bottom: 4px;
}

.inv-shop-sub {
  font-family: inherit;
  font-size: 11px;
  color: #6b7280;
  line-height: 1.45;
}

.inv-legal-box {
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  font-size: 11px;
  color: #374151;
  line-height: 1.5;
}

.inv-dashed {
  border-top: 1px dashed #d1d5db;
  margin: 14px 0;
}

.inv-dotted {
  border-top: 1px dotted #d1d5db;
  margin: 14px 0;
}

.inv-meta {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 11.5px;
}

.inv-meta-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.inv-meta-row > span:first-child {
  color: #6b7280;
}

.inv-invoice-num {
  background: #ede9fe;
  color: #6d28d9;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 11px;
}

.inv-pending-num {
  color: #9ca3af;
  font-size: 11px;
}

.inv-items-head {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  font-weight: 700;
  color: #6b7280;
  margin-bottom: 8px;
}

.inv-items-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.inv-item-main {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  font-size: 12px;
}

.inv-item-title {
  color: #111827;
}

.inv-item-price {
  white-space: nowrap;
  color: #111827;
}

.inv-item-note {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #6b7280;
  padding-left: 10px;
  margin-top: 2px;
}

.inv-totals {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
}

.inv-tot-row {
  display: flex;
  justify-content: space-between;
  color: #4b5563;
}

.inv-tot-main {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 6px;
  padding-top: 6px;
  font-size: 14px;
  font-weight: 800;
  color: #111827;
}

.inv-purple-total {
  color: #6d28d9;
  font-size: 15px;
}

.inv-tot-paid {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 800;
  color: #059669;
  margin-top: 2px;
}

.inv-payment-block {
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-family: inherit;
}

.inv-pay-method-line {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 11px;
  font-weight: 700;
  color: #6b7280;
}

.inv-op-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: 8px;
  background: #fff7ed;
  border: 1px solid #fed7aa;
  color: #c2410c;
  font-size: 11px;
}

.inv-ref-box {
  align-self: center;
  padding: 4px 10px;
  border-radius: 7px;
  background: #f3f4f6;
  font-size: 11.5px;
  color: #1f2937;
}

.inv-cashier-line {
  font-size: 11.5px;
  color: #6b7280;
}

.inv-settled-foot {
  font-size: 11px;
  font-weight: 800;
  color: #059669;
  margin-top: 2px;
}

.inv-awaiting-box {
  padding: 10px 12px;
  border-radius: 10px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #b45309;
  text-align: center;
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 800;
}

.inv-qr-wrap {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 8px;
  font-family: inherit;
}

.inv-qr-box {
  padding: 8px;
  border-radius: 10px;
  background: #f3f4f6;
  border: 1px solid #e5e7eb;
}

.inv-thanks {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: #111827;
}

.inv-footer-brand {
  font-size: 10.5px;
  color: #9ca3af;
}

@media print {
  .no-print,
  .inv-topbar {
    display: none !important;
  }

  .inv-overlay {
    position: static;
    background: #ffffff;
    padding: 0;
  }

  .inv-modal {
    box-shadow: none;
    max-height: none;
    max-width: 100%;
  }

  .inv-scroll {
    background: #ffffff;
    padding: 0;
    overflow: visible;
  }

  .inv-ticket {
    border: 0;
    padding: 0;
  }
}
</style>
