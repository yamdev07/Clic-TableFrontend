// Articles à ajouter à une commande à partir du ticket : une ligne du ticket = un article de la commande
// (une boisson choisie avec un plat est donc sa propre ligne).
export function buildItemRequests(cart) {
  return cart.map((line) => {
    const inlineNote = (line.special_instructions || '').trim()
    const instructions = inlineNote
      ? line.optionsSummary
        ? `${line.optionsSummary} · Note : ${inlineNote}`
        : inlineNote
      : line._backendInstructions || null

    return {
      menu_item_id: line.menu_item_id,
      quantity: line.quantity,
      options: line.options || [],
      supplements: line.supplements || [],
      special_instructions: instructions,
    }
  })
}
