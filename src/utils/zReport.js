// Rapport Z : transforme la réponse du backend (GET /stats/z-report) en ce que l'écran affiche.
// Tous les chiffres viennent du backend ; ici on ne fait que mettre en forme et sommer pour l'affichage.
import { RESTAURANT_TIMEZONE, formatClock } from '@/utils/kitchenDisplay'
import { formatDateTime, formatMoney, formatSignedMoney, methodLabel, placeLabel } from '@/utils/cashDisplay'

const OPERATORS = ['mtn_momo', 'moov_money', 'celtiis_cash']

const longDate = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: RESTAURANT_TIMEZONE,
})
const shortDate = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit', month: '2-digit', year: 'numeric', timeZone: RESTAURANT_TIMEZONE,
})

// Jour « AAAA-MM-JJ » -> libellé (midi UTC : même jour à Porto-Novo)
function dayLabel(day, formatter) {
  const ms = Date.parse(`${day}T12:00:00Z`)
  return Number.isNaN(ms) ? '' : formatter.format(ms)
}

const dash = (value) => formatMoney(value) || '—'
const unique = (list) => [...new Set(list.filter(Boolean))]

function drawerStatusOf(hasDrawer, drawer) {
  if (!hasDrawer) return { tone: 'muted', label: 'Aucune session de caisse aujourd’hui' }
  if (drawer.difference === null || drawer.difference === undefined) {
    return { tone: 'muted', label: 'Écart : en attente du comptage de clôture' }
  }
  const difference = Number(drawer.difference)
  if (difference === 0) return { tone: 'ok', label: 'Écart théorique : 0 F CFA (Conforme)' }
  return { tone: difference > 0 ? 'surplus' : 'missing', label: `Écart de caisse : ${formatSignedMoney(difference)}` }
}

function drawerLinesOf(drawer) {
  return [
    { key: 'opening', label: 'Fond d’ouverture de caisse :', value: formatMoney(drawer.opening_balance), tone: '' },
    { key: 'sales', label: '+ Espèces physiques encaissées :', value: `+${formatMoney(drawer.cash_sales)}`, tone: 'ok' },
    ...(Number(drawer.movements_in) > 0
      ? [{ key: 'in', label: '+ Apports manuels de caisse :', value: `+${formatMoney(drawer.movements_in)}`, tone: 'info' }]
      : []),
    ...(Number(drawer.movements_out) > 0
      ? [{ key: 'out', label: '- Retraits de caisse :', value: `-${formatMoney(drawer.movements_out)}`, tone: 'danger' }]
      : []),
  ]
}

export function zReportView(report) {
  if (!report || Array.isArray(report) || typeof report !== 'object') return null

  const closed = Boolean(report.closed)
  const restaurant = report.restaurant ?? {}
  const drawer = report.cash_drawer ?? null
  const hasDrawer = Boolean(drawer && Number(drawer.sessions_count) > 0)
  const paid = Number(report.paid_orders ?? 0)
  const revenue = Number(report.total_revenue ?? 0)
  const totalPaid = Number(report.total_paid ?? 0)
  const breakdown = report.payment_breakdown ?? []
  const amountOf = (key) => Number(breakdown.find((item) => item.key === key)?.amount ?? 0)
  const cashAmount = amountOf('cash')
  const mobile = OPERATORS.reduce((sum, key) => sum + amountOf(key), 0)
  const number = closed ? report.sequence_number : report.next_sequence_number
  const code = closed ? report.sequence_code : report.next_sequence_code
  const openSessions = hasDrawer ? Number(drawer.open_sessions_count ?? 0) : 0
  const unclosedCount = Number(report.unclosed_orders ?? 0)

  return {
    closed,
    status: closed ? 'Clôturé' : 'Journée non clôturée',
    sequenceNumber: number ?? null,
    code: code ?? '',
    badge: number != null ? `Séquence N° ${number}${code ? ` · ${code}` : ''}` : '',
    dateRaw: report.date ?? null,
    dateLabel: dayLabel(report.date, longDate),
    dateShort: dayLabel(report.date, shortDate),
    restaurant: {
      name: restaurant.name ?? '',
      address: restaurant.address ?? '',
      phone: restaurant.phone ?? '',
      ifu: restaurant.ifu ?? '',
      rccm: restaurant.rccm ?? '',
    },
    identity: [restaurant.name, restaurant.ifu ? `IFU : ${restaurant.ifu}` : '', restaurant.address]
      .filter(Boolean)
      .join(' · '),
    closedInfo: closed ? { at: formatClock(report.closed_at), by: report.closed_by_name ?? '' } : null,

    // Les quatre cartes du panneau de l'écran Caisse
    cards: [
      { key: 'total', title: 'CA Total Encaissé (TTC)', value: formatMoney(revenue), caption: `${paid} ticket(s) clôturé(s)` },
      {
        key: 'ht',
        title: 'Base HT & TVA 18%',
        value: formatMoney(report.total_subtotal ?? 0),
        suffix: 'HT',
        caption: `TVA : ${formatMoney(report.total_tax ?? 0)}`,
      },
      {
        key: 'cash',
        title: 'Espèces en Caisse (Tiroir)',
        value: formatMoney(hasDrawer ? drawer.expected_balance : cashAmount),
        caption: hasDrawer
          ? `Fond ${formatMoney(drawer.opening_balance)} + Ventes ${formatMoney(drawer.cash_sales)}`
          : `Aucune session de caisse · Ventes ${formatMoney(cashAmount)}`,
      },
      { key: 'mobile', title: 'Mobile Money Encaissé', value: formatMoney(mobile), caption: 'MTN, Moov & Celtiis réunis' },
    ],

    // Les quatre totaux de la fenêtre du rapport
    totalsCards: [
      { key: 'ttc', title: 'CA TOTAL ENCAISSÉ (TTC)', value: formatMoney(revenue), caption: `${paid} ticket(s) clôturé(s)` },
      { key: 'ht', title: 'CHIFFRE D’AFFAIRES NET (HT)', value: formatMoney(report.total_subtotal ?? 0), caption: 'Base imposable hors taxes' },
      { key: 'tax', title: 'TVA COLLECTÉE (18 %)', value: formatMoney(report.total_tax ?? 0), caption: 'Taxe sur la valeur ajoutée' },
      { key: 'service', title: 'FRAIS DE SERVICE (5 %)', value: formatMoney(report.total_service_charge ?? 0), caption: 'Quote-part service en salle' },
    ],

    channels: breakdown.map((item) => {
      const percent = totalPaid > 0 ? (Number(item.amount ?? 0) / totalPaid) * 100 : 0
      return {
        key: item.key,
        label: item.label,
        count: Number(item.count ?? 0),
        amount: formatMoney(item.amount ?? 0),
        percent,
        percentLabel: `${Math.round(percent)}%`,
        percentPrecise: `${percent.toFixed(1)}%`,
        isOperator: OPERATORS.includes(item.key),
      }
    }),
    totalPaid: formatMoney(totalPaid),

    drawerStatus: drawerStatusOf(hasDrawer, drawer),
    drawerLines: hasDrawer ? drawerLinesOf(drawer) : [],
    drawerTotal: hasDrawer ? { label: 'SOLDE THÉORIQUE EN TIROIR :', value: formatMoney(drawer.expected_balance) } : null,
    counted: hasDrawer && drawer.counted_balance != null ? formatMoney(drawer.counted_balance) : '',
    openSessionsWarning:
      openSessions > 0 ? `${openSessions} session(s) de caisse encore ouverte(s) : clôturez-les avant le Rapport Z.` : '',

    kpis: {
      tickets: String(paid),
      average: paid > 0 ? formatMoney(Math.round(revenue / paid)) : '—',
      guests: String(Number(report.guests_count ?? 0)),
    },
    unclosed: unclosedCount > 0 ? { count: unclosedCount, amount: formatMoney(report.unclosed_amount ?? 0) } : null,

    tickets: (report.tickets ?? []).map((ticket) => {
      const payments = ticket.payments ?? []
      return {
        orderNumber: `#${ticket.order_number}`,
        time: formatDateTime(ticket.paid_at),
              place: placeLabel({ number: ticket.table_number, space: ticket.table_space }),
        waiter: ticket.waiter_name ?? '',
        payment: unique(payments.map((p) => methodLabel(p.method, p.operator))).join(' + ') || '—',
        reference: unique(payments.map((p) => p.reference)).join(', ') || '—',
        amount: formatMoney(ticket.total),
      }
    }),
  }
}

// Rapport archivé (GET /stats/z-report/closed/{id}) : même forme qu'un rapport clôturé du jour.
export function archiveToReport(show) {
  if (!show) return null
  return {
    ...show.snapshot,
    closed: true,
    sequence_code: show.code,
    sequence_number: show.sequence_number,
    closed_at: show.closed_at,
    closed_by_name: show.closed_by?.name ?? null,
    cash_counted: show.cash_counted,
    cash_difference: show.cash_difference,
  }
}

// Lignes de l'historique des clôtures (GET /stats/z-report/closed)
export function historyRows(list = []) {
  return list.map((item) => ({
    id: item.id,
    code: item.code,
    sequenceLabel: `Séquence N° ${item.sequence_number}`,
    dateLabel: dayLabel(item.date, shortDate),
    closedAt: formatClock(item.closed_at),
    closedBy: item.closed_by?.name ?? '',
    ifu: item.ifu ?? '',
    ht: dash(item.total_subtotal),
    tax: dash(item.total_tax),
    service: dash(item.total_service_charge),
    total: dash(item.total_revenue),
    tickets: `${item.paid_orders ?? 0} ticket(s)`,
  }))
}
