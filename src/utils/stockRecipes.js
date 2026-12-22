// Fiches techniques : calculs d'affichage et validation des lignes d'une recette.
// Le serveur refait chaque calcul et chaque contrôle : ici on ne fait que guider la saisie.
import { normalizeText } from '@/utils/stockDisplay'

const MAX_QUANTITY = 999999

// « 0,35 » et « 0.35 » sont acceptés ; renvoie null si ce n'est pas un nombre
export function parseQuantity(value) {
  const text = String(value ?? '').trim().replace(',', '.')
  if (text === '') return null
  const number = Number(text)
  return Number.isFinite(number) ? number : null
}

export function isValidQuantity(value) {
  const number = parseQuantity(value)
  return number !== null && number > 0 && number <= MAX_QUANTITY
}

// Lignes de recette du serveur -> lignes de saisie (quantité en texte, modifiable)
export function draftFromRecipe(recipe) {
  return (recipe?.lines ?? []).map((line) => ({
    ingredientId: line.stock_ingredient_id,
    quantity: String(line.quantity),
  }))
}

// Empreinte d'une saisie : sert à savoir si elle a changé (l'ordre des lignes n'a pas d'importance)
export function signature(lines) {
  return JSON.stringify(
    lines
      .map((line) => [line.ingredientId, parseQuantity(line.quantity) ?? String(line.quantity).trim()])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  )
}

export const firstInvalidLine = (lines) => lines.find((line) => !isValidQuantity(line.quantity)) ?? null

// Corps de la requête PUT /stock/recipes/{plat}
export const buildLines = (lines) =>
  lines.map((line) => ({ stock_ingredient_id: line.ingredientId, quantity: parseQuantity(line.quantity) }))

export function unusedIngredients(ingredients, lines) {
  const used = new Set(lines.map((line) => line.ingredientId))
  return ingredients.filter((ingredient) => !used.has(ingredient.id))
}

// Nombre de plats que le stock permet encore, et ingrédient qui limite. Même règle que le serveur :
// arrondi à 6 décimales avant de tronquer. Les lignes sans ingrédient connu ou sans quantité valide sont ignorées.
export function capacity(lines, ingredients) {
  const byId = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]))
  let portions = null
  let limiting = null

  for (const line of lines) {
    const ingredient = byId.get(line.ingredientId)
    const quantity = parseQuantity(line.quantity)
    if (!ingredient || quantity === null || quantity <= 0) continue

    const stock = Math.max(0, Number(ingredient.quantity) || 0)
    const possible = Math.floor(Math.round((stock / quantity) * 1e6) / 1e6)

    if (portions === null || possible < portions) {
      portions = possible
      limiting = ingredient.name
    }
  }

  return { portions, limiting }
}

export function portionsTone(portions) {
  if (portions === null || portions === undefined) return 'none'
  if (portions === 0) return 'out'
  return portions <= 5 ? 'low' : 'ok'
}

export function portionsText(portions) {
  if (portions === null || portions === undefined) return ''
  if (portions === 0) return '0 portion possible'
  return `${portions} portion${portions > 1 ? 's' : ''} en stock`
}

export function ingredientsCountText(count) {
  if (!count) return 'Non configurée'
  return `${count} ingrédient${count > 1 ? 's' : ''}`
}

export function filterDishes(dishes, { search = '', categoryId = '' } = {}) {
  const query = normalizeText(search)

  return dishes.filter((dish) => {
    if (categoryId !== '' && dish.category_id !== categoryId) return false
    if (query === '') return true
    return normalizeText(dish.name).includes(query) || normalizeText(dish.description).includes(query)
  })
}
