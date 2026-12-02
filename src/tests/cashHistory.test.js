import { describe, it, expect } from 'vitest'
import {
  DIRECT_METHOD_CHOICES,
  OPERATOR_CHOICES,
  buildDirectPayload,
  directPaymentHint,
  directPaymentRules,
  receiptView,
} from '@/utils/cashDisplay'

const receipt = {
  receipt_number: 'FA-20261202-0001',
  issued_at: '2026-12-02T10:30:00+01:00',
  preview: false,
  restaurant: { name: 'Chez Awa', ifu: '123', rccm: 'RB/1', phone: '+22997001122', address: 'Cotonou' },
  order: { order_number: 'ORD-1', type: 'dine_in', table: { number: '3' }, guest_count: 2, waiter: { name: 'Jean Serveur' } },
  items: [
    {
      name: 'Yassa',
      quantity: 2,
      unit_price: 5500,
      options: [{ name: 'Pimenté', price_delta: 0 }, { name: 'Œuf', price_delta: 300 }],
      line_total: 11600,
    },
  ],
  totals: { subtotal: 11600, tax: 2088, service_charge: 580, total: 14268, paid_amount: 14268 },
  payments: [
    { method: 'mobile_money', operator: 'moov_money', reference: 'TX-1', amount: 14268, paid_at: '2026-12-02T10:31:00+01:00', cashier: { name: 'Marie' } },
  ],
}

describe('directPaymentRules', () => {
  it('espèces : le montant reçu doit couvrir le reste à payer, la monnaie est calculée', () => {
    expect(directPaymentRules(4920, { method: 'cash', cashGiven: 4000 }).canConfirm).toBe(false)
    expect(directPaymentRules(4920, { method: 'cash', cashGiven: 4920 })).toMatchObject({ canConfirm: true, changeAmount: 0 })
    expect(directPaymentRules(4920, { method: 'cash', cashGiven: 10000 })).toMatchObject({ canConfirm: true, changeAmount: 5080 })
  })

  it('carte : confirmation obligatoire, référence facultative', () => {
    expect(directPaymentRules(4920, { method: 'card' })).toMatchObject({ canConfirm: false, referenceRequired: false, referenceOptional: true })
    expect(directPaymentRules(4920, { method: 'card', receiptConfirmed: true }).canConfirm).toBe(true)
  })

  it('mobile money : opérateur, confirmation et référence obligatoires', () => {
    const base = { method: 'mobile_money', operator: 'moov_money', receiptConfirmed: true, reference: 'TX-1' }

    expect(directPaymentRules(4920, base).canConfirm).toBe(true)
    expect(directPaymentRules(4920, { ...base, operator: null }).canConfirm).toBe(false)
    expect(directPaymentRules(4920, { ...base, receiptConfirmed: false }).canConfirm).toBe(false)
    expect(directPaymentRules(4920, { ...base, reference: '  ' }).canConfirm).toBe(false)
  })

  it('rien à encaisser : jamais confirmable', () => {
    expect(directPaymentRules(0, { method: 'cash', cashGiven: 100 }).canConfirm).toBe(false)
  })

  it('propose les trois moyens et les trois opérateurs', () => {
    expect(DIRECT_METHOD_CHOICES.map((c) => c.key)).toEqual(['cash', 'card', 'mobile_money'])
    expect(OPERATOR_CHOICES.map((c) => c.key)).toEqual(['mtn_momo', 'moov_money', 'celtiis_cash'])
  })
})

describe('directPaymentHint', () => {
  it('dit ce qui manque, étape par étape', () => {
    expect(directPaymentHint(4920, { method: 'mobile_money' })).toBe('Choisissez l’opérateur Mobile Money.')
    expect(directPaymentHint(4920, { method: 'mobile_money', operator: 'mtn_momo' })).toBe(
      'Cochez la vérification du téléphone caisse pour valider.',
    )
    expect(directPaymentHint(4920, { method: 'mobile_money', operator: 'mtn_momo', receiptConfirmed: true })).toBe(
      'Saisissez la référence de la transaction pour valider.',
    )
    expect(directPaymentHint(4920, { method: 'card' })).toBe('Cochez la vérification du terminal pour valider.')
    expect(directPaymentHint(4920, { method: 'cash', cashGiven: 10 })).toBe('Le montant reçu doit couvrir le total à encaisser.')
  })

  it('ne dit rien quand tout est prêt, ni pour une session bloquante (déjà expliquée)', () => {
    expect(directPaymentHint(4920, { method: 'card', receiptConfirmed: true })).toBe('')
    expect(directPaymentHint(4920, { method: 'cash', cashGiven: 10, sessionBlocked: true })).toBe('')
  })
})

describe('buildDirectPayload', () => {
  it('espèces : le montant reçu est envoyé pour la monnaie', () => {
    expect(buildDirectPayload(4920, { method: 'cash', cashGiven: 10000 })).toEqual({
      amount: 4920, method: 'cash', receipt_confirmed: true, cash_given: 10000,
    })
    expect(buildDirectPayload(4920, { method: 'cash', cashGiven: 0 })).toEqual({
      amount: 4920, method: 'cash', receipt_confirmed: true,
    })
  })

  it('carte : la référence n’est envoyée que si elle est saisie', () => {
    expect(buildDirectPayload(4920, { method: 'card' })).toEqual({ amount: 4920, method: 'card', receipt_confirmed: true })
    expect(buildDirectPayload(4920, { method: 'card', reference: ' TPE-7 ' })).toEqual({
      amount: 4920, method: 'card', receipt_confirmed: true, reference: 'TPE-7',
    })
  })

  it('mobile money : opérateur et référence', () => {
    expect(buildDirectPayload(4920, { method: 'mobile_money', operator: 'celtiis_cash', reference: ' R1 ' })).toEqual({
      amount: 4920, method: 'mobile_money', receipt_confirmed: true, operator: 'celtiis_cash', reference: 'R1',
    })
  })
})

describe('receiptView', () => {
  it('construit la facture définitive à partir de la réponse du backend', () => {
    const view = receiptView(receipt)

    expect(view).toMatchObject({
      preview: false,
      title: 'Facture Définitive Client',
      number: 'FA-20261202-0001',
      orderNumber: '#ORD-1',
      typeLabel: 'SUR PLACE',
      placeLabel: 'Table 3',
      guests: '2 pers.',
      issuedAt: '02/12/2026 à 10:30',
      waiter: 'Jean Serveur',
      total: '14 268 F CFA',
      paidAmount: '14 268 F CFA',
      status: 'PAYÉ INTÉGRALEMENT · QUITTANCE VALIDÉE',
    })
    expect(view.restaurant).toEqual({ name: 'Chez Awa', address: 'Cotonou', phone: '+22997001122', ifu: '123', rccm: 'RB/1' })
    expect(view.items[0]).toEqual({
      label: '2x Yassa',
      total: '11 600 F CFA',
      options: [{ name: 'Pimenté', price: 'Inclus' }, { name: 'Œuf', price: '+300 F CFA' }],
    })
    expect(view.totalRows.map((row) => [row.label, row.value])).toEqual([
      ['Sous-total HT', '11 600 F CFA'],
      ['TVA (18 %)', '2 088 F CFA'],
      ['Frais de service (5 %)', '580 F CFA'],
    ])
    expect(view.payments).toEqual([
      { method: 'Mobile Money (Moov Money)', reference: 'TX-1', cashier: 'Marie', time: '10:31', amount: '14 268 F CFA' },
    ])
  })

  it('l’aperçu d’une commande non payée n’a ni numéro ni montant réglé', () => {
    const view = receiptView({ ...receipt, preview: true, receipt_number: null, payments: [] })

    expect(view).toMatchObject({
      title: 'Aperçu Facture Provisoire',
      number: '',
      paidAmount: '',
      banner: 'APERÇU PROVISOIRE',
      status: 'EN ATTENTE DU RÈGLEMENT EN CAISSE',
    })
    expect(view.payments).toEqual([])
  })

  it('TVA et service désactivés : la facture le dit sans inventer de taux', () => {
    const view = receiptView({ ...receipt, totals: { ...receipt.totals, tax: 0, service_charge: 0, total: 11600 } })

    expect(view.totalRows.map((row) => row.label)).toEqual([
      'Sous-total HT', 'TVA (non appliquée)', 'Frais de service (non appliqués)',
    ])
  })

  it('une commande à emporter', () => {
    const view = receiptView({ ...receipt, order: { ...receipt.order, type: 'takeaway', table: null, guest_count: null } })

    expect(view).toMatchObject({ typeLabel: 'À EMPORTER', placeLabel: 'À emporter', guests: '' })
  })

  it('renvoie null sans facture', () => {
    expect(receiptView(null)).toBeNull()
  })
})
