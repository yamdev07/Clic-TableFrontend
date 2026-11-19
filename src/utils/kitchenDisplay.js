// Fonctions d'affichage de l'écran cuisine : elles transforment ce que le backend renvoie
// (heures UTC, durée estimée) en valeurs lisibles. Elles n'inventent ni statut ni total.

// Les heures s'affichent toujours dans le fuseau du restaurant, quel que soit celui de l'appareil.
export const RESTAURANT_TIMEZONE = 'Africa/Porto-Novo'

const MINUTE_MS = 60000

function toMs(iso) {
  if (!iso) return null
  const ms = Date.parse(iso)
  return Number.isNaN(ms) ? null : ms
}

const clockFormatter = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: RESTAURANT_TIMEZONE,
})

// '2026-11-18T10:17:45.000000Z' -> '11:17'. Renvoie '' si la date est absente ou invalide.
export function formatClock(value) {
  const ms = typeof value === 'number' ? value : toMs(value)
  return Number.isFinite(ms) ? clockFormatter.format(ms) : ''
}

// Plus ancienne heure de début de préparation parmi les plats (en ms), ou null.
function earliestStart(order) {
  const times = (order?.items ?? []).map((item) => toMs(item.started_at)).filter((t) => t !== null)
  return times.length ? Math.min(...times) : null
}

// Heure à laquelle la commande est devenue prête : celle du dernier plat prêt (en ms), ou null.
export function getReadyAt(order) {
  const times = (order?.items ?? []).map((item) => toMs(item.ready_at)).filter((t) => t !== null)
  return times.length ? Math.max(...times) : null
}

// Durée estimée, heure visée, minutes écoulées et retard, à partir des valeurs du backend.
export function getTiming(order, nowMs) {
  const estimatedMinutes = Number(order?.estimated_prep_time) || 0
  const sentAt = toMs(order?.confirmed_at)
  const startedAt = earliestStart(order)
  const baseAt = order?.kitchen_stage === 'pending' ? sentAt : (startedAt ?? sentAt)
  const targetAt =
    baseAt !== null && estimatedMinutes > 0 ? baseAt + estimatedMinutes * MINUTE_MS : null
  const elapsedMinutes =
    startedAt !== null ? Math.max(0, Math.floor((nowMs - startedAt) / MINUTE_MS)) : null
  const isLate = order?.kitchen_stage !== 'ready' && targetAt !== null && nowMs > targetAt

  return { estimatedMinutes, targetAt, elapsedMinutes, isLate }
}

const normalize = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

// Vrai si la commande correspond à la recherche (numéro, table, à emporter ou nom de plat).
export function matchesSearch(order, query) {
  const q = normalize(query)
  if (!q) return true

  const parts = [
    order?.order_number,
    order?.table ? `table ${order.table.number}` : 'à emporter',
    ...(order?.items ?? []).map((item) => item.item_name),
  ].map(normalize)

  return parts.some((part) => part.includes(q))
}
