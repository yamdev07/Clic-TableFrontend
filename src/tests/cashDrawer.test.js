import { describe, it, expect } from 'vitest'
import {
  DENOMINATIONS,
  closingPreview,
  sessionListItem,
  sessionReportView,
  sumDenominations,
} from '@/utils/cashDisplay'

export const closedReport = {
  session_id: 's1',
  code: 'SC-20261130-001',
  status: 'closed',
  cash_register: { id: 'c1', name: 'Caisse Principale', code: 'CAISSE-01', location: 'Accueil' },
  opened_at: '2026-11-30T11:11:00Z',
  closed_at: '2026-11-30T11:40:00Z',
  opened_by: { id: 'u1', name: 'Awa Koffi' },
  closed_by: { id: 'u1', name: 'Awa Koffi' },
  opening_balance: 50000,
  cash_collected: 9840,
  movements_in: 0,
  movements_out: 1000,
  expected_balance: 58840,
  closing_balance: 58000,
  difference: -840,
  payments_count: 1,
  opening_note: 'Fond vérifié',
  closing_note: 'Rendu en trop',
  movements: [{ id: 'm1', type: 'out', amount: 1000, reason: 'Achat', at: '2026-11-30T11:30:00Z', by: 'Awa Koffi' }],
  cash_payments: [
    { id: 'p1', order_number: 'ORD-9', table_number: '3', amount: 9840, paid_at: '2026-11-30T11:20:00Z', cashier: 'Awa Koffi' },
  ],
}

describe('sumDenominations', () => {
  it('additionne billets et pièces', () => {
    expect(sumDenominations({ 10000: 2, 500: 3 })).toBe(21500)
  })

  it('ignore les valeurs négatives, vides, décimales ou invalides', () => {
    expect(sumDenominations({ 10000: -2, 5000: '', 1000: 2.9, 500: 'x' })).toBe(2000)
    expect(sumDenominations()).toBe(0)
  })

  it('propose les coupures de la maquette', () => {
    expect(DENOMINATIONS).toEqual([10000, 5000, 2000, 1000, 500, 250, 100, 50, 25])
  })
})

describe('closingPreview', () => {
  it('conforme, excédent ou manquant', () => {
    expect(closingPreview(50000, 50000)).toEqual({
      difference: 0, tone: 'ok', label: 'Tiroir parfaitement conforme', amount: '0 F CFA',
    })
    expect(closingPreview(50000, 51000)).toEqual({
      difference: 1000, tone: 'surplus', label: 'Excédent détecté (oubli ou rendu)', amount: '+1 000 F CFA',
    })
    expect(closingPreview(50000, 48000)).toEqual({
      difference: -2000, tone: 'missing', label: 'Manquant détecté !', amount: '-2 000 F CFA',
    })
  })
})

describe('sessionListItem', () => {
  it('décrit une session ouverte', () => {
    expect(
      sessionListItem({ id: 's1', code: 'SC-1', status: 'open', opened_at: '2026-11-30T11:11:00Z', expected_balance: 50000 }),
    ).toMatchObject({
      id: 's1', code: 'SC-1', isOpen: true, statusLabel: 'Ouverte',
      dateLabel: '30/11/2026 à 12:11', amount: '50 000 F CFA', differenceLabel: '', differenceTone: '',
    })
  })

  it('décrit une session clôturée avec son écart', () => {
    const base = { id: 's2', code: 'SC-2', status: 'closed', opened_at: '2026-11-30T11:11:00Z', expected_balance: 50000 }

    expect(sessionListItem({ ...base, difference: 0 })).toMatchObject({
      isOpen: false, statusLabel: 'Clôturée', differenceLabel: 'Écart : 0 F CFA', differenceTone: 'ok',
    })
    expect(sessionListItem({ ...base, difference: -1000 })).toMatchObject({
      differenceLabel: 'Écart : -1 000 F CFA', differenceTone: 'missing',
    })
  })
})

describe('sessionReportView', () => {
  it('construit le rapport d’une session clôturée', () => {
    const view = sessionReportView(closedReport, 'Chez Awa')

    expect(view).toMatchObject({
      code: 'SC-20261130-001',
      title: 'Rapport de Caisse · SC-20261130-001',
      subtitle: 'Chez Awa · Caisse Principale (CAISSE-01)',
      isClosed: true,
      openedBy: 'Awa Koffi',
      openedAt: '30/11/2026 à 12:11',
      closedBy: 'Awa Koffi',
      expected: '58 840 F CFA',
      counted: '58 000 F CFA',
      difference: 'Écart : -840 F CFA',
      openingNote: 'Fond vérifié',
      closingNote: 'Rendu en trop',
    })
    expect(view.lines.map((l) => [l.label, l.value])).toEqual([
      ['Fond initial déclaré à l’ouverture', '50 000 F CFA'],
      ['(+) Encaissements en espèces (1 ticket(s))', '+9 840 F CFA'],
      ['(+) Apports en espèces', '+0 F CFA'],
      ['(−) Retraits en espèces', '-1 000 F CFA'],
    ])
    expect(view.total).toEqual({ label: 'Solde théorique calculé', value: '58 840 F CFA' })
    expect(view.movements[0]).toMatchObject({ reason: 'Achat', sign: '-', amount: '1 000 F CFA', at: '30/11/2026 à 12:30' })
    expect(view.payments[0]).toMatchObject({ orderNumber: '#ORD-9', place: 'Table 3', amount: '9 840 F CFA' })
  })

  it('une session en cours n’a ni comptage ni écart', () => {
    const view = sessionReportView({ ...closedReport, status: 'open', closed_at: null, closed_by: null, closing_balance: null, difference: null })

    expect(view).toMatchObject({ isClosed: false, closedBy: 'Session en cours', counted: 'En attente', difference: '' })
  })

  it('une commande à emporter est étiquetée « À emporter »', () => {
    const view = sessionReportView({ ...closedReport, cash_payments: [{ ...closedReport.cash_payments[0], table_number: null }] })

    expect(view.payments[0].place).toBe('À emporter')
  })

  it('renvoie null sans rapport', () => {
    expect(sessionReportView(null)).toBeNull()
  })

})
