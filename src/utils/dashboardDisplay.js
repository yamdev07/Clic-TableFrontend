// Tableau de bord : met en forme GET /dashboard. Aucun chiffre n'est inventé : tout vient du backend.
import { RESTAURANT_TIMEZONE, formatClock } from '@/utils/kitchenDisplay'
import { formatDateTime, formatMoney, placeLabel } from '@/utils/cashDisplay'

const hourFormat = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', hourCycle: 'h23', timeZone: RESTAURANT_TIMEZONE })
const longDate = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: RESTAURANT_TIMEZONE,
})
const pctFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

const STATUSES = {
  open: { label: 'Ouvert', tone: 'gold' },
  in_progress: { label: 'En préparation', tone: 'brand' },
  ready: { label: 'Prêt', tone: 'success' },
  served: { label: 'Servi', tone: 'soft' },
  paid: { label: 'Payé', tone: 'success' },
  cancelled: { label: 'Annulé', tone: 'danger' },
}

// Le backend envoie les jours de la semaine en abréviations (Lun…Dim)
const WEEK_DAYS = {
  Lun: 'Lundi', Mar: 'Mardi', Mer: 'Mercredi', Jeu: 'Jeudi', Ven: 'Vendredi', Sam: 'Samedi', Dim: 'Dimanche',
}

// Flux d'activité : même vocabulaire que les badges du backend (ActivityCatalog)
const FEED_KINDS = {
  'order.created': { icon: 'order', tone: 'brand', badge: 'Commande' },
  'order.sent_to_kitchen': { icon: 'kitchen', tone: 'gold', badge: 'Cuisine' },
  'order.status_updated': { icon: 'kitchen', tone: 'gold', badge: 'Cuisine' },
  'order.cancelled': { icon: 'cancel', tone: 'danger', badge: 'Annulation' },
  'payment.processed': { icon: 'payment', tone: 'success', badge: 'Paiement' },
  'collection_request.created': { icon: 'collection', tone: 'gold', badge: 'Encaissement' },
  'collection_request.validated': { icon: 'collection', tone: 'gold', badge: 'Encaissement' },
  'collection_request.cancelled': { icon: 'collection', tone: 'gold', badge: 'Encaissement' },
  'table.status_changed': { icon: 'table', tone: 'brand', badge: 'Table' },
  'z_report.closed': { icon: 'zreport', tone: 'success', badge: 'Clôture Z' },
  'invoice.issued': { icon: 'invoice', tone: 'success', badge: 'Facture' },
}
const FEED_FALLBACK = { icon: 'other', tone: 'soft', badge: 'Activité' }

const TRENDS = {
  up: { label: 'En hausse', tone: 'success' },
  down: { label: 'En baisse', tone: 'danger' },
  stable: { label: 'Stable', tone: 'muted' },
}

const COMPARISONS = {
  above: 'Au-dessus de la moyenne',
  below: 'Sous la moyenne',
  equal: 'Égal à la moyenne',
}

// Même seuil que le backend (clé ready_under_15_pct)
const SERVICE_THRESHOLD_MINUTES = 15

const count = (value) => Number(value) || 0
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`
const cleanSpaces = (text) => text.replace(/[\u202f\u00a0]/g, ' ')
const isMissing = (value) => value === null || value === undefined

// « +14,2 % vs hier ». null quand le backend n'a pas de comparaison (hier sans recettes).
export function changeInfo(pct) {
  if (isMissing(pct) || !Number.isFinite(Number(pct))) return null
  const value = Number(pct)
  const sign = value > 0 ? '+' : value < 0 ? '-' : ''
  return {
    text: `${sign}${cleanSpaces(pctFormat.format(Math.abs(value)))} % vs hier`,
    tone: value > 0 ? 'success' : value < 0 ? 'danger' : 'muted',
  }
}

export function dashboardCards(data) {
  const cards = data?.cards ?? {}
  const revenueChange = changeInfo(cards.revenue?.change_pct)
  const coversChange = changeInfo(cards.covers?.change_pct)
  const noCompare = 'Pas de comparaison avec hier'

  return [
    {
      key: 'tables',
      title: 'Tables actives',
      value: String(count(cards.tables?.active)),
      suffix: `/${count(cards.tables?.total)}`,
      caption: plural(count(cards.tables?.free), 'libre'),
      tone: 'muted',
    },
    {
      key: 'revenue',
      title: 'Recettes du jour',
      value: formatMoney(count(cards.revenue?.today)),
      caption: revenueChange?.text ?? noCompare,
      tone: revenueChange?.tone ?? 'muted',
    },
    {
      key: 'orders',
      title: 'Commandes du jour',
      value: String(count(cards.orders?.total)),
      caption: `${plural(count(cards.orders?.paid), 'payée')} · ${count(cards.orders?.in_progress)} en cours`,
      tone: 'muted',
    },
    {
      key: 'covers',
      title: 'Couverts servis',
      value: String(count(cards.covers?.today)),
      caption: coversChange?.text ?? noCompare,
      tone: coversChange?.tone ?? 'muted',
    },
  ]
}

export function greeting(ms = Date.now()) {
  const hour = Number(hourFormat.formatToParts(ms).find((part) => part.type === 'hour')?.value)
  return hour >= 18 ? 'Bonsoir' : 'Bonjour'
}

export function dateLabel(ms = Date.now()) {
  const text = longDate.format(ms)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// « 10:05 », à l'heure du restaurant
export const clockLabel = (ms) => formatClock(new Date(ms).toISOString())

export const firstName = (name) => String(name ?? '').trim().split(/\s+/)[0] ?? ''

// 800 -> « 800 », 1500 -> « 1,5k », 45000 -> « 45k »
export function shortAmount(value) {
  const n = count(value)
  if (n < 1000) return String(n)
  return `${String(Math.round(n / 100) / 10).replace('.', ',')}k`
}

// Une barre par jour. Un jour à venir (null) n'est jamais un zéro : future = true, aucune valeur.
export function salesBars(sales) {
  const labels = sales?.labels ?? []
  const values = sales?.values ?? []
  const present = values.filter((v) => !isMissing(v)).map(Number)
  const max = present.length ? Math.max(...present) : 0
  // Avec un seul jour écoulé, « meilleur jour » ne veut rien dire : pas de pic
  const peakIndex = max > 0 && present.length > 1 ? values.findIndex((v) => !isMissing(v) && Number(v) === max) : -1

  return labels.map((label, index) => {
    const raw = values[index]
    if (isMissing(raw)) return { index, label, future: true, value: null, short: '', height: 0, peak: false }
    const value = count(raw)
    return {
      index,
      label,
      future: false,
      value,
      short: shortAmount(value),
      height: max > 0 ? Math.max(3, Math.round((value / max) * 100)) : 3,
      peak: index === peakIndex,
    }
  })
}

// Jour sélectionné par défaut : aujourd'hui, c'est-à-dire le dernier jour qui a une valeur
export function defaultSelectedIndex(sales) {
  const values = sales?.values ?? []
  for (let i = values.length - 1; i >= 0; i -= 1) {
    if (!isMissing(values[i])) return i
  }
  return 0
}

export function selectedDay(sales, index, period = 'week') {
  const bar = salesBars(sales)[index]
  if (!bar) return null

  const average = count(sales?.average)
  const elapsed = (sales?.values ?? []).filter((v) => !isMissing(v)).length
  let comparison = null
  // Avec un seul jour écoulé, le jour égale la moyenne par définition : pas de comparaison
  if (!bar.future && average > 0 && elapsed > 1) {
    comparison = bar.value > average ? 'above' : bar.value < average ? 'below' : 'equal'
  }

  return {
    label: bar.label,
    fullLabel: period === 'month' ? `Jour ${bar.label}` : (WEEK_DAYS[bar.label] ?? bar.label),
    future: bar.future,
    peak: bar.peak,
    value: bar.future ? '' : formatMoney(bar.value),
    comparison,
    comparisonLabel: comparison ? COMPARISONS[comparison] : '',
  }
}

export const trendInfo = (trend) => TRENDS[trend] ?? { label: 'Comparaison indisponible', tone: 'muted' }

// Le total est la somme des jours écoulés ; moyenne et tendance viennent du backend.
export function salesSummary(sales, period = 'week') {
  const present = (sales?.values ?? []).filter((v) => !isMissing(v)).map(count)
  const days = present.length

  return {
    average: formatMoney(count(sales?.average)),
    total: formatMoney(present.reduce((sum, value) => sum + value, 0)),
    averageLabel: period === 'month' ? 'Moyenne mensuelle' : 'Moyenne hebdomadaire',
    days: days > 1 ? `sur ${days} jours écoulés` : `sur ${days} jour écoulé`,
    trend: trendInfo(sales?.trend),
  }
}

// Temps de préparation en cuisine (du « Commencer » au « Prêt »). empty : aucun plat prêt aujourd'hui.
export function serviceInfo(service) {
  const minutes = service?.avg_wait_minutes
  if (isMissing(minutes)) return { empty: true, value: '', fast: '', percent: 0 }

   const average = count(minutes)
  const fastPct = Math.min(100, Math.max(0, count(service.ready_under_15_pct)))
  return {
    empty: false,
    // La moyenne est arrondie à la minute : 0 veut dire moins de 30 secondes
    value: average === 0 ? '< 1 min' : `${average} min`,
    fast: `${cleanSpaces(pctFormat.format(fastPct))} %`,
    // Remplissage de l'arc : durée moyenne rapportée au seuil (arc plein = 15 min ou plus)
    percent: Math.min(100, Math.round((average / SERVICE_THRESHOLD_MINUTES) * 100)),
  }
}

export function bestSellerRows(list) {
  const items = list ?? []
  const max = Math.max(0, ...items.map((item) => count(item.quantity)))

  return items.map((item, index) => {
    const quantity = count(item.quantity)
    return {
      id: item.menu_item_id ?? String(index),
      rank: index + 1,
      name: item.name,
      quantity: `${quantity} vendu${quantity > 1 ? 's' : ''}`,
      revenue: formatMoney(count(item.revenue)),
      percent: max > 0 ? Math.max(4, Math.round((quantity / max) * 100)) : 0,
    }
  })
}

// Même forme pour le GET /dashboard et pour les événements diffusés (toFeedEntry)
export function activityRows(entries, limit = 10) {
  return (entries ?? []).slice(0, limit).map((entry) => {
    const kind = FEED_KINDS[entry.action] ?? FEED_FALLBACK
    return {
      id: entry.id,
      title: entry.description || entry.action,
      user: entry.user_name || 'Système',
      badge: kind.badge,
      icon: kind.icon,
      tone: kind.tone,
      time: formatDateTime(entry.created_at),
    }
  })
}

export function recentOrderRows(orders, limit = 5) {
  return (orders ?? []).slice(0, limit).map((order) => {
    const status = STATUSES[order.status] ?? { label: order.status, tone: 'soft' }
       const place = placeLabel({ number: order.table_number, space: order.table_space })
    return {
      id: order.id,
      number: `#${order.order_number}`,
      place,
      takeaway: place === 'À emporter',
      server: order.server_name || '–',
      total: formatMoney(count(order.total)),
      status: status.label,
      tone: status.tone,
      time: formatDateTime(order.created_at),
    }
  })
}
