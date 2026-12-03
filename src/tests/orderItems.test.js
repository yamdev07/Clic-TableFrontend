import { describe, it, expect } from 'vitest'
import { buildItemRequests } from '@/utils/orderItems'

const dish = {
  menu_item_id: 'm1', quantity: 2, options: [{ menu_item_option_id: 'o1' }], supplements: [],
  optionsSummary: 'Pimenté', special_instructions: '', _backendInstructions: 'Pimenté',
}

describe('buildItemRequests', () => {
  it('une ligne du ticket donne un article de la commande', () => {
    expect(buildItemRequests([dish])).toEqual([
      { menu_item_id: 'm1', quantity: 2, options: [{ menu_item_option_id: 'o1' }], supplements: [], special_instructions: 'Pimenté' },
    ])
  })

  it('une note saisie sur la ligne s’ajoute au résumé des choix', () => {
    expect(buildItemRequests([{ ...dish, special_instructions: 'sans oignon' }])[0].special_instructions).toBe('Pimenté · Note : sans oignon')
    expect(buildItemRequests([{ ...dish, optionsSummary: '', special_instructions: 'sans oignon' }])[0].special_instructions).toBe('sans oignon')
  })

  it('sans note ni résumé : aucune instruction', () => {
    expect(buildItemRequests([{ ...dish, _backendInstructions: null }])[0].special_instructions).toBeNull()
  })

  it('l’ordre des lignes est conservé', () => {
    const cart = [dish, { ...dish, menu_item_id: 'm2', quantity: 1 }, { ...dish, menu_item_id: 'm3' }]

    expect(buildItemRequests(cart).map((request) => request.menu_item_id)).toEqual(['m1', 'm2', 'm3'])
  })
})
