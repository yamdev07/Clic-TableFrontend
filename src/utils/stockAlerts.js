// Alertes de stock : libellés et mise en forme. Les messages viennent du serveur, en français.
import { formatLogTime } from '@/utils/activityLog'
import { formatQty } from '@/utils/stockDisplay'

export const ALERT_FILTERS = [
  { key: 'active', label: 'Actives' },
  { key: 'unread', label: 'Non lues' },
  { key: 'resolved', label: 'Résolues' },
]

export function alertFilterLabel(filter, counts) {
  return `${filter.label} (${Number(counts?.[filter.key] ?? 0) || 0})`
}

// Nombre d'alertes non lues dans une réponse de GET /stock/alerts
export const unreadCountOf = (body) => Number(body?.counts?.unread ?? 0) || 0

const STATES = {
  out: { label: 'Rupture critique', icon: '⛔', tone: 'danger' },
  low: { label: 'Stock bas', icon: '⚠️', tone: 'warning' },
  resolved: { label: 'Ravitaillement effectué', icon: '✅', tone: 'success' },
}

export function alertRow(alert) {
  const resolved = Boolean(alert.resolved_at)
  const state = resolved ? STATES.resolved : (STATES[alert.status] ?? STATES.low)
  const unit = alert.unit ?? ''

  return {
    id: alert.id,
    ingredientId: alert.stock_ingredient_id,
    name: alert.ingredient_name ?? 'Ingrédient',
    label: state.label,
    icon: state.icon,
    tone: state.tone,
    isResolved: resolved,
    isNew: !resolved && !alert.is_read,
    message: alert.message ?? '',
    detail: `Stock constaté : ${formatQty(alert.remaining_quantity)} ${unit} · Seuil minimum : ${formatQty(alert.min_threshold)} ${unit}`.replace(/ +/g, ' '),
    time: formatLogTime(alert.updated_at ?? alert.created_at),
    resolvedAt: resolved ? formatLogTime(alert.resolved_at) : '',
  }
}

export function emptyAlerts(filter) {
  if (filter === 'resolved') return { title: 'Aucune alerte résolue dans l’historique', hint: '' }
  if (filter === 'unread') return { title: 'Aucune alerte non lue', hint: '' }
  return {
    title: 'Aucune alerte de stock active',
    hint: 'Tous les ingrédients surveillés sont au-dessus de leur seuil minimum.',
  }
}
