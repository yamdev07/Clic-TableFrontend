import { describe, it, expect } from 'vitest'
import {
  ADJUSTMENT_REASONS,
  MOVEMENT_FILTERS,
  adjustPreview,
  isFutureDate,
  movementRow,
  pageLabel,
  restockPreview,
  roleLabel,
  round3,
  todayInRestaurant,
} from '@/utils/stockMovements'

const huile = { id: 'i2', name: 'Huile', unit: 'L', quantity: 3, min_threshold: 5 }

describe('stockMovements : constantes et dates', () => {
  it('propose les quatre filtres et les cinq motifs d’ajustement', () => {
    expect(MOVEMENT_FILTERS.map((filter) => filter.key)).toEqual(['', 'restock', 'kitchen', 'adjustment'])
    expect(ADJUSTMENT_REASONS).toEqual(['Perte / Gaspillage', 'Casse', 'Péremption', 'Correction inventaire', 'Autre'])
  })

  it('arrondit à trois décimales', () => {
    expect(round3(0.1 + 0.2)).toBe(0.3)
    expect(round3(2.123456)).toBe(2.123)
    expect(round3(7)).toBe(7)
  })

  it('donne la date du jour au format AAAA-MM-JJ', () => {
    expect(todayInRestaurant()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(todayInRestaurant(new Date('2026-06-15T12:00:00Z'))).toBe('2026-06-15')
  })

  it('reconnaît une date dans le futur', () => {
    expect(isFutureDate('2026-12-22', '2026-12-21')).toBe(true)
    expect(isFutureDate('2026-12-21', '2026-12-21')).toBe(false)
    expect(isFutureDate('2026-12-20', '2026-12-21')).toBe(false)
    expect(isFutureDate('', '2026-12-21')).toBe(false)
    expect(isFutureDate('hier', '2026-12-21')).toBe(false)
  })

  it('traduit les rôles', () => {
    expect(roleLabel('admin')).toBe('Administrateur')
    expect(roleLabel('kitchen')).toBe('Cuisinier')
    expect(roleLabel('inconnu')).toBe('inconnu')
  })

  it('compte les mouvements', () => {
    expect(pageLabel({ total: 0 })).toBe('0 mouvement')
    expect(pageLabel({ total: 1 })).toBe('1 mouvement')
    expect(pageLabel({ total: 30 })).toBe('30 mouvements')
    expect(pageLabel(null)).toBe('0 mouvement')
  })
})

describe('stockMovements : aperçus de saisie', () => {
  it('prévoit le stock après un ravitaillement et la position par rapport au seuil', () => {
    expect(restockPreview(huile, '4')).toEqual({ after: 7, unit: 'L', aboveThreshold: true })
    expect(restockPreview(huile, '1,5')).toEqual({ after: 4.5, unit: 'L', aboveThreshold: false })
    expect(restockPreview(huile, '2')).toEqual({ after: 5, unit: 'L', aboveThreshold: false })
  })

  it('n’affiche aucun aperçu pour une saisie invalide', () => {
    expect(restockPreview(huile, '')).toBeNull()
    expect(restockPreview(huile, '0')).toBeNull()
    expect(restockPreview(huile, 'abc')).toBeNull()
    expect(restockPreview(null, '2')).toBeNull()
    expect(adjustPreview(huile, 'add', 'abc')).toBeNull()
    expect(adjustPreview(null, 'remove', '1')).toBeNull()
  })

  it('prévoit le stock après un ajustement, plafonné à 0', () => {
    expect(adjustPreview(huile, 'remove', '1')).toEqual({ after: 2, unit: 'L', capped: false })
    expect(adjustPreview(huile, 'remove', '3')).toEqual({ after: 0, unit: 'L', capped: false })
    expect(adjustPreview(huile, 'remove', '5')).toEqual({ after: 0, unit: 'L', capped: true })
    expect(adjustPreview(huile, 'add', '2')).toEqual({ after: 5, unit: 'L', capped: false })
  })
})

describe('stockMovements : lignes de l’historique', () => {
  it('met en forme un ravitaillement', () => {
    const row = movementRow({
      id: 'm1',
      type: 'restock',
      ingredient_name: 'Riz',
      unit: 'kg',
      delta: 10,
      quantity_before: 4,
      quantity_after: 14,
      supplier: 'Sodigros',
      note: 'BL-204',
      performed_by: 'Awa Koffi',
      performed_by_role: 'admin',
      created_at: '2026-12-21T10:30:00+01:00',
    })

    expect(row).toMatchObject({
      id: 'm1',
      name: 'Riz',
      label: 'Ravitaillement',
      icon: '📦',
      supplier: 'Sodigros',
      note: 'BL-204',
      by: 'Awa Koffi (Administrateur)',
      deltaText: '+10 kg',
      deltaTone: 'plus',
      rangeText: '4 → 14 kg',
    })
    expect(row.time).toContain('21/12/2026')
  })

  it('met en forme une déduction de la cuisine avec son numéro de commande', () => {
    const row = movementRow({
      id: 'm2',
      type: 'kitchen',
      ingredient_name: 'Huile',
      unit: 'L',
      delta: -2.5,
      quantity_before: 5.5,
      quantity_after: 3,
      order_number: 'ORD-20261221-ABC123',
      performed_by: 'Chef',
      performed_by_role: 'kitchen',
    })

    expect(row).toMatchObject({
      label: 'Déduction cuisine',
      orderNumber: 'ORD-20261221-ABC123',
      by: 'Chef (Cuisinier)',
      deltaText: '-2,5 L',
      deltaTone: 'minus',
      rangeText: '5,5 → 3 L',
    })
  })

  it('un ajustement porte son motif, ou « Ajustement » à défaut', () => {
    const base = { id: 'm3', type: 'adjustment', ingredient_name: 'Thon', unit: 'kg', delta: -1, quantity_before: 1, quantity_after: 0 }

    expect(movementRow({ ...base, adjustment_reason: 'Péremption' }).label).toBe('Péremption')
    expect(movementRow(base).label).toBe('Ajustement')
  })

  it('gère un auteur absent, un rôle inconnu et une variation nulle', () => {
    const row = movementRow({ id: 'm4', type: 'adjustment', ingredient_name: 'Sel', unit: 'kg', delta: 0, quantity_before: 2, quantity_after: 2 })

    expect(row.by).toBe('Système')
    expect(row.deltaText).toBe('0 kg')
    expect(row.deltaTone).toBe('zero')
    expect(movementRow({ ...row, id: 'm5', type: 'restock', delta: 1, ingredient_name: 'Sel', unit: 'kg', performed_by: 'Jo', performed_by_role: 'robot' }).by).toBe('Jo (robot)')
  })
})
