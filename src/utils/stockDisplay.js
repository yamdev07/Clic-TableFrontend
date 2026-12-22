// Affichage de l'Espace Stock : libellés, calculs d'affichage, filtres et tri des ingrédients.
// Le statut (ok / low / out) vient du serveur : il n'est jamais recalculé ici.

export const STOCK_UNITS = ['kg', 'g', 'L', 'cl', 'ml', 'pièce', 'bouteille', 'sachet', 'carton']

export const INGREDIENT_CATEGORIES = [
  'Épicerie & Céréales',
  'Viandes & Poissons',
  'Huiles & Sauces',
  'Fruits & Légumes',
  'Boissons & Jus',
  'Produits Laitiers',
  'Condiments & Épices',
]

export const STATUS_LABELS = { ok: 'Suffisant', low: 'Stock bas', out: 'Rupture' }

const STATUS_RANK = { out: 0, low: 1, ok: 2 }

export const FILTERS = [
  { key: 'all', label: 'Tous' },
  { key: 'to_buy', label: 'À racheter' },
  { key: 'low', label: 'Stock bas' },
  { key: 'out', label: 'Rupture' },
  { key: 'ok', label: 'Suffisant' },
]

export function formatQty(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '0'
  return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 3 }).format(number)
}

export const statusLabel = (status) => STATUS_LABELS[status] ?? STATUS_LABELS.ok

export const categoryOf = (ingredient) => ingredient?.category || 'Autre'

// Remplissage de la barre : 0 en rupture, sinon au moins 8 % pour rester visible
export function fillPercent(ingredient) {
  const quantity = Number(ingredient?.quantity) || 0
  if (quantity <= 0) return 0
  const reference = Math.max(Number(ingredient?.min_threshold) * 2.5 || 0, quantity, 1)
  return Math.max(8, Math.min(100, Math.round((quantity / reference) * 100)))
}

export function preparationsLabel(ingredient) {
  const min = ingredient?.preparations_min
  const max = ingredient?.preparations_max
  if (min === null || min === undefined) return 'Non lié aux recettes'
  return min === max ? `~${min} prép.` : `${min} à ${max} prép.`
}

export function linkedRecipesLabel(ingredient) {
  const count = Number(ingredient?.recipes_count) || 0
  if (count === 0) return ''
  return `${count} plat${count > 1 ? 's' : ''} lié${count > 1 ? 's' : ''}`
}

export const normalizeText = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

export function statusCounts(ingredients) {
  const counts = { all: ingredients.length, low: 0, out: 0, ok: 0, to_buy: 0 }
  for (const ingredient of ingredients) {
    if (ingredient.status === 'out') counts.out += 1
    else if (ingredient.status === 'low') counts.low += 1
    else counts.ok += 1
  }
  counts.to_buy = counts.low + counts.out
  return counts
}

export function categoriesOf(ingredients) {
  return [...new Set(ingredients.map(categoryOf))].sort((a, b) => a.localeCompare(b, 'fr'))
}

export function hasActiveFilters({ status = 'all', category = '', search = '' } = {}) {
  return status !== 'all' || category !== '' || String(search).trim() !== ''
}

// Filtre puis trie : ruptures d'abord, puis stock bas, puis le reste, par ordre alphabétique
export function filterIngredients(ingredients, { status = 'all', category = '', search = '' } = {}) {
  const query = normalizeText(search)

  return ingredients
    .filter((ingredient) => {
      if (status === 'to_buy' && ingredient.status === 'ok') return false
      if ((status === 'low' || status === 'out' || status === 'ok') && ingredient.status !== status) return false
      if (category !== '' && categoryOf(ingredient) !== category) return false
      if (query === '') return true
      return [ingredient.name, ingredient.preferred_supplier, ingredient.category].some((value) =>
        normalizeText(value).includes(query),
      )
    })
    .sort(
      (a, b) =>
        (STATUS_RANK[a.status] ?? 2) - (STATUS_RANK[b.status] ?? 2) ||
        String(a.name).localeCompare(String(b.name), 'fr'),
    )
}
