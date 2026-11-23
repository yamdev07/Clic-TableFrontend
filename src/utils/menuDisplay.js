// Fonctions d'affichage de l'écran Menu : elles décident quoi montrer à partir de ce que le
// backend renvoie. Elles n'inventent aucun statut : l'état d'un plat vient de ses champs.
import { RESTAURANT_TIMEZONE, formatClock } from '@/utils/kitchenDisplay'

export const OTHER_REASON = 'Autre motif'

// Motifs proposés pour une rupture (maquette). « Autre motif » ouvre un champ libre.
export const REASON_PRESETS = [
  'Ingrédient principal épuisé',
  'Rupture de viande / poisson frais',
  'Stock journalier terminé',
  'Panne équipement de cuisson',
  'Fournisseur en rupture',
  OTHER_REASON,
]

// Motif à envoyer au backend. Pour « Autre motif », c'est le texte saisi (vide s'il n'y en a pas) :
// on n'envoie jamais le mot « Autre motif » comme motif.
export function buildReason(preset, customText) {
  if (preset !== OTHER_REASON) return preset ?? ''
  return String(customText ?? '').trim()
}

// État d'un plat : 'out_of_stock' (rupture déclarée), 'hidden' (masqué sans rupture)
// ou 'available'. La rupture passe avant le reste, même si is_available est resté vrai.
export function getStockState(item) {
  if (item?.out_of_stock_at) return 'out_of_stock'
  return item?.is_available === false ? 'hidden' : 'available'
}

const dayFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: RESTAURANT_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// Jour civil dans le fuseau du restaurant, sous la forme { year, month, day } (chaînes).
function restaurantDay(ms) {
  const parts = {}
  for (const part of dayFormatter.formatToParts(ms)) parts[part.type] = part.value
  return { year: parts.year, month: parts.month, day: parts.day }
}

const dayNumber = ({ year, month, day }) => Date.UTC(Number(year), Number(month) - 1, Number(day)) / 86400000

// « Aujourd'hui à 11:20 », « Hier à 11:20 » ou « 20/11 à 11:20 ». Renvoie '' si la date est
// absente ou invalide.
export function formatOutOfStockDate(value, nowMs) {
  if (!value) return ''
  const ms = typeof value === 'number' ? value : Date.parse(value)
  if (!Number.isFinite(ms)) return ''

  const clock = formatClock(ms)
  const day = restaurantDay(ms)
  const daysAgo = dayNumber(restaurantDay(nowMs)) - dayNumber(day)

  if (daysAgo <= 0) return `Aujourd'hui à ${clock}`
  if (daysAgo === 1) return `Hier à ${clock}`
  return `${day.day}/${day.month} à ${clock}`
}
const priceFormatter = new Intl.NumberFormat('fr-FR')

// « 4 500 F CFA ». Renvoie '' si le prix est absent ou invalide, jamais « NaN F CFA ».
export function formatPrice(amount) {
  if (amount === null || amount === undefined || amount === '') return ''
  const value = Number(amount)
  return Number.isFinite(value) ? `${priceFormatter.format(value)} F CFA` : ''
}

// Nombre de commandes abrégé à partir de mille : 3900 -> « 3.9k ». Renvoie '' si la valeur
// est absente : la carte n'affiche alors rien plutôt qu'un chiffre inventé.
export function formatOrdersCount(count) {
  if (count === null || count === undefined || count === '') return ''
  const value = Number(count)
  if (!Number.isFinite(value)) return ''
  return value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value)
}
