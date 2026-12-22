// Journal d'activité : met en forme la réponse de GET /logs.
// Les catégories, badges et le caractère « opérationnel » viennent du backend ; ici, seulement l'affichage.
import { RESTAURANT_TIMEZONE } from '@/utils/kitchenDisplay'

export const LOG_CATEGORIES = [
  { key: 'Paiements', label: 'Paiements', option: 'Paiements & Encaissements', icon: '💰', tone: 'success' },
  { key: 'Commandes', label: 'Commandes', option: 'Commandes', icon: '📋', tone: 'brand' },
  { key: 'Tables', label: 'Tables', option: 'Tables', icon: '🪑', tone: 'gold' },
  { key: 'Menu', label: 'Menu', option: 'Menu & Suppléments', icon: '🍽️', tone: 'danger' },
  { key: 'Stock', label: 'Stock', option: 'Stock & Recettes', icon: '📦', tone: 'gold' },
  { key: 'Paramètres', label: 'Paramètres', option: 'Paramètres & Fiscalité', icon: '⚙️', tone: 'muted' },
  { key: 'Connexions', label: 'Connexions', option: 'Connexions', icon: '🔑', tone: 'gold' },
  { key: 'Utilisateurs', label: 'Utilisateurs', option: 'Utilisateurs', icon: '👤', tone: 'brand' },
]

const SCOPES = [
  { key: 'all', label: 'Tout l’historique', countKey: 'total' },
  { key: 'operational', label: 'Opérations salle & caisse', countKey: 'operational' },
  { key: 'audit', label: 'Admin, Config & Audit', countKey: 'audit' },
]

const FALLBACK = { icon: '📝', tone: 'muted' }
const categoryByKey = Object.fromEntries(LOG_CATEGORIES.map((category) => [category.key, category]))

const timeFormat = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
  hourCycle: 'h23', timeZone: RESTAURANT_TIMEZONE,
})

// « 02/12/2026 à 10:35:09 », à l'heure du restaurant
export function formatLogTime(iso) {
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return ''
  const parts = Object.fromEntries(timeFormat.formatToParts(ms).map((part) => [part.type, part.value]))
  return `${parts.day}/${parts.month}/${parts.year} à ${parts.hour}:${parts.minute}:${parts.second}`
}

export function scopeTabs(counts) {
  return SCOPES.map((scope) => ({
    key: scope.key,
    label: scope.label,
    count: counts ? Number(counts[scope.countKey] ?? 0) : null,
  }))
}

export function categoryCards(counts) {
  return LOG_CATEGORIES.map((category) => ({
    key: category.key,
    label: category.label,
    icon: category.icon,
    tone: category.tone,
    count: Number(counts?.categories?.[category.key] ?? 0),
  }))
}

export function categoryOptions() {
  return [
    { value: '', label: 'Toutes les catégories' },
    ...LOG_CATEGORIES.map((category) => ({ value: category.key, label: category.option })),
  ]
}

// Paramètres de GET /logs : seulement les filtres renseignés
export function buildLogParams(filters, page = 1) {
  const params = { page }
  const search = String(filters.search ?? '').trim()

  if (filters.category) params.category = filters.category
  if (filters.scope && filters.scope !== 'all') params.scope = filters.scope
  if (search) params.search = search
  if (filters.date_from) params.date_from = filters.date_from
  if (filters.date_to) params.date_to = filters.date_to
  return params
}

export function hasActiveFilters(filters) {
  return Boolean(
    filters.category ||
      (filters.scope && filters.scope !== 'all') ||
      String(filters.search ?? '').trim() ||
      filters.date_from ||
      filters.date_to,
  )
}

export function totalLabel(counts) {
  if (!counts) return ''
  const total = Number(counts.total ?? 0)
  return `${total} événement${total > 1 ? 's' : ''}`
}

export function logRow(log) {
  const category = categoryByKey[log.category] ?? FALLBACK
  const operational = Boolean(log.is_operational)

  return {
    id: log.id,
    title: log.description || log.action,
    action: log.action,
    category: log.category,
    badge: log.badge ?? '',
    icon: category.icon,
    tone: category.tone,
    operational,
    scopeLabel: operational ? 'Opérationnel (Flux + Audit)' : 'Audit / Config uniquement',
    user: log.user_name || 'Système',
    ip: log.ip_address || '',
    time: formatLogTime(log.created_at),
  }
}
