<template>
  <Transition name="modal">
    <div v-if="open" class="iv-overlay" @click="$emit('close')">
      <div class="iv-modal" role="dialog" aria-modal="true" @click.stop>
        <div class="iv-top">
          <strong>{{ view ? view.title : 'Facture' }}</strong>
          <div class="iv-actions">
            <template v-if="view">
              <button type="button" class="iv-btn" :disabled="pdfBusy" data-test="pdf-a4" @click="$emit('pdf', 'a4')">
                {{ pdfBusy ? 'Génération…' : 'PDF A4' }}
              </button>
              <button type="button" class="iv-btn iv-btn--ghost" :disabled="pdfBusy" data-test="pdf-ticket" @click="$emit('pdf', 'ticket')">
                Ticket 80 mm
              </button>
            </template>
            <button type="button" class="iv-x" aria-label="Fermer" data-test="close" @click="$emit('close')">✕</button>
          </div>
        </div>

        <div class="iv-scroll">
          <p v-if="loading" class="iv-state" data-test="loading">Génération de la facture…</p>

          <div v-else-if="error" class="iv-state iv-state--error" data-test="error">
            <p>Impossible de charger la facture.</p>
            <button type="button" class="iv-btn" data-test="retry" @click="$emit('retry')">Réessayer</button>
          </div>

          <div v-else-if="view" class="iv-ticket">
            <div class="iv-banner" :class="view.preview ? 'is-preview' : 'is-paid'">
              <strong>{{ view.banner }}</strong>
              <small v-if="view.bannerNote">{{ view.bannerNote }}</small>
            </div>

            <div class="iv-shop">
              <div class="iv-shop-name" data-test="restaurant-name">{{ view.restaurant.name }}</div>
              <div v-if="view.restaurant.address">{{ view.restaurant.address }}</div>
              <div v-if="view.restaurant.phone">Tél : {{ view.restaurant.phone }}</div>
              <div v-if="view.restaurant.ifu">IFU : {{ view.restaurant.ifu }}</div>
              <div v-if="view.restaurant.rccm">RCCM : {{ view.restaurant.rccm }}</div>
            </div>

            <div class="iv-dashed"></div>

            <div class="iv-meta">
              <div><span>FACTURE N° :</span><strong v-if="view.number" data-test="invoice-number">{{ view.number }}</strong><em v-else>[En attente de paiement]</em></div>
              <div><span>COMMANDE :</span><strong>{{ view.orderNumber }}</strong></div>
              <div><span>TYPE :</span><strong>{{ view.typeLabel }}</strong></div>
              <div><span>EMPLACEMENT :</span><strong>{{ view.placeLabel }}</strong></div>
              <div v-if="view.guests"><span>COUVERTS :</span><span>{{ view.guests }}</span></div>
              <div><span>DATE ÉMISSION :</span><span>{{ view.issuedAt }}</span></div>
              <div v-if="view.waiter"><span>SERVI PAR :</span><span>{{ view.waiter }}</span></div>
            </div>

            <div class="iv-dashed"></div>

            <div class="iv-items-head"><span>QTÉ · DÉSIGNATION</span><span>TOTAL</span></div>
            <div v-for="(item, index) in view.items" :key="index" class="iv-item">
              <div class="iv-item-main"><span>{{ item.label }}</span><strong>{{ item.total }}</strong></div>
              <div v-for="option in item.options" :key="option.name" class="iv-item-option">
                <span>↳ {{ option.name }}</span><span>{{ option.price }}</span>
              </div>
            </div>

            <div class="iv-dashed"></div>

            <div v-for="row in view.totalRows" :key="row.key" class="iv-total-row"><span>{{ row.label }}</span><span>{{ row.value }}</span></div>
            <div class="iv-total-main"><span>TOTAL TTC</span><strong data-test="total">{{ view.total }}</strong></div>
            <div v-if="view.paidAmount" class="iv-total-paid"><span>MONTANT RÉGLÉ</span><strong>{{ view.paidAmount }}</strong></div>

            <div class="iv-dashed"></div>

            <div v-for="(payment, index) in view.payments" :key="index" class="iv-payment">
              <div>MODE DE RÈGLEMENT : <strong>{{ payment.method }}</strong></div>
              <div v-if="payment.reference">Réf Transaction : <strong>{{ payment.reference }}</strong></div>
              <div v-if="payment.cashier">Encaissé par : <strong>{{ payment.cashier }}</strong><template v-if="payment.time"> · {{ payment.time }}</template></div>
            </div>
            <div class="iv-status" :class="view.preview ? 'is-preview' : 'is-paid'">{{ view.status }}</div>

            <p class="iv-thanks">MERCI DE VOTRE VISITE ET À TRÈS BIENTÔT !</p>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed } from 'vue'
import { receiptView } from '@/utils/cashDisplay'

const props = defineProps({
  open: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  error: { type: Boolean, default: false },
  receipt: { type: Object, default: null },
  pdfBusy: { type: Boolean, default: false },
})

defineEmits(['close', 'retry', 'pdf'])

const view = computed(() => receiptView(props.receipt))
</script>

<style scoped>
.iv-overlay { position: fixed; inset: 0; z-index: 1060; display: grid; place-items: center; padding: 16px; background: rgba(15, 10, 25, 0.55); }
.iv-modal { width: 100%; max-width: 460px; max-height: 92vh; display: flex; flex-direction: column; overflow: hidden; border-radius: 22px; background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.iv-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 18px; border-bottom: 1px solid var(--border); font-size: 14px; }
.iv-actions { display: flex; align-items: center; gap: 8px; }
.iv-btn { padding: 7px 12px; border: 0; border-radius: 10px; background: var(--brand-button); color: #fff; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
.iv-btn--ghost { background: var(--surface-2); color: var(--text); border: 1px solid var(--border); }
.iv-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.iv-x { border: 0; background: transparent; color: var(--text-muted); font-size: 16px; cursor: pointer; }
.iv-scroll { padding: 18px; overflow-y: auto; background: var(--surface-2); }
.iv-state { margin: 0; padding: 36px 16px; text-align: center; font-size: 13px; color: var(--text-muted); }
.iv-state--error { display: flex; flex-direction: column; align-items: center; gap: 12px; color: var(--danger); }
.iv-state--error p { margin: 0; }
/* Le ticket reste « papier blanc » dans les deux thèmes, comme une vraie facture */
.iv-ticket { padding: 20px 18px; border-radius: 16px; background: #fff; color: #1f2937; border: 1px solid #e5e7eb; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; }
.iv-banner { display: flex; flex-direction: column; gap: 2px; margin-bottom: 14px; padding: 9px 12px; border-radius: 12px; text-align: center; font-size: 12px; }
.iv-banner small { font-size: 11px; font-weight: 400; }
.iv-banner.is-paid { background: #ecfdf5; border: 1px solid #a7f3d0; color: #047857; }
.iv-banner.is-preview { background: #fffbeb; border: 1px solid #fde68a; color: #b45309; }
.iv-shop { text-align: center; line-height: 1.5; color: #6b7280; }
.iv-shop-name { font-size: 16px; font-weight: 900; color: #111827; }
.iv-dashed { border-top: 1px dashed #d1d5db; margin: 12px 0; }
.iv-meta { display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; }
.iv-meta > div { display: flex; justify-content: space-between; gap: 8px; }
.iv-meta > div > span:first-child { color: #6b7280; }
.iv-meta em { color: #9ca3af; }
.iv-items-head { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 11px; font-weight: 700; color: #6b7280; }
.iv-item { margin-bottom: 8px; }
.iv-item-main { display: flex; justify-content: space-between; gap: 10px; }
.iv-item-option { display: flex; justify-content: space-between; padding-left: 10px; font-size: 11px; color: #6b7280; }
.iv-total-row { display: flex; justify-content: space-between; margin-bottom: 4px; color: #4b5563; }
.iv-total-main { display: flex; justify-content: space-between; align-items: center; margin-top: 6px; font-size: 14px; font-weight: 800; color: #111827; }
.iv-total-main strong { color: #6d28d9; font-size: 15px; }
.iv-total-paid { display: flex; justify-content: space-between; margin-top: 2px; font-weight: 800; color: #059669; }
.iv-payment { margin-bottom: 8px; text-align: center; font-size: 11.5px; color: #4b5563; line-height: 1.5; }
.iv-status { margin-top: 6px; text-align: center; font-size: 11.5px; font-weight: 800; }
.iv-status.is-paid { color: #059669; }
.iv-status.is-preview { padding: 8px; border-radius: 10px; background: #fffbeb; border: 1px solid #fde68a; color: #b45309; }
.iv-thanks { margin: 16px 0 0; text-align: center; font-size: 11px; font-weight: 800; color: #111827; }
/* ── Téléphone : plein écran ── */
@media (max-width: 720px) {
  .iv-overlay { padding: 0; place-items: stretch; }
  .iv-modal { max-width: none; max-height: 100vh; max-height: 100dvh; height: 100vh; height: 100dvh; border-radius: 0; border-width: 0; }
  .iv-top { flex-wrap: wrap; padding: 12px 14px; }
  .iv-actions { flex-wrap: wrap; width: 100%; }
  .iv-btn { flex: 1; min-height: 44px; }
  .iv-x { min-width: 44px; min-height: 44px; }
  .iv-scroll { padding: 12px; }
}
</style>
