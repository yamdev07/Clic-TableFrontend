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
  if (isBlank(number) || String(number).trim() === '') return 'À emporter'
  const space = isBlank(table?.space) ? '' : String(table.space).trim()
  return space ? `Table ${number} · ${space}` : `Table ${number}`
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
       tableLabel: placeLabel({ number: row.table_number, space: row.table_space }),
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
// ── Écran Caisse : en-tête, cartes du haut, section Fond de caisse ──────────────

const countLabel = (value, label) => (isBlank(value) ? '' : `${value} ${label}`)

// Les trois cartes du haut. Tant que les chiffres ne sont pas chargés, valeurs et légendes sont vides.
export function kpiCards(summary, loaded = true) {
  const s = loaded ? (summary ?? {}) : {}

  return [
    {
      key: 'sales',
      tone: 'brand',
      title: 'Chiffre d’affaires du jour',
      value: formatMoney(s.sales_today),
      caption: countLabel(s.orders_today_count, 'commande(s) active(s)'),
    },
    {
      key: 'collected',
      tone: 'success',
      title: 'Encaissé & enregistré',
      value: formatMoney(s.collected_today),
      caption: countLabel(s.payments_count, 'ticket(s) réglé(s)'),
    },
    {
      key: 'pending',
      tone: 'gold',
      title: 'En attente d’encaissement',
      value: formatMoney(s.open_orders_amount),
      caption: countLabel(s.open_orders_count, 'commande(s) ouverte(s)'),
    },
  ]
}

// Bandeau de la section Fond de caisse. `requireOpenSession` vient de GET /cash/summary :
// null tant qu'il est inconnu (aucun badge dans ce cas).
export function drawerSummary(registers = [], requireOpenSession = null) {
  const openCount = registers.filter((register) => register.open_session).length
  const archivedCount = registers.reduce((sum, register) => sum + Number(register.closed_sessions_count ?? 0), 0)
  const base = { registersCount: registers.length, openCount, archivedCount }

  if (openCount > 0) {
    return {
      ...base,
      tone: 'ok',
      badge: `${openCount} session(s) ouverte(s) · Espèces autorisées`,
      subtitle: `${registers.length} caisse(s) configurée(s) · ${archivedCount} rapport(s) archivé(s)`,
    }
  }
  if (requireOpenSession === true) {
    return {
      ...base,
      tone: 'danger',
      badge: 'Aucune session ouverte · Espèces bloquées',
      subtitle: 'Ouvrez une session en déclarant le fond initial pour autoriser les paiements en espèces.',
    }
  }
  if (requireOpenSession === false) {
    return {
      ...base,
      tone: 'warn',
      badge: 'Aucune session ouverte',
      subtitle: 'Les espèces sont acceptées sans session (réglage actuel). Ouvrez une session pour suivre le tiroir.',
    }
  }
  return { ...base, tone: 'unknown', badge: '', subtitle: '' }
}

// Mini-carte d'une caisse : fermée (emplacement + « Ouvrir ») ou ouverte (solde théorique, fond, apports, retraits).
export function registerCard(register) {
  const session = register.open_session

  return {
    id: register.id,
    name: register.name,
    code: register.code ?? '',
    isOpen: Boolean(session),
    statusLabel: session ? 'Ouverte' : 'Fermée',
    location: register.location || 'Aucune session active',
    sessionCode: session?.code ?? '',
    balance: session ? formatMoney(session.expected_balance) : '',
    opening: session ? formatMoney(session.opening_balance) : '',
    movementsIn: session ? `+${formatMoney(session.movements_in)}` : '',
    movementsOut: session ? `-${formatMoney(session.movements_out)}` : '',
  }
}

export function headerLabels(pendingCount, openCount) {
  return {
    pending: `${pendingCount} demande(s) en attente`,
    drawer: `Fond de caisse (${openCount} ouverte${openCount > 1 ? 's' : ''})`,
  }
}
// ── Validation d'une demande d'encaissement ─────────────────────────────────────

const NO_SESSION_MESSAGE =
  'Aucune session de caisse ouverte : ouvrez le fond de caisse avant d’encaisser en espèces.'
const AMBIGUOUS_SESSION_MESSAGE =
  'Plusieurs sessions de caisse sont ouvertes : ouvrez une session à votre nom pour encaisser en espèces.'

export function cashSessionTarget(registers = [], userId = null, requireOpenSession = null, onlyOwn = false) {
  const open = registers
    .filter((register) => register.open_session)
    .map((register) => ({ register, session: register.open_session }))
  const mine = userId ? open.filter((entry) => entry.session.opened_by?.id === userId) : []

  // Caissière : seule sa propre session compte (le backend refuse sinon, quand le restaurant l'exige)
  if (onlyOwn && mine.length === 0 && open.length > 0) {
    const blocked = requireOpenSession === true
    return {
      state: 'none',
      label: '',
      blocked,
      message: blocked ? 'Ouvrez votre propre session de caisse pour encaisser.' : '',
    }
  }

  const chosen = mine.length === 1 ? mine[0] : open.length === 1 ? open[0] : null

  if (chosen) {
    return {
      state: 'ok',
      label: `${chosen.register.name} · ${chosen.session.code}`,
      blocked: false,
      message: '',
    }
  }

  if (open.length === 0) {
    const blocked = requireOpenSession === true
    return { state: 'none', label: '', blocked, message: blocked ? NO_SESSION_MESSAGE : '' }
  }

  return { state: 'ambiguous', label: '', blocked: true, message: AMBIGUOUS_SESSION_MESSAGE }
}

// Ce que la fenêtre de validation exige selon le moyen de paiement demandé par le serveur.
export function validationRules(request, { receiptConfirmed = false, reference = '', cashGiven = 0 } = {}) {
  const method = request?.method
  const total = Number(request?.total_amount ?? 0)
  const given = Number(cashGiven) || 0
  const ref = String(reference ?? '').trim()

  let canConfirm = false
  if (method === 'cash') canConfirm = given >= total
  else if (method === 'card') canConfirm = Boolean(receiptConfirmed)
  else if (method === 'mobile_money') canConfirm = Boolean(receiptConfirmed) && ref.length > 0

  return {
    canConfirm,
    changeAmount: method === 'cash' && given > total ? given - total : 0,
    referenceRequired: method === 'mobile_money',
    referenceOptional: method === 'card',
    needsReceiptCheck: method === 'card' || method === 'mobile_money',
  }
}

// Corps de POST /collection-requests/{id}/validate.
export function buildValidationPayload(request, reference = '') {
  const ref = String(reference ?? '').trim()
  const payload = { receipt_confirmed: true }
  if (request?.method === 'mobile_money' || (request?.method === 'card' && ref)) payload.reference = ref
  return payload
}
// Phrase d'aide sous la fenêtre de validation : ce qu'il manque pour activer le bouton.
export function validationHint(request, state = {}) {
  const method = request?.method

  if (method === 'cash') {
    if (state.sessionBlocked) return ''
    return validationRules(request, state).canConfirm ? '' : 'Le montant reçu doit couvrir le total à encaisser.'
  }
  if (method === 'card') {
    return state.receiptConfirmed ? '' : 'Cochez la vérification du terminal pour valider.'
  }
  if (method === 'mobile_money') {
    if (!state.receiptConfirmed) return 'Cochez la vérification du téléphone caisse pour valider.'
    if (!String(state.reference ?? '').trim()) return 'Saisissez la référence de la transaction pour valider.'
  }
  return ''
}
// ── Fond de caisse : fenêtre des sessions ───────────────────────────────────────

export const DENOMINATIONS = [10000, 5000, 2000, 1000, 500, 250, 100, 50, 25]
export const OPENING_PRESETS = [0, 25000, 50000, 75000, 100000]
export const MOVEMENT_REASONS = {
  out: ['Dépôt en banque', 'Paiement d’un livreur', 'Achat urgent cuisine / marché', 'Remise au coffre de direction'],
  in: ['Apport de monnaie (petites coupures)', 'Complément de fond de caisse', 'Retour d’avance fournisseur'],
}

const differenceTone = (difference) => (difference === 0 ? 'ok' : difference > 0 ? 'surplus' : 'missing')

// Total des billets et pièces comptés. Les valeurs négatives, vides ou invalides valent 0.
export function sumDenominations(counts = {}) {
  return DENOMINATIONS.reduce(
    (sum, value) => sum + value * Math.max(0, Math.floor(Number(counts[value]) || 0)),
    0,
  )
}

// Écart entre le comptage physique et le solde théorique (aperçu avant la clôture).
export function closingPreview(expected, counted) {
  const difference = (Number(counted) || 0) - (Number(expected) || 0)
  const tone = differenceTone(difference)
  const labels = {
    ok: 'Tiroir parfaitement conforme',
    surplus: 'Excédent détecté (oubli ou rendu)',
    missing: 'Manquant détecté !',
  }
  return { difference, tone, label: labels[tone], amount: difference === 0 ? formatMoney(0) : formatSignedMoney(difference) }
}

// Ligne de la liste « Sessions archivées & en cours ».
export function sessionListItem(session) {
  const closed = session.status === 'closed'
  const difference = Number(session.difference ?? 0)

  return {
    id: session.id,
    code: session.code ?? '',
    isOpen: !closed,
    statusLabel: closed ? 'Clôturée' : 'Ouverte',
    dateLabel: formatDateTime(session.opened_at),
    amount: formatMoney(session.expected_balance),
    differenceLabel: closed ? `Écart : ${difference === 0 ? formatMoney(0) : formatSignedMoney(difference)}` : '',
    differenceTone: closed ? differenceTone(difference) : '',
  }
}

// Rapport de caisse d'une session (GET /cash/sessions/{id}/report), prêt à afficher.
export function sessionReportView(report, restaurantName = '') {
  if (!report) return null
  const closed = report.status === 'closed'
  const register = report.cash_register
  const difference = closed && report.difference != null ? Number(report.difference) : null

  return {
    code: report.code ?? '',
    title: `Rapport de Caisse · ${report.code ?? ''}`,
    subtitle: [restaurantName, register ? `${register.name}${register.code ? ` (${register.code})` : ''}` : '']
      .filter(Boolean)
      .join(' · '),
    isClosed: closed,
    openedBy: report.opened_by?.name ?? '',
    openedAt: formatDateTime(report.opened_at),
    closedBy: closed ? (report.closed_by?.name ?? '') : 'Session en cours',
    closedAt: closed ? formatDateTime(report.closed_at) : '',
    expected: formatMoney(report.expected_balance),
    counted: closed && report.closing_balance != null ? formatMoney(report.closing_balance) : 'En attente',
    difference: difference === null ? '' : `Écart : ${difference === 0 ? formatMoney(0) : formatSignedMoney(difference)}`,
    differenceTone: difference === null ? '' : differenceTone(difference),
    lines: [
      { key: 'opening', label: 'Fond initial déclaré à l’ouverture', value: formatMoney(report.opening_balance), tone: '' },
      {
        key: 'sales',
        label: `(+) Encaissements en espèces (${report.payments_count ?? 0} ticket(s))`,
        value: `+${formatMoney(report.cash_collected)}`,
        tone: 'success',
      },
      { key: 'in', label: '(+) Apports en espèces', value: `+${formatMoney(report.movements_in)}`, tone: 'info' },
      { key: 'out', label: '(−) Retraits en espèces', value: `-${formatMoney(report.movements_out)}`, tone: 'danger' },
    ],
    total: { label: 'Solde théorique calculé', value: formatMoney(report.expected_balance) },
    movements: (report.movements ?? []).map((m) => ({
      id: m.id,
      type: m.type,
      reason: m.reason,
      by: m.by ?? '',
      at: formatDateTime(m.at),
      sign: m.type === 'in' ? '+' : '-',
      amount: formatMoney(m.amount),
    })),
    payments: (report.cash_payments ?? []).map((p) => ({
      id: p.id,
      orderNumber: `#${p.order_number}`,
           place: placeLabel({ number: p.table_number, space: p.table_space }),
      cashier: p.cashier ?? '',
      at: formatDateTime(p.paid_at),
      amount: formatMoney(p.amount),
    })),
    openingNote: report.opening_note ?? '',
    closingNote: report.closing_note ?? '',
  }
}
// ── Encaissement direct d'une commande servie (sans demande du serveur) ─────────

export const DIRECT_METHOD_CHOICES = [
  { key: 'cash', label: 'Espèces', hint: 'Billets & pièces' },
  { key: 'card', label: 'Carte bancaire', hint: 'Terminal TPE' },
  { key: 'mobile_money', label: 'Mobile Money', hint: 'MTN, Moov, Celtiis' },
]

export const OPERATOR_CHOICES = [
  { key: 'mtn_momo', label: 'MTN MoMo' },
  { key: 'moov_money', label: 'Moov Money' },
  { key: 'celtiis_cash', label: 'Celtiis Cash' },
]

export function directPaymentRules(dueAmount, state = {}) {
  const { method = 'cash', operator = null, reference = '', receiptConfirmed = false, cashGiven = 0 } = state
  const due = Number(dueAmount) || 0
  const given = Number(cashGiven) || 0
  const ref = String(reference ?? '').trim()

  let canConfirm = false
  if (due > 0) {
    if (method === 'cash') canConfirm = given >= due
    else if (method === 'card') canConfirm = Boolean(receiptConfirmed)
    else if (method === 'mobile_money') canConfirm = Boolean(operator) && Boolean(receiptConfirmed) && ref.length > 0
  }

  return {
    canConfirm,
    changeAmount: method === 'cash' && given > due ? given - due : 0,
    referenceRequired: method === 'mobile_money',
    referenceOptional: method === 'card',
    needsReceiptCheck: method === 'card' || method === 'mobile_money',
  }
}

// Phrase d'aide : ce qu'il manque pour activer le bouton « Confirmer ».
export function directPaymentHint(dueAmount, state = {}) {
  const { method = 'cash' } = state

  if (method === 'cash') {
    if (state.sessionBlocked) return ''
    return directPaymentRules(dueAmount, state).canConfirm ? '' : 'Le montant reçu doit couvrir le total à encaisser.'
  }
  if (method === 'card') {
    return state.receiptConfirmed ? '' : 'Cochez la vérification du terminal pour valider.'
  }
  if (method === 'mobile_money') {
    if (!state.operator) return 'Choisissez l’opérateur Mobile Money.'
    if (!state.receiptConfirmed) return 'Cochez la vérification du téléphone caisse pour valider.'
    if (!String(state.reference ?? '').trim()) return 'Saisissez la référence de la transaction pour valider.'
  }
  return ''
}

// Corps de POST /orders/{id}/payments. Le montant est le reste à payer (pas de paiement partiel).
export function buildDirectPayload(dueAmount, state = {}) {
  const { method = 'cash', operator = null, reference = '', cashGiven = 0 } = state
  const ref = String(reference ?? '').trim()
  const payload = { amount: Number(dueAmount), method, receipt_confirmed: true }

  if (method === 'mobile_money') {
    payload.operator = operator
    payload.reference = ref
  } else if (method === 'card' && ref) {
    payload.reference = ref
  } else if (method === 'cash' && Number(cashGiven) > 0) {
    payload.cash_given = Number(cashGiven)
  }
  return payload
}

// ── Facture (réponse de GET /orders/{id}/receipt) ───────────────────────────────

// Facture prête à afficher. Tout vient du backend : numéro, identité fiscale, totaux.
export function receiptView(receipt) {
  if (!receipt) return null

  const order = receipt.order ?? {}
  const restaurant = receipt.restaurant ?? {}
  const totals = receipt.totals ?? {}
  const preview = Boolean(receipt.preview)
  const tax = Number(totals.tax ?? 0)
  const service = Number(totals.service_charge ?? 0)

  return {
    preview,
    title: preview ? 'Aperçu Facture Provisoire' : 'Facture Définitive Client',
    banner: preview ? 'APERÇU PROVISOIRE' : 'FACTURE CERTIFIÉE & FIGÉE',
    bannerNote: preview ? 'Commande non payée · Numéro officiel attribué après encaissement' : '',
    number: preview ? '' : (receipt.receipt_number ?? ''),
    restaurant: {
      name: restaurant.name ?? '',
      address: restaurant.address ?? '',
      phone: restaurant.phone ?? '',
      ifu: restaurant.ifu ?? '',
      rccm: restaurant.rccm ?? '',
    },
    orderNumber: order.order_number ? `#${order.order_number}` : '',
    typeLabel: order.type === 'takeaway' ? 'À EMPORTER' : 'SUR PLACE',
    placeLabel: placeLabel(order.table),
    guests: order.guest_count != null ? `${order.guest_count} pers.` : '',
    issuedAt: formatDateTime(receipt.issued_at),
    waiter: order.waiter?.name ?? '',
    items: (receipt.items ?? []).map((item) => ({
      label: `${item.quantity}x ${item.name}`,
      total: formatMoney(item.line_total),
      options: (item.options ?? []).map((option) => ({
        name: option.name,
        price: Number(option.price_delta) > 0 ? `+${formatMoney(option.price_delta)}` : 'Inclus',
      })),
    })),
    totalRows: [
      { key: 'subtotal', label: 'Sous-total HT', value: formatMoney(totals.subtotal) },
      { key: 'tax', label: tax > 0 ? 'TVA (18 %)' : 'TVA (non appliquée)', value: formatMoney(tax) },
      {
        key: 'service',
        label: service > 0 ? 'Frais de service (5 %)' : 'Frais de service (non appliqués)',
        value: formatMoney(service),
      },
    ],
    total: formatMoney(totals.total),
    paidAmount: preview ? '' : formatMoney(totals.paid_amount),
    payments: (receipt.payments ?? []).map((payment) => ({
      method: methodLabel(payment.method, payment.operator),
      reference: payment.reference ?? '',
      cashier: payment.cashier?.name ?? '',
      time: formatClock(payment.paid_at),
      amount: formatMoney(payment.amount),
    })),
    status: preview ? 'EN ATTENTE DU RÈGLEMENT EN CAISSE' : 'PAYÉ INTÉGRALEMENT · QUITTANCE VALIDÉE',
  }
}
