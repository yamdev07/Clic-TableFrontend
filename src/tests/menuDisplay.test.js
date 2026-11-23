import { describe, it, expect } from 'vitest'
import {
  REASON_PRESETS,
  OTHER_REASON,
  buildReason,
  getStockState,
  formatOutOfStockDate,
  formatPrice,
  formatOrdersCount,
} from '@/utils/menuDisplay'
// 23 novembre 2026, 15:00 à Porto-Novo (UTC+1)
const NOW = Date.parse('2026-11-23T14:00:00Z')

describe('REASON_PRESETS', () => {
  it('propose les six motifs de la maquette, « Autre motif » en dernier', () => {
    expect(REASON_PRESETS).toHaveLength(6)
    expect(REASON_PRESETS).toContain('Ingrédient principal épuisé')
    expect(REASON_PRESETS.at(-1)).toBe(OTHER_REASON)
  })
})

describe('buildReason', () => {
  it('renvoie le motif choisi tel quel', () => {
    expect(buildReason('Stock journalier terminé', '')).toBe('Stock journalier terminé')
  })

  it('ignore le texte libre quand ce n\'est pas « Autre motif »', () => {
    expect(buildReason('Stock journalier terminé', 'texte oublié')).toBe('Stock journalier terminé')
  })

  it('renvoie le texte saisi, sans espaces autour, pour « Autre motif »', () => {
    expect(buildReason(OTHER_REASON, '  Livraison retardée  ')).toBe('Livraison retardée')
  })

  it('renvoie une chaîne vide si « Autre motif » est choisi sans texte', () => {
    expect(buildReason(OTHER_REASON, '')).toBe('')
    expect(buildReason(OTHER_REASON, '   ')).toBe('')
  })
})

describe('getStockState', () => {
  it('disponible : actif et sans rupture', () => {
    expect(getStockState({ is_available: true, out_of_stock_at: null })).toBe('available')
  })

  it('en rupture : une date de rupture est présente', () => {
    expect(
      getStockState({ is_available: false, out_of_stock_at: '2026-11-23T10:20:00.000000Z' }),
    ).toBe('out_of_stock')
  })

  it('en rupture même si is_available est resté vrai', () => {
    expect(
      getStockState({ is_available: true, out_of_stock_at: '2026-11-23T10:20:00.000000Z' }),
    ).toBe('out_of_stock')
  })

  it('masqué : indisponible sans rupture déclarée', () => {
    expect(getStockState({ is_available: false, out_of_stock_at: null })).toBe('hidden')
  })
})

describe('formatOutOfStockDate', () => {
  it("affiche « Aujourd'hui à HH:MM » dans le fuseau du restaurant", () => {
    expect(formatOutOfStockDate('2026-11-23T10:20:00.000000Z', NOW)).toBe("Aujourd'hui à 11:20")
  })

  it('compte le jour dans le fuseau du restaurant, pas en UTC', () => {
    // 23:30 UTC le 22 = 00:30 le 23 à Porto-Novo
    expect(formatOutOfStockDate('2026-11-22T23:30:00.000000Z', NOW)).toBe("Aujourd'hui à 00:30")
  })

  it('affiche « Hier à HH:MM » pour la veille', () => {
    expect(formatOutOfStockDate('2026-11-22T10:20:00.000000Z', NOW)).toBe('Hier à 11:20')
  })

  it('affiche « JJ/MM à HH:MM » pour une date plus ancienne', () => {
    expect(formatOutOfStockDate('2026-11-20T10:20:00.000000Z', NOW)).toBe('20/11 à 11:20')
  })

  it('renvoie une chaîne vide si la date est absente ou invalide', () => {
    expect(formatOutOfStockDate(null, NOW)).toBe('')
    expect(formatOutOfStockDate('pas une date', NOW)).toBe('')
  })
  // Intl met des espaces insécables entre les milliers : on les remplace pour comparer
const plain = (text) => text.replace(/[\u00a0\u202f]/g, ' ')

describe('formatPrice', () => {
  it('formate un prix en F CFA avec des espaces entre les milliers', () => {
    expect(plain(formatPrice(4500))).toBe('4 500 F CFA')
    expect(plain(formatPrice(2000000))).toBe('2 000 000 F CFA')
    expect(plain(formatPrice(500))).toBe('500 F CFA')
  })

  it('affiche 0 F CFA pour un prix nul', () => {
    expect(plain(formatPrice(0))).toBe('0 F CFA')
  })

  it('renvoie une chaîne vide si le prix est absent ou invalide', () => {
    expect(formatPrice(null)).toBe('')
    expect(formatPrice(undefined)).toBe('')
    expect(formatPrice('abc')).toBe('')
  })
})

describe('formatOrdersCount', () => {
  it('abrège à partir de mille, avec une décimale', () => {
    expect(formatOrdersCount(3900)).toBe('3.9k')
    expect(formatOrdersCount(4000)).toBe('4.0k')
    expect(formatOrdersCount(1000)).toBe('1.0k')
    expect(formatOrdersCount(12500)).toBe('12.5k')
  })

  it('laisse les petits nombres tels quels', () => {
    expect(formatOrdersCount(850)).toBe('850')
    expect(formatOrdersCount(999)).toBe('999')
    expect(formatOrdersCount(0)).toBe('0')
  })

  it('renvoie une chaîne vide si la valeur est absente', () => {
    expect(formatOrdersCount(null)).toBe('')
    expect(formatOrdersCount(undefined)).toBe('')
  })
})
})
