import { describe, it, expect } from 'vitest'
import { placeLabel } from '@/utils/cashDisplay'

describe("affichage de l'espace avec le numéro de table", () => {
  it("ajoute l'espace quand il est fourni", () => {
    expect(placeLabel({ number: '3', space: 'Terrasse' })).toBe('Table 3 · Terrasse')
  })

  it('garde « Table 3 » quand il n\'y a pas d\'espace', () => {
    expect(placeLabel({ number: '3' })).toBe('Table 3')
    expect(placeLabel({ number: '3', space: null })).toBe('Table 3')
    expect(placeLabel({ number: '3', space: '  ' })).toBe('Table 3')
  })

  it("une commande sans numéro reste « À emporter », même avec un espace", () => {
    expect(placeLabel({ number: null, space: 'Terrasse' })).toBe('À emporter')
    expect(placeLabel(null)).toBe('À emporter')
  })
})
