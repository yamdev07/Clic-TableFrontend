<template>
  <section class="hs-panel">
    <div class="hs-head">
      <div class="hs-title">
        <span class="hs-ico"><CashIcon name="clock" :size="20" /></span>
        <div>
          <h3>Historique et traçabilité comptable des règlements</h3>
          <p>Références Mobile Money, caisse créditée et identité de la caissière</p>
        </div>
      </div>
      <div class="hs-tabs" role="tablist">
        <button
          v-for="item in HISTORY_TABS"
          :key="item.key"
          type="button"
          :class="{ active: tab === item.key }"
          :data-test="`tab-${item.key}`"
          @click="tab = item.key"
        >
          {{ item.label }}
        </button>
      </div>
    </div>

    <div class="hs-channels">
      <span class="hs-channels-label">Canal :</span>
      <button
        v-for="item in CHANNEL_FILTERS"
        :key="item.key"
        type="button"
        class="hs-pill"
        :class="{ active: channel === item.key }"
        :data-test="`channel-${item.key}`"
        @click="channel = item.key"
      >
        <OperatorLogo v-if="isOperator(item.key)" :operator="item.key" size="xs" />
        <CashIcon v-else-if="item.key === 'cash'" name="cash" :size="14" />
        <CashIcon v-else-if="item.key === 'card'" name="card" :size="14" />
        <span>{{ item.label }}</span>
      </button>
    </div>

    <p v-if="!visible.length" class="hs-empty">Aucun élément correspondant aux filtres sélectionnés.</p>

    <div v-else class="hs-grid">
      <article v-for="card in visible" :key="card.key" class="hs-card" data-test="history-card">
        <div class="hs-top">
          <div class="hs-left">
            <span class="hs-ticket">{{ card.orderNumber }}</span>
            <span>{{ card.tableLabel }}</span>
          </div>
          <span class="hs-state" :class="card.isPaid ? 'is-paid' : 'is-unpaid'">{{ card.isPaid ? 'Payé' : 'Impayé' }}</span>
        </div>

        <div class="hs-muted">
          <template v-if="card.serverName">Serveur : <strong>{{ card.serverName }}</strong></template>
          <template v-if="card.dateLabel"> · {{ card.dateLabel }}</template>
        </div>

        <div class="hs-amount">{{ formatMoney(card.amount) }}</div>
        <p v-if="card.isGroup" class="hs-muted">Règlement groupé · {{ card.ordersCount }} commandes</p>

        <template v-if="!card.isPaid">
          <div class="hs-due"><span>Reste à payer</span><strong>{{ formatMoney(card.dueAmount) }}</strong></div>
          <div class="hs-btns">
            <button
              v-if="card.collectState !== 'not_served'"
              type="button"
              class="hs-btn hs-btn--primary hs-grow"
              data-test="collect"
              @click="$emit('collect', card)"
            >
              <CashIcon name="card" :size="14" />
              <span>Encaisser</span>
            </button>
            <button
              v-else
              type="button"
              class="hs-btn hs-btn--locked hs-grow"
              disabled
              title="La commande doit d’abord être servie"
              data-test="collect-locked"
            >
              <CashIcon name="lock" :size="14" />
              <span>Pas encore servie</span>
            </button>
            <button type="button" class="hs-btn hs-btn--ghost" data-test="invoice" @click="$emit('invoice', card)">
              <CashIcon name="receipt" :size="14" />
              <span>Facture</span>
            </button>
          </div>
        </template>

        <template v-else>
          <div class="hs-paid">
            <div class="hs-paid-method">
              <OperatorLogo v-if="isOperator(card.channel)" :operator="card.channel" size="xs" />
              <CashIcon v-else :name="card.channel === 'card' ? 'card' : 'cash'" :size="15" />
              <strong>{{ card.methodLabel }}</strong>
            </div>
            <div v-if="card.registerLabel" class="hs-muted">Caisse : <strong>{{ card.registerLabel }}</strong></div>
            <div v-if="card.reference" class="hs-muted">Réf. Tx : <strong>{{ card.reference }}</strong></div>
            <div v-if="card.cashierName" class="hs-muted">
              Encaissé par : <strong>{{ card.cashierName }}</strong><template v-if="card.paidAtLabel"> · {{ card.paidAtLabel }}</template>
            </div>
          </div>
          <div class="hs-btns">
            <span class="hs-settled hs-grow">Règlement effectué</span>
            <button type="button" class="hs-btn hs-btn--ghost" data-test="invoice" @click="$emit('invoice', card)">
              <CashIcon name="receipt" :size="14" />
              <span>Facture</span>
            </button>
          </div>
        </template>
      </article>
    </div>

    <button v-if="hasMore" type="button" class="hs-more" :disabled="loadingMore" data-test="load-more" @click="$emit('load-more')">
      {{ loadingMore ? 'Chargement…' : 'Charger plus de règlements' }}
    </button>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import CashIcon from '@/components/cash/CashIcons.vue'
import OperatorLogo from '@/components/cash/OperatorLogo.vue'
import { CHANNEL_FILTERS, HISTORY_TABS, filterHistoryCards, formatMoney } from '@/utils/cashDisplay'

const props = defineProps({
  cards: { type: Array, default: () => [] },
  hasMore: { type: Boolean, default: false },
  loadingMore: { type: Boolean, default: false },
})

defineEmits(['collect', 'invoice', 'load-more'])

const tab = ref('all')
const channel = ref('all')

const OPERATORS = ['mtn_momo', 'moov_money', 'celtiis_cash']
const isOperator = (key) => OPERATORS.includes(key)
const visible = computed(() => filterHistoryCards(props.cards, tab.value, channel.value))
</script>

<style scoped>
.hs-panel { display: flex; flex-direction: column; gap: 16px; padding: 22px; border-radius: 16px; background: var(--surface); border: 1px solid var(--border); }
.hs-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding-bottom: 14px; border-bottom: 1px solid var(--border); }
.hs-title { display: flex; align-items: center; gap: 12px; }
.hs-ico { width: 40px; height: 40px; display: grid; place-items: center; flex-shrink: 0; border-radius: 12px; background: var(--brand-soft); color: var(--brand-text); }
.hs-panel h3 { margin: 0; font-family: var(--font-serif); font-size: 16px; color: var(--brand-text); }
.hs-title p { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); }
.hs-tabs { display: flex; gap: 4px; padding: 4px; border-radius: 12px; background: var(--surface-2); border: 1px solid var(--border); }
.hs-tabs button { padding: 6px 14px; border: 0; border-radius: 8px; background: transparent; color: var(--text-muted); font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
.hs-tabs button.active { background: var(--brand-button); color: #fff; }
.hs-channels { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.hs-channels-label { font-size: 11px; font-weight: 600; color: var(--text-muted); }
.hs-pill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 12px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; background: var(--surface-2); color: var(--text-muted); border: 1px solid var(--border); }
.hs-pill.active { background: var(--brand-button); border-color: var(--brand-button); color: #fff; }
.hs-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 16px; }
.hs-card { display: flex; flex-direction: column; gap: 12px; padding: 18px; border-radius: 14px; background: var(--surface-2); border: 1px solid var(--border); }
.hs-card:hover { border-color: color-mix(in srgb, var(--brand-text) 60%, transparent); }
.hs-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.hs-left { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; }
.hs-ticket { padding: 2px 8px; border-radius: 6px; background: var(--brand-soft); color: var(--brand-text); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; font-weight: 700; }
.hs-state { padding: 2px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; }
.hs-state.is-paid { background: color-mix(in srgb, var(--success) 12%, transparent); color: var(--success); border: 1px solid color-mix(in srgb, var(--success) 30%, transparent); }
.hs-state.is-unpaid { background: color-mix(in srgb, var(--danger) 12%, transparent); color: var(--danger); border: 1px solid color-mix(in srgb, var(--danger) 30%, transparent); }
.hs-muted { margin: 0; font-size: 12px; color: var(--text-muted); }
.hs-amount { padding-top: 10px; border-top: 1px solid var(--border); font-size: 22px; font-weight: 800; font-variant-numeric: tabular-nums; }
.hs-due { display: flex; justify-content: space-between; padding: 10px 12px; border-radius: 12px; font-size: 12px; background: color-mix(in srgb, var(--danger) 8%, transparent); border: 1px solid color-mix(in srgb, var(--danger) 20%, transparent); }
.hs-due strong { color: var(--danger); }
.hs-paid { display: flex; flex-direction: column; gap: 4px; padding: 12px; border-radius: 12px; background: color-mix(in srgb, var(--success) 8%, transparent); border: 1px solid color-mix(in srgb, var(--success) 25%, transparent); }
.hs-paid-method { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--success); }
.hs-btns { display: flex; align-items: center; gap: 8px; padding-top: 12px; border-top: 1px solid var(--border); }
.hs-grow { flex: 1; }
.hs-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 10px 14px; border-radius: 12px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
.hs-btn--primary { background: var(--brand-button); color: #fff; border: 0; }
.hs-btn--primary:hover { background: var(--brand-hover); }
.hs-btn--ghost { background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.hs-btn--locked { background: var(--surface); color: var(--text-muted); border: 1px solid var(--border); cursor: not-allowed; opacity: 0.85; }
.hs-settled { display: inline-flex; justify-content: center; padding: 10px 12px; border-radius: 12px; font-size: 12px; font-weight: 700; color: var(--success); background: color-mix(in srgb, var(--success) 10%, transparent); border: 1px solid color-mix(in srgb, var(--success) 25%, transparent); }
.hs-more { align-self: center; padding: 10px 20px; border-radius: 12px; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; background: var(--surface-2); color: var(--text); border: 1px solid var(--border); }
.hs-more:disabled { opacity: 0.6; cursor: not-allowed; }
.hs-empty { margin: 0; padding: 24px; text-align: center; border-radius: 12px; background: var(--surface-2); border: 1px solid var(--border); font-size: 13px; color: var(--text-muted); }
</style>
