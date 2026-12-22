import { describe, it, expect } from 'vitest'
import { ALERT_FILTERS, alertFilterLabel, alertRow, emptyAlerts, unreadCountOf } from '@/utils/stockAlerts'

const out = {
  id: 'a1',
  stock_ingredient_id: 'i3',
  ingredient_name: 'Thon',
  unit: 'kg',
  status: 'out',
  remaining_quantity: 0,
  min_threshold: 3,
  message: 'Rupture de stock – Thon : 0 kg disponible en cuisine. Ravitaillement urgent requis.',
  is_read: false,
  resolved_at: null,
  created_at: '2026-12-21T10:00:00+01:00',
  updated_at: '2026-12-21T10:30:00+01:00',
}

describe('stockAlerts : filtres et compteurs', () => {
  it('propose les trois filtres avec leur compteur', () => {
    expect(ALERT_FILTERS.map((filter) => filter.key)).toEqual(['active', 'unread', 'resolved'])

    const counts = { active: 3, unread: 2, resolved: 1 }
    expect(ALERT_FILTERS.map((filter) => alertFilterLabel(filter, counts))).toEqual([
      'Actives (3)',
      'Non lues (2)',
      'Résolues (1)',
    ])
    expect(alertFilterLabel(ALERT_FILTERS[0], undefined)).toBe('Actives (0)')
  })

  it('lit le nombre d’alertes non lues, 0 quand la réponse est vide', () => {
    expect(unreadCountOf({ counts: { unread: 4 } })).toBe(4)
    expect(unreadCountOf({ counts: { unread: '2' } })).toBe(2)
    expect(unreadCountOf({})).toBe(0)
    expect(unreadCountOf(null)).toBe(0)
    expect(unreadCountOf({ counts: { unread: 'abc' } })).toBe(0)
  })

  it('donne un message adapté à chaque liste vide', () => {
    expect(emptyAlerts('active').title).toBe('Aucune alerte de stock active')
    expect(emptyAlerts('active').hint).not.toBe('')
    expect(emptyAlerts('unread')).toEqual({ title: 'Aucune alerte non lue', hint: '' })
    expect(emptyAlerts('resolved').title).toBe('Aucune alerte résolue dans l’historique')
  })
})

describe('stockAlerts : lignes d’alerte', () => {
  it('met en forme une rupture non lue', () => {
    const row = alertRow(out)

    expect(row).toMatchObject({
      id: 'a1',
      ingredientId: 'i3',
      name: 'Thon',
      label: 'Rupture critique',
      tone: 'danger',
      isNew: true,
      isResolved: false,
      message: out.message,
      detail: 'Stock constaté : 0 kg · Seuil minimum : 3 kg',
      resolvedAt: '',
    })
    expect(row.time).toContain('21/12/2026')
  })

  it('met en forme un stock bas déjà lu', () => {
    const row = alertRow({ ...out, status: 'low', remaining_quantity: 3.5, min_threshold: 4, is_read: true })

    expect(row).toMatchObject({
      label: 'Stock bas',
      tone: 'warning',
      isNew: false,
      detail: 'Stock constaté : 3,5 kg · Seuil minimum : 4 kg',
    })
  })

  it('une alerte levée est « effectuée » et n’est jamais nouvelle', () => {
    const row = alertRow({ ...out, status: 'low', resolved_at: '2026-12-21T11:00:00+01:00' })

    expect(row).toMatchObject({ label: 'Ravitaillement effectué', tone: 'success', isResolved: true, isNew: false })
    expect(row.resolvedAt).toContain('21/12/2026')
  })

  it('un statut inconnu est traité comme un stock bas', () => {
    expect(alertRow({ ...out, status: 'bizarre' }).label).toBe('Stock bas')
  })
})
