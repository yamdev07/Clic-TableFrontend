import { describe, it, expect } from 'vitest'
import {
  buildPaymentNumberPayload,
  deleteMessage,
  formatPhone,
  isValidBeninPhone,
  normalizePhone,
  numberCards,
  paymentNumberHint,
} from '@/utils/paymentNumbers'

describe('normalizePhone', () => {
  it('retire espaces, tirets, points et parenthèses', () => {
    expect(normalizePhone(' +229 97-00.11 22 ')).toBe('+22997001122')
    expect(normalizePhone('+229 (01) 97 00 00 00')).toBe('+2290197000000')
  })

  it('valeur absente', () => {
    expect(normalizePhone(null)).toBe('')
    expect(normalizePhone(undefined)).toBe('')
  })
})

describe('isValidBeninPhone', () => {
  it('accepte +229 suivi de 8 à 10 chiffres', () => {
    expect(isValidBeninPhone('+22997001122')).toBe(true)
    expect(isValidBeninPhone('+229 01 97 00 00 00')).toBe(true)
  })

  it('refuse les autres indicatifs et les longueurs invalides', () => {
    expect(isValidBeninPhone('+22597001122')).toBe(false)
    expect(isValidBeninPhone('97001122')).toBe(false)
    expect(isValidBeninPhone('+2299700112')).toBe(false)
    expect(isValidBeninPhone('+229970011223344')).toBe(false)
    expect(isValidBeninPhone('+2299700abcd')).toBe(false)
  })
})

describe('formatPhone', () => {
  it('groupe les chiffres par deux après +229', () => {
    expect(formatPhone('+22997001122')).toBe('+229 97 00 11 22')
    expect(formatPhone('+2290197000000')).toBe('+229 01 97 00 00 00')
  })

  it('laisse intact ce qui n’est pas un numéro béninois', () => {
    expect(formatPhone('+22505441122')).toBe('+22505441122')
    expect(formatPhone('')).toBe('')
  })
})

describe('paymentNumberHint', () => {
  it('explique le premier défaut, étape par étape', () => {
    expect(paymentNumberHint({ phone: '', beneficiary: 'X' })).toBe('Saisissez le numéro de téléphone (+229…).')
    expect(paymentNumberHint({ phone: '+22597001122', beneficiary: 'X' })).toBe('Le numéro doit commencer par +229 (Bénin).')
    expect(paymentNumberHint({ phone: '+2299700', beneficiary: 'X' })).toBe('Le numéro doit contenir 8 à 10 chiffres après +229.')
    expect(paymentNumberHint({ phone: '+22997001122', beneficiary: ' ' })).toBe('Indiquez le nom du bénéficiaire.')
  })

  it('ne dit rien quand tout est valide', () => {
    expect(paymentNumberHint({ phone: '+229 97 00 11 22', beneficiary: 'Caisse VIP' })).toBe('')
  })
})

describe('buildPaymentNumberPayload', () => {
  it('envoie le numéro nettoyé, le bénéficiaire sans espaces autour, actif par défaut', () => {
    expect(
      buildPaymentNumberPayload({ operator: 'moov_money', phone: ' +229 96 00 11 22 ', beneficiary: ' Chez Awa ' }),
    ).toEqual({
      operator: 'moov_money',
      phone_number: '+22996001122',
      beneficiary_name: 'Chez Awa',
      is_active: true,
    })
  })
})

describe('numberCards', () => {
  const list = [
    { id: 'n1', operator: 'mtn_momo', phone_number: '+22997001122', beneficiary_name: 'Chez Awa - Caisse Principale', is_active: true },
    { id: 'n2', operator: 'celtiis_cash', phone_number: '+2290197000000', beneficiary_name: null, is_active: false },
  ]

  it('prépare l’affichage de chaque numéro', () => {
    const cards = numberCards(list)

    expect(cards[0]).toMatchObject({
      id: 'n1',
      operator: 'mtn_momo',
      operatorLabel: 'MTN MoMo',
      phone: '+229 97 00 11 22',
      beneficiary: 'Chez Awa - Caisse Principale',
      isActive: true,
      statusLabel: 'Actif',
    })
    expect(cards[0].raw).toBe(list[0])
    expect(cards[1]).toMatchObject({ phone: '+229 01 97 00 00 00', beneficiary: '', isActive: false, statusLabel: 'Inactif' })
  })
})

describe('deleteMessage', () => {
  it('nomme le numéro à supprimer', () => {
    const [card] = numberCards([
      { id: 'n1', operator: 'mtn_momo', phone_number: '+22997001122', beneficiary_name: 'X', is_active: true },
    ])

    expect(deleteMessage(card)).toBe('Supprimer le numéro MTN MoMo +229 97 00 11 22 ?')
  })
})
