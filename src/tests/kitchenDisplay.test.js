import { describe, it, expect } from 'vitest'
import { formatClock, getReadyAt, getTiming, matchesSearch } from '@/utils/kitchenDisplay'

const T = (iso) => Date.parse(iso)

const item = (extra = {}) => ({
  id: 'i1',
  item_name: 'Frites Maison',
  started_at: null,
  ready_at: null,
  ...extra,
})

const order = (extra = {}) => ({
  id: 'o1',
  order_number: 'ORD-20261116-Y15109',
  type: 'dine_in',
  table: { number: '8' },
  kitchen_stage: 'pending',
  estimated_prep_time: 15,
  confirmed_at: null,
  items: [item()],
  ...extra,
})

describe('formatClock', () => {
  it("affiche l'heure du restaurant (UTC+1) à partir d'une date du backend", () => {
    expect(formatClock('2026-11-18T10:17:45.000000Z')).toBe('11:17')
  })

  it('passe minuit sans afficher 24:xx', () => {
    expect(formatClock(T('2026-11-18T23:30:00Z'))).toBe('00:30')
  })

  it('renvoie une chaîne vide si la date est absente ou invalide', () => {
    expect(formatClock(null)).toBe('')
    expect(formatClock('pas une date')).toBe('')
  })
})

describe('getReadyAt', () => {
  it('renvoie l\'heure du dernier plat prêt', () => {
    const done = order({
      items: [
        item({ id: 'a', ready_at: '2026-11-18T10:18:08.000000Z' }),
        item({ id: 'b', ready_at: '2026-11-18T10:20:00.000000Z' }),
        item({ id: 'c' }),
      ],
    })
    expect(getReadyAt(done)).toBe(T('2026-11-18T10:20:00Z'))
    expect(formatClock(getReadyAt(done))).toBe('11:20')
  })

  it("renvoie null si aucun plat n'est prêt", () => {
    expect(getReadyAt(order())).toBeNull()
  })
})

describe('getTiming', () => {
  it("commande en attente : heure visée = envoi + durée estimée, retard une fois dépassée", () => {
    const pending = order({ confirmed_at: '2026-11-18T10:00:00.000000Z', estimated_prep_time: 15 })

    const early = getTiming(pending, T('2026-11-18T10:10:00Z'))
    expect(early.estimatedMinutes).toBe(15)
    expect(early.targetAt).toBe(T('2026-11-18T10:15:00Z'))
    expect(early.elapsedMinutes).toBeNull()
    expect(early.isLate).toBe(false)

    expect(getTiming(pending, T('2026-11-18T10:16:00Z')).isLate).toBe(true)
  })

  it('commande en préparation : part du plat lancé en premier et compte les minutes écoulées', () => {
    const preparing = order({
      kitchen_stage: 'preparing',
      estimated_prep_time: 25,
      confirmed_at: '2026-11-18T09:55:00.000000Z',
      items: [
        item({ id: 'a', started_at: '2026-11-18T10:05:00.000000Z' }),
        item({ id: 'b', started_at: '2026-11-18T10:02:00.000000Z' }),
        item({ id: 'c' }),
      ],
    })

    const timing = getTiming(preparing, T('2026-11-18T10:11:30Z'))
    expect(timing.targetAt).toBe(T('2026-11-18T10:27:00Z'))
    expect(timing.elapsedMinutes).toBe(9)
    expect(timing.isLate).toBe(false)

    expect(getTiming(preparing, T('2026-11-18T10:28:00Z')).isLate).toBe(true)
  })

  it("commande en préparation sans heure de début : se rabat sur l'heure d'envoi", () => {
    const noStart = order({
      kitchen_stage: 'preparing',
      estimated_prep_time: 10,
      confirmed_at: '2026-11-18T10:00:00.000000Z',
    })

    const timing = getTiming(noStart, T('2026-11-18T10:05:00Z'))
    expect(timing.targetAt).toBe(T('2026-11-18T10:10:00Z'))
    expect(timing.elapsedMinutes).toBeNull()
  })

  it("commande prête : jamais en retard, même longtemps après l'heure visée", () => {
    const ready = order({
      kitchen_stage: 'ready',
      estimated_prep_time: 8,
      items: [
        item({ started_at: '2026-11-18T10:00:00.000000Z', ready_at: '2026-11-18T10:20:00.000000Z' }),
      ],
    })
    expect(getTiming(ready, T('2026-11-18T12:00:00Z')).isLate).toBe(false)
  })

  it("sans heure d'envoi ni de début : pas d'heure visée et pas de retard", () => {
    const timing = getTiming(order({ confirmed_at: null }), T('2030-01-01T00:00:00Z'))
    expect(timing.targetAt).toBeNull()
    expect(timing.isLate).toBe(false)
  })

  it('sans durée estimée : pas d\'heure visée', () => {
    const noEstimate = order({ confirmed_at: '2026-11-18T10:00:00.000000Z', estimated_prep_time: 0 })
    expect(getTiming(noEstimate, T('2026-11-18T10:05:00Z')).targetAt).toBeNull()
  })
})

describe('matchesSearch', () => {
  const o = order({
    items: [
      item({ item_name: 'Thiéboudienne Rouge' }),
      item({ id: 'i2', item_name: 'Bissap Frais' }),
    ],
  })

  it('accepte tout quand la recherche est vide', () => {
    expect(matchesSearch(o, '')).toBe(true)
    expect(matchesSearch(o, '   ')).toBe(true)
  })

  it('cherche dans les noms de plats sans tenir compte des accents ni des majuscules', () => {
    expect(matchesSearch(o, 'THIEBOU')).toBe(true)
    expect(matchesSearch(o, 'bissap')).toBe(true)
    expect(matchesSearch(o, 'sushi')).toBe(false)
  })

  it('cherche par table et par numéro de commande', () => {
    expect(matchesSearch(o, 'table 8')).toBe(true)
    expect(matchesSearch(o, '8')).toBe(true)
    expect(matchesSearch(o, 'table 9')).toBe(false)
    expect(matchesSearch(o, 'y15109')).toBe(true)
  })

  it('trouve une commande à emporter avec « emporter »', () => {
    const takeaway = order({ type: 'takeaway', table: null })
    expect(matchesSearch(takeaway, 'emporter')).toBe(true)
    expect(matchesSearch(takeaway, 'table')).toBe(false)
  })
})
