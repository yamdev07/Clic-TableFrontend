// Tableau de bord : met en forme GET /stats et GET /orders. Aucun chiffre n'est inventé : tout vient du backend.
import { RESTAURANT_TIMEZONE, formatClock } from '@/utils/kitchenDisplay'
import { formatDateTime, formatMoney, placeLabel } from '@/utils/cashDisplay'

const hourFormat = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', hourCycle: 'h23', timeZone: RESTAURANT_TIMEZONE })
const longDate = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: RESTAURANT_TIMEZONE,
})

const STATUSES = {
  open: { label: 'Ouvert', tone: 'gold' },
  in_progress: { label: 'En préparation', tone: 'brand' },
  ready: { label: 'Prêt', tone: 'success' },
  served: { label: 'Servi', tone: 'soft' },
  paid: { label: 'Payé', tone: 'success' },
  cancelled: { label: 'Annulé', tone: 'danger' },
}

const ACTIONS = [
  { access: 'NewOrderSelect', to: '/orders/new', icon: 'plus', label: 'Prendre une commande', desc: 'Composer un ticket et l’envoyer en cuisine' },
  { access: 'Tables', to: '/tables', icon: 'tables', label: 'Plan des tables', desc: 'Occupation et rotation en salle' },
  { access: 'Orders', to: '/orders', icon: 'orders', label: 'Commandes', desc: 'Suivi des tickets et du service' },
  { access: 'Kitchen', to: '/kitchen', icon: 'kitchen', label: 'Écran cuisine', desc: 'Préparations en direct' },
  { access: 'Menu', to: '/menu', icon: 'menu', label: 'Menu', desc: 'Plats, disponibilité et suppléments' },
  { access: 'Payments', to: '/payments', icon: 'payments', label: 'Paiements & Caisse', desc: 'Encaissements, fond de caisse, Rapport Z' },
  { access: 'Logs', to: '/logs', icon: 'logs', label: 'Journal d’activité', desc: 'Historique et audit des actions' },
  { access: 'Users', to: '/users', icon: 'users', label: 'Personnel & Rôles', desc: 'Comptes et droits d’accès' },
  { access: 'RestaurantSettings', to: '/settings', icon: 'settings', label: 'Mon restaurant', desc: 'Identité, fiscalité et apparence' },
]

const count = (value) => Number(value) || 0
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`

export function occupancyPercent(stats) {
  const total = count(stats?.tables)
  if (!total) return 0
  return Math.min(100, Math.round((count(stats.occupiedTables) / total) * 100))
}

// Règle de l'ancien tableau de bord : rouge au-delà de 70 %
export const occupancyTone = (percent) => (percent > 70 ? 'danger' : 'success')

export function dashboardCards(stats) {
  const total = count(stats?.tables)
  const occupied = count(stats?.occupiedTables)
  const active = count(stats?.activeOrders)
  const percent = occupancyPercent(stats)

  return [
    {
      key: 'tables',
      title: 'Tables occupées',
      value: String(occupied),
      suffix: `/${total}`,
      caption: plural(Math.max(0, total - occupied), 'libre'),
      percent,
      tone: occupancyTone(percent),
    },
    {
      key: 'orders',
      title: 'Commandes actives',
      value: String(active),
      caption: active > 0 ? 'en cours de préparation' : 'Aucune commande en cours',
    },
    {
      key: 'revenue',
      title: 'Chiffre d’affaires du jour',
      value: formatMoney(count(stats?.todayRevenue)),
      caption: `${plural(count(stats?.todayOrders), 'commande')} ce jour`,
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

export function recentOrderRows(orders, limit = 10) {
  return (orders ?? []).slice(0, limit).map((order) => {
    const status = STATUSES[order.status] ?? { label: order.status, tone: 'soft' }
    return {
      id: order.id,
      number: `#${order.order_number}`,
      place: placeLabel(order.table),
      takeaway: !order.table,
      total: formatMoney(count(order.total)),
      status: status.label,
      tone: status.tone,
      time: formatDateTime(order.created_at),
    }
  })
}

// Accès rapides : seulement ceux que le rôle a le droit d'ouvrir
export function quickActions(canAccess) {
  return ACTIONS.filter((action) => canAccess(action.access)).map(({ access, ...action }) => ({ key: access, ...action }))
}
