// Fonctions d'affichage de l'écran Caisse : elles transforment ce que le backend renvoie en
// libellés et en cartes. Elles n'inventent ni total, ni statut, ni nom (pas de valeur de repli).
import { RESTAURANT_TIMEZONE, formatClock } from '@/utils/kitchenDisplay'

const OPERATOR_LABELS = {
  mtn_momo: 'MTN MoMo',
  moov_money: 'Moov Money',
  celtiis_cash: 'Celtiis Cash',
}

// Canaux du filtre de l'historique (maquette + carte bancaire)
export const CHANNEL_FILTERS = [
  { key: 'all', label: 'Tous' },
  { key: 'cash', label: 'Espèces' },
  { key: 'card', label: 'Carte' },
  { key: 'mtn_momo', label: 'MTN MoMo' },
  { key: 'moov_money', label: 'Moov Money' },
  { key: 'celtiis_cash', label: 'Celtiis Cash' },
]

export const HISTORY_TABS = [
  { key: 'all', label: 'Toutes' },
  { key: 'unpaid', label: 'En attente' },
  { key: 'paid', label: 'Payées' },
]

const priceFormatter = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: RESTAURANT_TIMEZONE,
})

const isBlank = (value) => value === null || value === undefined || value === ''

// « 78 228 F CFA » (espace ordinaire). Renvoie '' si le montant est absent ou invalide.
export function formatMoney(amount) {
  if (isBlank(amount)) return ''
  const value = Number(amount)
  if (!Number.isFinite(value)) return ''
  return `${priceFormatter.format(value).replace(/[\u202f\u00a0]/g, ' ')} F CFA`
}

// « +1 000 F CFA », « -840 F CFA », « 0 F CFA » (pour les écarts).
export function formatSignedMoney(amount) {
  if (isBlank(amount)) return ''
  const value = Number(amount)
  if (!Number.isFinite(value)) return ''
  if (value === 0) return formatMoney(0)
  return `${value > 0 ? '+' : '-'}${formatMoney(Math.abs(value))}`
}

export function operatorLabel(operator) {
  return OPERATOR_LABELS[operator] ?? (operator || '')
}

export function methodLabel(method, operator) {
  if (method === 'cash') return 'Espèces'
  if (method === 'card') return 'Carte bancaire'
  if (method === 'mobile_money') {
    return operator ? `Mobile Money (${operatorLabel(operator)})` : 'Mobile Money'
  }
  return ''
}

// Canal du filtre : cash, card, mtn_momo, moov_money, celtiis_cash (ou null si inconnu).
export function channelOf(method, operator) {
  if (method === 'cash') return 'cash'
  if (method === 'card') return 'card'
  if (method === 'mobile_money') return operator || 'mobile_money'
  return null
}

// Une commande sans table est une commande à emporter.
export function placeLabel(table) {
  const number = table?.number
  return isBlank(number) || String(number).trim() === '' ? 'À emporter' : `Table ${number}`
}

// « 29/10/2026 à 10:07 » dans le fuseau du restaurant. Renvoie '' si la date est absente ou invalide.
export function formatDateTime(value) {
  if (!value) return ''
  const ms = Date.parse(value)
  if (Number.isNaN(ms)) return ''
  return `${dateFormatter.format(ms)} à ${formatClock(ms)}`
}

// File « Demandes d'encaissement en temps réel » : les demandes, puis les commandes servies, non soldées,
// qui n'ont pas encore de demande (le serveur n'a pas encore choisi le moyen de paiement).
export function buildPendingQueue(requests = [], orders = []) {
  const requestedOrderIds = new Set(
    requests.flatMap((request) => (request.orders ?? []).map((order) => order.id)),
  )

  const fromRequests = requests.map((request) => ({
    kind: 'request',
    key: `req-${request.id}`,
    id: request.id,
    request,
    orders: request.orders ?? [],
    table: request.table ?? null,
    serverName: request.requester?.name ?? '',
    amount: Number(request.total_amount ?? 0),
    method: request.method,
    operator: request.operator ?? null,
    phoneNumber: request.phone_number ?? null,
  }))

  const awaitingServer = orders
    .filter(
      (order) =>
        order.status === 'served' &&
        Number(order.due_amount) > 0 &&
        !order.pending_collection_request_id &&
        !requestedOrderIds.has(order.id),
    )
    .map((order) => ({
      kind: 'awaiting_server',
      key: `ord-${order.id}`,
      id: order.id,
      order,
      orders: [order],
      table: order.table ?? null,
      serverName: order.user?.name ?? '',
      amount: Number(order.due_amount),
      method: null,
      operator: null,
      phoneNumber: null,
    }))

  return [...fromRequests, ...awaitingServer]
}

const UNSETTLED_STATUSES = ['open', 'in_progress', 'ready', 'served']

// Commande envoyée en cuisine (pas un brouillon), pas encore soldée.
function isUnsettledOrder(order) {
  if (!UNSETTLED_STATUSES.includes(order?.status)) return false
  if (order.status === 'open' && !order.confirmed_at) return false
  return Number(order.due_amount) > 0
}

function unpaidCard(order, request) {
  const state = request ? 'request' : order.status === 'served' ? 'direct' : 'not_served'

  return {
    key: `unpaid-${order.id}`,
    isPaid: false,
    orderId: order.id,
    orderNumber: `#${order.order_number}`,
    tableLabel: placeLabel(order.table),
    serverName: order.user?.name ?? '',
    dateLabel: formatDateTime(order.created_at),
    createdAt: order.created_at ?? null,
    amount: Number(order.total ?? 0),
    dueAmount: Number(order.due_amount),
    collectState: state,
    requestItem: request ?? null,
    channel: request ? channelOf(request.method, request.operator) : null,
    methodLabel: request ? methodLabel(request.method, request.operator) : '',
  }
}

function paidCard(row) {
  const firstOrder = row.orders?.[0]
  const session = row.cash_session

  return {
    key: `paid-${row.id}`,
    isPaid: true,
    isGroup: Boolean(row.is_group),
    ordersCount: Number(row.orders_count ?? 1),
    orderId: firstOrder?.order_id ?? null,
    orderNumber: firstOrder?.order_number ? `#${firstOrder.order_number}` : '',
    tableLabel: placeLabel({ number: row.table_number }),
    serverName: row.waiter_name ?? '',
    dateLabel: formatDateTime(row.order_created_at),
    paidAtLabel: formatClock(row.created_at),
    createdAt: row.created_at ?? null,
    amount: Number(row.total_amount ?? 0),
    channel: channelOf(row.method, row.operator),
    methodLabel: methodLabel(row.method, row.operator),
    reference: row.reference ?? null,
    cashierName: row.cashier?.name ?? '',
    registerLabel: session ? `${session.register_name} · ${session.code}` : null,
  }
}

// Cartes de l'historique : les commandes non soldées (les plus récentes d'abord), puis les règlements
// (déjà triés par le backend, du plus récent au plus ancien).
export function buildHistoryCards({ orders = [], payments = [], requests = [] } = {}) {
  const requestByOrderId = new Map()
  for (const request of requests) {
    for (const order of request.orders ?? []) requestByOrderId.set(order.id, request)
  }

  const unpaid = orders
    .filter(isUnsettledOrder)
    .map((order) => unpaidCard(order, requestByOrderId.get(order.id)))
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))

  return [...unpaid, ...payments.map(paidCard)]
}

// Filtre par onglet (all / unpaid / paid) et par canal. Une carte sans canal connu n'apparaît
// que sous « Tous ».
export function filterHistoryCards(cards, tab = 'all', channel = 'all') {
  return cards.filter((card) => {
    if (tab === 'unpaid' && card.isPaid) return false
    if (tab === 'paid' && !card.isPaid) return false
    if (channel && channel !== 'all') return card.channel === channel
    return true
  })
}
