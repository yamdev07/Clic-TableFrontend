<template>
  <Transition name="modal">
    <div v-if="open" class="zm-overlay" @click="$emit('close')">
      <div class="zm-modal" role="dialog" aria-modal="true" @click.stop>
        <header class="zm-head">
          <div class="zm-title">
            <span class="zm-ico"><CashIcon name="receipt" :size="20" /></span>
            <div>
              <div class="zm-line">
                <h2>Rapport Z · Clôture Fiscale Journalière</h2>
                <span v-if="shown" class="zm-badge" data-test="badge">{{ shown.badge }}</span>
              </div>
              <p>Arrêté officiel des comptes · HT, TVA 18%, Service, transactions Mobile Money et identité fiscale</p>
            </div>
          </div>
          <div class="zm-tools">
            <div class="zm-tabs">
              <button type="button" :class="{ active: tab === 'a4' }" data-test="tab-a4" @click="tab = 'a4'">Vue Comptable A4</button>
              <button type="button" :class="{ active: tab === 'ticket' }" data-test="tab-ticket" @click="tab = 'ticket'">Ticket 80mm</button>
              <button type="button" :class="{ active: tab === 'history' }" data-test="tab-history" @click="tab = 'history'">Historique ({{ history.length }})</button>
            </div>
            <button type="button" class="zm-btn" :disabled="!shown || pdfBusy" data-test="pdf" @click="exportPdf">
              {{ pdfBusy ? 'Génération…' : 'Exporter en PDF' }}
            </button>
            <button type="button" class="zm-x" aria-label="Fermer" data-test="close" @click="$emit('close')">✕</button>
          </div>
        </header>

        <div class="zm-body">
          <div v-if="archive" class="zm-archive" data-test="archive-banner">
            <span>Rapport archivé du {{ archive.dateShort }}</span>
            <button type="button" data-test="back-today" @click="$emit('clear-archive')">Retour au rapport du jour</button>
          </div>

          <!-- Historique -->
          <div v-if="tab === 'history'" class="zm-history">
            <div class="zm-history-head">
              <div>
                <h3>HISTORIQUE DES CLÔTURES Z ARCHIVÉES</h3>
                <p>Registre officiel chronologique de toutes les clôtures journalières</p>
              </div>
              <span class="zm-count">{{ history.length }} rapport(s) archivé(s)</span>
            </div>
            <p v-if="!history.length" class="zm-empty">Aucune clôture archivée pour le moment.</p>
            <button
              v-for="row in history"
              :key="row.id"
              type="button"
              class="zm-hrow"
              data-test="history-row"
              @click="openArchive(row.id)"
            >
              <div>
                <div class="zm-hrow-top">
                  <strong class="zm-seq">{{ row.sequenceLabel }}</strong>
                  <span class="zm-mono">({{ row.code }})</span>
                  <span class="zm-tag">Clôturé</span>
                </div>
                <div class="zm-muted">
                  Clôturé le {{ row.dateLabel }} à {{ row.closedAt }}<template v-if="row.closedBy"> par <strong>{{ row.closedBy }}</strong></template>
                  <template v-if="row.ifu"> · IFU : {{ row.ifu }}</template>
                </div>
                <div class="zm-muted">HT : <strong>{{ row.ht }}</strong> · TVA (18%) : <strong>{{ row.tax }}</strong> · Service (5%) : <strong>{{ row.service }}</strong></div>
              </div>
              <div class="zm-hrow-right"><strong>{{ row.total }}</strong><small>{{ row.tickets }}</small></div>
            </button>
          </div>

          <p v-else-if="!shown" class="zm-empty" data-test="loading">Chargement du rapport Z…</p>

          <!-- Vue comptable A4 -->
          <template v-else-if="tab === 'a4'">
            <div class="zm-id">
              <div>
                <small>IDENTITÉ FISCALE DE L’ÉTABLISSEMENT</small>
                <strong class="zm-name">{{ shown.restaurant.name }}</strong>
                <div class="zm-muted">{{ shown.restaurant.address }}<template v-if="shown.restaurant.phone"> · Tél : {{ shown.restaurant.phone }}</template></div>
                <div class="zm-mono zm-fiscal" data-test="fiscal">
                  N° IFU : {{ shown.restaurant.ifu || 'Non renseigné' }}<template v-if="shown.restaurant.rccm"> · RCCM : {{ shown.restaurant.rccm }}</template>
                </div>
              </div>
              <div class="zm-meta zm-mono">
                <div>Numéro séquentiel Z : <strong>N° {{ shown.sequenceNumber }}</strong></div>
                <div>Code Officiel : <strong>{{ shown.code }}</strong></div>
                <div>Date : <strong>{{ shown.dateLabel }}</strong></div>
                <div>Heure de clôture : <strong>{{ shown.closedInfo ? shown.closedInfo.at : 'Non clôturé' }}</strong></div>
                <div data-test="meta-cashier">Caissier(ère) : <strong>{{ shown.closedInfo?.by || cashierName }}</strong></div>
              </div>
            </div>

            <p v-if="shown.openSessionsWarning" class="zm-warn" data-test="open-warning">{{ shown.openSessionsWarning }}</p>

            <div class="zm-totals">
              <article v-for="card in shown.totalsCards" :key="card.key" class="zm-total" :class="{ main: card.key === 'ttc' }" :data-test="`totals-${card.key}`">
                <small>{{ card.title }}</small>
                <strong>{{ card.value }}</strong>
                <em>{{ card.caption }}</em>
              </article>
            </div>

            <div class="zm-two">
              <section class="zm-card">
                <h4>TRANSACTIONS MOBILE MONEY &amp; RÈGLEMENTS PAR OPÉRATEUR <small>Total {{ shown.totalPaid }}</small></h4>
                <div v-for="channel in shown.channels" :key="channel.key" class="zm-channel" :data-test="`channel-${channel.key}`">
                  <div class="zm-channel-left">
                    <OperatorLogo v-if="channel.isOperator" :operator="channel.key" size="sm" />
                    <span v-else class="zm-channel-ico"><CashIcon :name="channel.key === 'card' ? 'card' : 'cash'" :size="16" /></span>
                    <div>
                      <strong>{{ channel.label }}</strong>
                      <small>{{ channel.count }} transaction(s) · {{ channel.percentPrecise }} du total encaissé</small>
                    </div>
                  </div>
                  <strong>{{ channel.amount }}</strong>
                </div>
              </section>

              <div class="zm-stack">
                <section class="zm-card">
                  <h4>CONTRÔLE DU TIROIR-CAISSE PHYSIQUE</h4>
                  <p class="zm-status" :class="`is-${shown.drawerStatus.tone}`">{{ shown.drawerStatus.label }}</p>
                  <div v-for="line in shown.drawerLines" :key="line.key" class="zm-row zm-mono">
                    <span>{{ line.label }}</span><strong :class="line.tone ? `is-${line.tone}` : ''">{{ line.value }}</strong>
                  </div>
                  <div v-if="shown.drawerTotal" class="zm-row zm-row--big zm-mono" data-test="drawer-total">
                    <span>{{ shown.drawerTotal.label }}</span><strong>{{ shown.drawerTotal.value }}</strong>
                  </div>
                  <div v-if="shown.counted" class="zm-row zm-mono"><span>Comptage physique :</span><strong>{{ shown.counted }}</strong></div>
                </section>

                <section class="zm-card">
                  <h4>INDICATEURS DE PERFORMANCE</h4>
                  <div class="zm-kpis">
                    <div><small>TICKETS PAYÉS</small><strong>{{ shown.kpis.tickets }}</strong></div>
                    <div><small>PANIER MOYEN</small><strong>{{ shown.kpis.average }}</strong></div>
                    <div><small>COUVERTS SERVIS</small><strong>{{ shown.kpis.guests }}</strong></div>
                  </div>
                  <p v-if="shown.unclosed" class="zm-warn">{{ shown.unclosed.count }} commande(s) non clôturée(s) · {{ shown.unclosed.amount }}</p>
                </section>
              </div>
            </div>

            <section class="zm-card">
              <h4>JOURNAL DES TICKETS CLÔTURÉS (SÉQUENCE Z N° {{ shown.sequenceNumber }}) <small>{{ shown.tickets.length }} transaction(s)</small></h4>
              <div class="zm-scroll">
                <table class="zm-table">
                  <thead><tr><th>TICKET</th><th>HEURE</th><th>TABLE</th><th>SERVEUR</th><th>RÈGLEMENT</th><th>RÉF. TRANSACTION</th><th class="right">MONTANT TTC</th></tr></thead>
                  <tbody>
                    <tr v-for="(ticket, index) in shown.tickets" :key="index" data-test="ticket-row">
                      <td class="zm-mono"><strong>{{ ticket.orderNumber }}</strong></td>
                      <td>{{ ticket.time }}</td>
                      <td>{{ ticket.place }}</td>
                      <td>{{ ticket.waiter }}</td>
                      <td>{{ ticket.payment }}</td>
                      <td class="zm-mono">{{ ticket.reference }}</td>
                      <td class="right"><strong>{{ ticket.amount }}</strong></td>
                    </tr>
                    <tr v-if="!shown.tickets.length"><td colspan="7" class="zm-empty">Aucun ticket clôturé.</td></tr>
                  </tbody>
                </table>
              </div>
            </section>
          </template>

          <!-- Ticket 80 mm -->
          <div v-else class="zm-ticket zm-mono">
            <div class="zm-t-center">
              <strong class="zm-t-name">{{ shown.restaurant.name }}</strong>
              <div>{{ shown.restaurant.address }}</div>
              <div v-if="shown.restaurant.phone">Tél : {{ shown.restaurant.phone }}</div>
              <div v-if="shown.restaurant.ifu"><strong>N° IFU : {{ shown.restaurant.ifu }}</strong></div>
              <div v-if="shown.restaurant.rccm">RCCM : {{ shown.restaurant.rccm }}</div>
              <div class="zm-t-title">*** RAPPORT FISCAL Z - CLÔTURE DE CAISSE ***</div>
              <strong>SÉQUENCE N° {{ shown.sequenceNumber }}</strong>
              <div><strong>{{ shown.code }}</strong></div>
              <div>{{ shown.dateLabel }}</div>
              <div>Caissier(ère) : {{ shown.closedInfo?.by || cashierName }}</div>
            </div>
            <div class="zm-t-line"></div>
            <div class="zm-trow zm-t-bold"><span>TOTAL BRUT TTC ENCAISSÉ :</span><span>{{ shown.totalsCards[0].value }}</span></div>
            <div class="zm-trow"><span>CHIFFRE D’AFFAIRES NET HT :</span><span>{{ shown.totalsCards[1].value }}</span></div>
            <div class="zm-trow"><span>TVA COLLECTÉE (18 %) :</span><span>{{ shown.totalsCards[2].value }}</span></div>
            <div class="zm-trow"><span>FRAIS DE SERVICE (5 %) :</span><span>{{ shown.totalsCards[3].value }}</span></div>
            <div class="zm-trow"><span>Nombre de tickets émis :</span><span>{{ shown.kpis.tickets }}</span></div>
            <div class="zm-trow"><span>Panier moyen / ticket :</span><span>{{ shown.kpis.average }}</span></div>
            <div class="zm-t-line"></div>
            <div class="zm-t-bold">VENTILATION PAR OPÉRATEUR (COUNT) :</div>
            <div v-for="channel in shown.channels" :key="channel.key" class="zm-trow"><span>{{ channel.label }} :</span><span>{{ channel.amount }} ({{ channel.count }} tx)</span></div>
            <div class="zm-trow zm-t-bold"><span>TOTAL TOUS RÈGLEMENTS :</span><span>{{ shown.totalPaid }}</span></div>
            <div class="zm-t-line"></div>
            <div class="zm-t-bold">ÉTAT DU TIROIR-CAISSE :</div>
            <template v-if="shown.drawerTotal">
              <div v-for="line in shown.drawerLines" :key="line.key" class="zm-trow"><span>{{ line.label }}</span><span>{{ line.value }}</span></div>
              <div class="zm-trow zm-t-bold"><span>ESPÈCES EN CAISSE :</span><span>{{ shown.drawerTotal.value }}</span></div>
            </template>
            <div class="zm-trow" :class="`is-${shown.drawerStatus.tone}`"><span>{{ shown.drawerStatus.label }}</span></div>
            <div class="zm-t-line"></div>
            <div class="zm-t-center zm-t-small">
              <strong>{{ shown.closed ? `CLÔTURE FISCALE Z N° ${shown.sequenceNumber} VALIDÉE` : 'APERÇU — JOURNÉE NON CLÔTURÉE' }}</strong>
              <div>SYSTÈME CERTIFIÉ CLIC&amp;TABLE POS</div>
              <div>DOCUMENT FISCAL À CONSERVER POUR LA COMPTABILITÉ</div>
            </div>
          </div>
        </div>

        <footer class="zm-foot">
          <p v-if="shown?.closed" class="zm-ok" data-test="archived-note">Rapport Z N° {{ shown.sequenceNumber }} archivé</p>
        <p v-else class="zm-muted">
  La validation fige la clôture de cette date (1 clôture par jour) ; la période suivante restera ouverte jusqu'à sa clôture à partir du lendemain.
</p>
          <div class="zm-foot-btns">
            <button type="button" class="zm-btn" @click="$emit('close')">Fermer</button>
            <button
              v-if="shown && !shown.closed"
              type="button"
              class="zm-btn zm-btn--dark"
              :disabled="submitting"
              data-test="validate"
              @click="$emit('close-z')"
            >
              {{ submitting ? 'Clôture…' : `Valider la Clôture Z N° ${shown.sequenceNumber}` }}
            </button>
          </div>
        </footer>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import CashIcon from '@/components/cash/CashIcons.vue'
import OperatorLogo from '@/components/cash/OperatorLogo.vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  view: { type: Object, default: null },
  archive: { type: Object, default: null },
  history: { type: Array, default: () => [] },
  cashierName: { type: String, default: '' },
  submitting: { type: Boolean, default: false },
  pdfBusy: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'close-z', 'pdf', 'select-archive', 'clear-archive'])

const tab = ref('a4')

// Une archive affichée remplace le rapport du jour
const shown = computed(() => props.archive ?? props.view)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) tab.value = 'a4'
  },
)

const openArchive = (id) => {
  tab.value = 'a4'
  emit('select-archive', id)
}

const exportPdf = () => {
  if (!shown.value || props.pdfBusy) return
  emit('pdf', { format: tab.value === 'ticket' ? 'ticket' : 'a4', date: shown.value.dateRaw, code: shown.value.code })
}
</script>

<style scoped>
.zm-overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px; background: rgba(15, 8, 24, 0.6); }
.zm-modal { width: 100%; max-width: 960px; max-height: 92vh; display: flex; flex-direction: column; overflow: hidden; border-radius: 24px; background: var(--surface); color: var(--text); border: 2px solid color-mix(in srgb, var(--gold) 40%, transparent); }
.zm-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 16px 24px; border-bottom: 1px solid var(--border); background: color-mix(in srgb, var(--gold) 8%, var(--surface)); }
.zm-title { display: flex; align-items: center; gap: 12px; }
.zm-ico { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 14px; background: var(--gold); color: #fff; }
.zm-line { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.zm-head h2 { margin: 0; font-family: var(--font-serif); font-size: 18px; }
.zm-head p { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); }
.zm-badge { padding: 2px 10px; border-radius: 99px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; font-weight: 700; background: color-mix(in srgb, var(--gold) 18%, transparent); color: var(--gold-text); border: 1px solid color-mix(in srgb, var(--gold) 35%, transparent); }
.zm-tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.zm-tabs { display: flex; gap: 4px; padding: 4px; border-radius: 12px; background: var(--surface-2); }
.zm-tabs button { padding: 6px 12px; border: 0; border-radius: 8px; background: transparent; color: var(--text-muted); font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
.zm-tabs button.active { background: var(--surface); color: var(--text); font-weight: 700; }
.zm-btn { padding: 9px 14px; border-radius: 12px; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; background: var(--surface-2); color: var(--text); border: 1px solid var(--border); }
.zm-btn--dark { background: var(--brand-button); border-color: var(--brand-button); color: #fff; }
.zm-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.zm-x { border: 0; background: transparent; color: var(--text-muted); font-size: 16px; cursor: pointer; }
.zm-body { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; padding: 24px; }
.zm-archive { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 14px; border-radius: 12px; font-size: 12px; font-weight: 600; background: var(--brand-soft); color: var(--brand-text); }
.zm-archive button { border: 0; background: transparent; color: var(--brand-text); font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
.zm-id { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; padding: 18px; border-radius: 16px; background: var(--surface-2); border: 1px solid var(--border); }
.zm-id small, .zm-card h4, .zm-total small, .zm-kpis small { font-size: 10px; font-weight: 700; letter-spacing: 0.05em; color: var(--text-muted); }
.zm-name { display: block; margin: 4px 0; font-size: 19px; font-weight: 900; }
.zm-fiscal { display: inline-block; margin-top: 6px; padding: 4px 10px; border-radius: 8px; font-size: 12px; background: var(--surface); border: 1px solid var(--border); }
.zm-meta { padding: 12px 14px; border-radius: 12px; font-size: 12px; text-align: right; background: var(--surface); border: 1px solid var(--border); display: flex; flex-direction: column; gap: 3px; }
.zm-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.zm-muted { font-size: 12px; color: var(--text-muted); }
.zm-warn { margin: 0; padding: 10px 14px; border-radius: 12px; font-size: 12.5px; font-weight: 600; background: color-mix(in srgb, var(--gold) 12%, transparent); border: 1px solid color-mix(in srgb, var(--gold) 35%, transparent); color: var(--gold-text); }
.zm-totals { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.zm-total { display: flex; flex-direction: column; gap: 4px; padding: 16px; border-radius: 16px; background: var(--surface-2); border: 1px solid var(--border); }
.zm-total strong { font-size: 20px; font-weight: 800; font-variant-numeric: tabular-nums; }
.zm-total em { font-size: 11px; font-style: normal; color: var(--text-muted); }
.zm-total.main { background: var(--brand-button); border-color: var(--brand-button); color: #fff; }
.zm-total.main small, .zm-total.main em { color: rgba(255, 255, 255, 0.8); }
.zm-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.zm-stack { display: flex; flex-direction: column; gap: 16px; }
.zm-card { display: flex; flex-direction: column; gap: 10px; padding: 18px; border-radius: 16px; background: var(--surface-2); border: 1px solid var(--border); }
.zm-card h4 { margin: 0; display: flex; justify-content: space-between; gap: 8px; }
.zm-card h4 small { font-weight: 600; }
.zm-channel { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; border-radius: 12px; background: var(--surface); border: 1px solid var(--border); font-size: 12px; }
.zm-channel-left { display: flex; align-items: center; gap: 10px; }
.zm-channel small { display: block; font-size: 11px; color: var(--text-muted); }
.zm-channel-ico { width: 32px; height: 32px; display: grid; place-items: center; border-radius: 8px; background: color-mix(in srgb, var(--success) 12%, transparent); color: var(--success); }
.zm-row { display: flex; justify-content: space-between; gap: 8px; padding: 5px 0; font-size: 12px; border-bottom: 1px solid var(--border); }
.zm-row--big { font-size: 13px; font-weight: 800; border-top: 2px solid var(--border); border-bottom: 0; }
.zm-status { margin: 0; font-size: 12px; font-weight: 700; color: var(--text-muted); }
.zm-status.is-ok, .is-ok { color: var(--success); }
.zm-status.is-missing, .is-danger, .is-missing { color: var(--danger); }
.zm-status.is-surplus, .is-surplus { color: var(--gold-text); }
.is-info { color: #2563eb; }
.zm-kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; text-align: center; }
.zm-kpis > div { padding: 10px; border-radius: 10px; background: var(--surface); }
.zm-kpis strong { display: block; margin-top: 2px; font-size: 15px; }
.zm-scroll { overflow-x: auto; }
.zm-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.zm-table th { padding: 8px 10px; font-size: 10px; text-align: left; color: var(--text-muted); border-bottom: 1px solid var(--border); }
.zm-table td { padding: 9px 10px; border-bottom: 1px solid var(--border); }
.zm-table .right { text-align: right; }
.zm-empty { margin: 0; padding: 18px; text-align: center; font-size: 12.5px; color: var(--text-muted); }
.zm-history { display: flex; flex-direction: column; gap: 12px; }
.zm-history-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.zm-history-head h3 { margin: 0; font-size: 13px; }
.zm-history-head p { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); }
.zm-count { padding: 3px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; background: var(--surface-2); }
.zm-hrow { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; border-radius: 14px; font: inherit; text-align: left; cursor: pointer; color: var(--text); background: var(--surface); border: 1px solid var(--border); }
.zm-hrow:hover { border-color: var(--brand-text); }
.zm-hrow-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 2px; }
.zm-seq { color: var(--gold-text); font-size: 12px; }
.zm-tag { padding: 2px 8px; border-radius: 99px; font-size: 10px; font-weight: 700; background: color-mix(in srgb, var(--success) 12%, transparent); color: var(--success); }
.zm-hrow-right { text-align: right; font-variant-numeric: tabular-nums; }
.zm-hrow-right strong { display: block; font-size: 15px; }
.zm-hrow-right small { color: var(--text-muted); font-size: 11px; }
/* Ticket : reste « papier blanc » dans les deux thèmes */
.zm-ticket { width: 100%; max-width: 380px; margin: 0 auto; padding: 24px; border-radius: 16px; background: #fff; color: #111; border: 1px solid #d1d5db; font-size: 11.5px; display: flex; flex-direction: column; gap: 3px; }
.zm-t-center { text-align: center; display: flex; flex-direction: column; gap: 2px; }
.zm-t-name { font-size: 15px; text-transform: uppercase; }
.zm-t-title { margin-top: 6px; font-weight: 800; color: #b45309; }
.zm-t-line { border-top: 1.5px dashed #9ca3af; margin: 8px 0; }
.zm-trow { display: flex; justify-content: space-between; gap: 8px; }
.zm-t-bold { font-weight: 800; }
.zm-t-small { font-size: 10px; color: #6b7280; }
.zm-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 14px 24px; border-top: 1px solid var(--border); background: var(--surface-2); }
.zm-foot p { margin: 0; }
.zm-ok { font-size: 12px; font-weight: 700; color: var(--success); }
.zm-foot-btns { display: flex; gap: 8px; }
@media (max-width: 860px) { .zm-totals, .zm-two { grid-template-columns: 1fr; } }
/* ── Téléphone : la fenêtre prend tout l'écran ── */
@media (max-width: 720px) {
  .zm-overlay { padding: 0; place-items: stretch; }
  .zm-modal { max-width: none; max-height: 100vh; max-height: 100dvh; height: 100vh; height: 100dvh; border-radius: 0; border-width: 0; }
  .zm-head { padding: 12px 14px; }
  .zm-head h2 { font-size: 16px; }
  .zm-tools { width: 100%; }
  .zm-tabs { width: 100%; }
  .zm-tabs button { flex: 1; white-space: normal; text-align: center; min-height: 40px; }
  .zm-btn { min-height: 44px; }
  .zm-x { min-width: 44px; min-height: 44px; }
  .zm-body { padding: 14px; }
  .zm-totals { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .zm-total { padding: 12px; }
  .zm-total strong { font-size: 16px; }
  .zm-meta { text-align: left; width: 100%; }
  .zm-card { padding: 14px; }
  .zm-card h4 { flex-direction: column; }
  .zm-table { min-width: 640px; }
  .zm-hrow { flex-direction: column; align-items: flex-start; }
  .zm-hrow-right { text-align: left; }
  .zm-history-head { flex-direction: column; align-items: flex-start; }
  .zm-ticket { padding: 16px; }
  .zm-foot { padding: 12px 14px; }
  .zm-foot-btns { width: 100%; }
  .zm-foot-btns .zm-btn { flex: 1; }
}
</style>
