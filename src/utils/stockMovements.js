// Ravitaillements, ajustements et historique : calculs d'affichage et validation de la saisie.
// Le serveur refait chaque contrôle : ici on guide la saisie et on met en forme l'historique.
import { formatLogTime } from '@/utils/activityLog'
import { RESTAURANT_TIMEZONE } from '@/utils/kitchenDisplay'
import { formatQty } from '@/utils/stockDisplay'
import { parseQuantity } from '@/utils/stockRecipes'

export const ADJUSTMENT_REASONS = ['Perte / Gaspillage', 'Casse', 'Péremption', 'Correction inventaire', 'Autre']

export const MOVEMENT_FILTERS = [
  { key: '', label: 'Tous' },
  { key: 'restock', label: 'Ravitaillements' },
  { key: 'kitchen', label: 'Sorties cuisine' },
  { key: 'adjustment', label: 'Ajustements' },
]

const ROLE_LABELS = {
  admin: 'Administrateur',
  manager: 'Gérant',
  waiter: 'Serveur',
  kitchen: 'Cuisinier',
  cashier: 'Caissier',
  super_admin: 'Plateforme',
}

const TYPES = {
  restock: { label: 'Ravitaillement', icon: '📦', tone: 'success' },
  kitchen: { label: 'Déduction cuisine', icon: '🍳', tone: 'warning' },
  adjustment: { label: 'Ajustement', icon: '⚖️', tone: 'muted' },
}

export const roleLabel = (role) => ROLE_LABELS[role] ?? role

export const round3 = (value) => Math.round((Number(value) + Number.EPSILON) * 1000) / 1000

// Date du jour à l'heure du restaurant, au format AAAA-MM-JJ
export function todayInRestaurant(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: RESTAURANT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/

// Les deux dates sont au format AAAA-MM-JJ : la comparaison de texte suffit
export const isFutureDate = (date, today) => DATE_FORMAT.test(String(date ?? '')) && String(date) > today

// Stock après un ravitaillement, et position par rapport au seuil d'alerte
export function restockPreview(ingredient, quantityText) {
  const quantity = parseQuantity(quantityText)
  if (!ingredient || quantity === null || quantity <= 0) return null

  const after = round3(Number(ingredient.quantity) + quantity)
  return { after, unit: ingredient.unit, aboveThreshold: after > round3(ingredient.min_threshold) }
}

// Stock après un ajustement : jamais sous 0, et on signale quand le retrait dépasse le stock
export function adjustPreview(ingredient, direction, quantityText) {
  const quantity = parseQuantity(quantityText)
  if (!ingredient || quantity === null || quantity <= 0) return null

  const stock = Number(ingredient.quantity)
  const signed = direction === 'remove' ? -quantity : quantity
  return {
    after: Math.max(0, round3(stock + signed)),
    unit: ingredient.unit,
    capped: direction === 'remove' && quantity > stock,
  }
}

export function pageLabel(meta) {
  const total = Number(meta?.total ?? 0)
  return `${total} mouvement${total > 1 ? 's' : ''}`
}

// Une ligne de l'historique, prête à afficher
export function movementRow(movement) {
  const type = TYPES[movement.type] ?? { label: movement.type, icon: '📝', tone: 'muted' }
  const delta = Number(movement.delta) || 0
  const sign = delta > 0 ? '+' : delta < 0 ? '-' : ''
  const author = movement.performed_by
    ? `${movement.performed_by}${movement.performed_by_role ? ` (${roleLabel(movement.performed_by_role)})` : ''}`
    : 'Système'

  return {
    id: movement.id,
    name: movement.ingredient_name,
    label: movement.type === 'adjustment' && movement.adjustment_reason ? movement.adjustment_reason : type.label,
    icon: type.icon,
    tone: type.tone,
    orderNumber: movement.order_number || '',
    supplier: movement.supplier || '',
    note: movement.note || '',
    by: author,
    time: formatLogTime(movement.created_at),
    deltaText: `${sign}${formatQty(Math.abs(delta))} ${movement.unit}`,
    deltaTone: delta > 0 ? 'plus' : delta < 0 ? 'minus' : 'zero',
    rangeText: `${formatQty(movement.quantity_before)} → ${formatQty(movement.quantity_after)} ${movement.unit}`,
  }
}
