// Fonctions d'affichage de l'écran Commandes du serveur : elles décident quoi montrer à partir de ce
// que le backend renvoie. Elles n'inventent ni total, ni statut, ni règle d'accès : le backend décide.
import { RESTAURANT_TIMEZONE } from '@/utils/kitchenDisplay'

export const STATUS_LABELS = {
  draft: 'Brouillon',
  open: 'En attente',
  in_progress: 'En préparation',
  ready: 'Prêt',
  served: 'Servie',
  paid: 'Payée ✓',
  cancelled: 'Annulée',
}

const toMs = (value) => {
  const ms = Date.parse(value ?? '')
  return Number.isFinite(ms) ? ms : null
}

const normalize = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

// Un brouillon est une commande « open » pas encore envoyée en cuisine (confirmed_at vide)
export function displayStatus(order) {
  if (order?.status === 'open' && !order.confirmed_at) return 'draft'
  return order?.status ?? ''
}

export const isStruck = (item) => Boolean(item?.out_of_stock_at)
export const isTakeaway = (order) => order?.type === 'takeaway' || !order?.table
export const placeLabel = (order) => {
  if (isTakeaway(order)) return 'À emporter'
  const space = order.table.space ? String(order.table.space).trim() : ''
  return space ? `Table ${order.table.number} · ${space}` : `Table ${order.table.number}`
}

const STARTED = ['cooking', 'ready', 'served']

// Un plat commencé en cuisine (un plat barré ne compte pas)
export const hasStartedItem = (order) =>
  (order?.items ?? []).some((item) => !isStruck(item) && STARTED.includes(item.kitchen_status))

export function itemStatusLabel(item) {
  if (isStruck(item)) return 'Rupture'
  return { pending: 'En attente', cooking: 'En cuisson', ready: 'Prêt', served: 'Servi' }[item?.kitchen_status] ?? ''
}

// Plat qu'on ne peut plus servir : barré sur une commande lancée, ou en rupture dans le menu
export const isUnavailable = (item, menuOutIds) =>
  isStruck(item) || Boolean(menuOutIds?.has(item?.menu_item_id))

export const unavailableItems = (order, menuOutIds) =>
  (order?.items ?? []).filter((item) => isUnavailable(item, menuOutIds))

// Bouton « Annuler » : sur une commande en attente, ou lancée dont tous les plats sont barrés.
// Le backend reste juge : s'il refuse, son message s'affiche.
export function canShowCancel(order) {
  if (!order) return false
  if (order.status === 'open') return true
  if (order.status === 'in_progress') {
    const items = order.items ?? []
    return items.length > 0 && items.every(isStruck)
  }
  return false
}

// Retrait d'un plat indisponible : commande en attente, sans demande d'encaissement
export const canRemoveItem = (order, item, menuOutIds) =>
  order?.status === 'open' && !order.pending_collection_request_id && isUnavailable(item, menuOutIds)

// Alertes déduites des données (elles survivent à un rechargement de la page)
export function deriveAlerts(orders, menuOutIds) {
  const alerts = { ready: [], blocking: [], allOut: [], info: [] }
  for (const order of orders ?? []) {
    const items = order.items ?? []
    if (order.status === 'ready') alerts.ready.push({ order })

    if (order.status === 'open' && order.confirmed_at) {
      const out = unavailableItems(order, menuOutIds)
      if (out.length > 0) {
        if (out.length === items.length) alerts.allOut.push({ order, items: out })
        else alerts.blocking.push({ order, items: out })
      }
    }

    if (order.status === 'in_progress') {
      const struck = items.filter(isStruck)
      if (struck.length > 0) {
        if (struck.length === items.length) alerts.allOut.push({ order, items: struck })
        else alerts.info.push({ order, items: struck })
      }
    }
  }
  return alerts
}

export function estimatedMinutes(order) {
  const value = Number(order?.estimated_prep_time)
  return Number.isFinite(value) && value > 0 ? Math.round(value) : 0
}

const pad = (n) => String(n).padStart(2, '0')
const formatMmSs = (seconds) => `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`

const FINAL = {
  ready: { tone: 'green', label: 'Prêt' },
  served: { tone: 'green', label: 'Servi' },
  paid: { tone: 'green', label: 'Payé ✓' },
  cancelled: { tone: 'grey', label: 'Annulé' },
}

// Anneau de l'heure : temps écoulé depuis l'envoi en cuisine. Sans durée estimée du backend, pas
// de retard possible. Pas de chiffre pour les états finaux (aucune date de fin dans l'API).
export function getTimer(order, nowMs) {
  const key = displayStatus(order)
  if (FINAL[key]) return { ...FINAL[key], value: '', progress: 1 }
  if (key !== 'open' && key !== 'in_progress') return null

  const sentMs = toMs(order.confirmed_at)
  const elapsed = sentMs === null ? 0 : Math.max(0, Math.floor((nowMs - sentMs) / 1000))
  const limit = estimatedMinutes(order) * 60
  const late = limit > 0 && elapsed > limit
  return {
    tone: late ? 'late' : key === 'open' ? 'waiting' : 'cooking',
    label: late ? 'Retard' : key === 'open' ? 'Attente' : 'Cuisson',
    value: formatMmSs(elapsed),
    progress: limit > 0 ? Math.min(1, elapsed / limit) : 1,
  }
}

export function countByStatus(orders) {
  const counts = { all: orders.length, open: 0, in_progress: 0, ready: 0, served: 0, paid: 0, cancelled: 0 }
  for (const order of orders) {
    const key = displayStatus(order)
    if (key !== 'all' && key in counts) counts[key] += 1
  }
  return counts
}

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: RESTAURANT_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// Commandes créées aujourd'hui (jour du restaurant) et part des servies ou payées
export function todayStats(orders, nowMs) {
  const today = dayFormatter.format(nowMs)
  const list = orders.filter((order) => {
    const ms = toMs(order.created_at)
    return ms !== null && dayFormatter.format(ms) === today
  })
  const done = list.filter((order) => ['served', 'paid'].includes(order.status)).length
  return { total: list.length, done, percent: list.length ? Math.round((done / list.length) * 100) : 0 }
}

export function matchesSearch(order, query) {
  const q = normalize(query)
  if (!q) return true
  const parts = [
    order.order_number,
    order.table ? `table ${order.table.number}` : 'à emporter',
    order.user?.name,
    ...(order.items ?? []).map((item) => item.item_name),
  ].map(normalize)
  return parts.some((part) => part.includes(q))
}

export function summarizeItems(items = []) {
  if (!items.length) return '0 article'
  return items.map((item) => `${item.quantity}x ${item.item_name}`).join(', ')
}

// dir : 1 croissant, -1 décroissant
export function sortOrders(orders, key, dir) {
  const value = (order) => {
    if (key === 'total') return Number(order.total) || 0
    if (key === 'created_at') return toMs(order.created_at) ?? 0
    return String(order[key] ?? '')
  }
  return [...orders].sort((a, b) => {
    const va = value(a)
    const vb = value(b)
    return va < vb ? -dir : va > vb ? dir : 0
  })
}

const dateTimeFormatter = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: RESTAURANT_TIMEZONE,
})

// « 25/11/2026 à 11:07 » dans le fuseau du restaurant
export function formatDateTime(value) {
  const ms = toMs(value)
  if (ms === null) return ''
  const parts = {}
  for (const part of dateTimeFormatter.formatToParts(ms)) parts[part.type] = part.value
  return `${parts.day}/${parts.month}/${parts.year} à ${parts.hour}:${parts.minute}`
}
