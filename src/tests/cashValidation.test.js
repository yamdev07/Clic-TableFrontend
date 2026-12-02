import { describe, it, expect } from 'vitest'
import { buildValidationPayload, cashSessionTarget, validationRules,validationHint } from '@/utils/cashDisplay'

const register = (id, name, open = null) => ({ id, name, open_session: open })
const session = (code, openerId) => ({ code, opened_by: openerId ? { id: openerId, name: 'x' } : null })

const NO_SESSION = 'Aucune session de caisse ouverte : ouvrez le fond de caisse avant d’encaisser en espèces.'
const AMBIGUOUS = 'Plusieurs sessions de caisse sont ouvertes : ouvrez une session à votre nom pour encaisser en espèces.'

describe('cashSessionTarget', () => {
  it('prend la session ouverte par la personne qui encaisse', () => {
    const registers = [
      register('a', 'Caisse Principale', session('SC-1', 'u2')),
      register('b', 'Caisse Bar', session('SC-2', 'u1')),
    ]

    expect(cashSessionTarget(registers, 'u1', true)).toEqual({
      state: 'ok', label: 'Caisse Bar · SC-2', blocked: false, message: '',
    })
  })

  it('prend l’unique session ouverte, même ouverte par quelqu’un d’autre', () => {
    const registers = [register('a', 'Caisse Principale', session('SC-1', 'u2')), register('b', 'Caisse Bar')]

    expect(cashSessionTarget(registers, 'u1', true)).toMatchObject({
      state: 'ok', label: 'Caisse Principale · SC-1', blocked: false,
    })
  })

  it('plusieurs sessions sans que l’une soit la sienne : ambigu et bloqué', () => {
    const registers = [register('a', 'A', session('SC-1', 'u2')), register('b', 'B', session('SC-2', 'u3'))]

    expect(cashSessionTarget(registers, 'u1', false)).toEqual({
      state: 'ambiguous', label: '', blocked: true, message: AMBIGUOUS,
    })
  })

  it('deux sessions ouvertes par la même personne : ambigu', () => {
    const registers = [
      register('a', 'A', session('SC-1', 'u1')),
      register('b', 'B', session('SC-2', 'u1')),
      register('c', 'C', session('SC-3', 'u2')),
    ]

    expect(cashSessionTarget(registers, 'u1', true).state).toBe('ambiguous')
  })

  it('sans identité, ne confond pas des sessions sans ouvreur avec les siennes', () => {
    const registers = [register('a', 'A', session('SC-1', null)), register('b', 'B', session('SC-2', null))]

    expect(cashSessionTarget(registers, null, true).state).toBe('ambiguous')
  })

  it('aucune session : bloqué seulement si le restaurant l’exige', () => {
    const registers = [register('a', 'A')]

    expect(cashSessionTarget(registers, 'u1', true)).toEqual({
      state: 'none', label: '', blocked: true, message: NO_SESSION,
    })
    expect(cashSessionTarget(registers, 'u1', false)).toEqual({
      state: 'none', label: '', blocked: false, message: '',
    })
    expect(cashSessionTarget(registers, 'u1', null).blocked).toBe(false)
    expect(cashSessionTarget([], 'u1', true).blocked).toBe(true)
  })
})

describe('validationRules', () => {
  it('espèces : le montant reçu doit couvrir le total, la monnaie est calculée', () => {
    const cash = { method: 'cash', total_amount: 4920 }

    expect(validationRules(cash, { cashGiven: 4000 }).canConfirm).toBe(false)
    expect(validationRules(cash, { cashGiven: 4920 })).toMatchObject({ canConfirm: true, changeAmount: 0 })
    expect(validationRules(cash, { cashGiven: 10000 })).toMatchObject({ canConfirm: true, changeAmount: 5080 })
  })

  it('carte : confirmation obligatoire, référence facultative', () => {
    const card = { method: 'card', total_amount: 4920 }

    expect(validationRules(card, { receiptConfirmed: false })).toMatchObject({
      canConfirm: false, referenceRequired: false, referenceOptional: true, needsReceiptCheck: true,
    })
    expect(validationRules(card, { receiptConfirmed: true }).canConfirm).toBe(true)
  })

  it('mobile money : confirmation et référence obligatoires', () => {
    const mm = { method: 'mobile_money', total_amount: 4920 }

    expect(validationRules(mm, { receiptConfirmed: true, reference: '  ' }).canConfirm).toBe(false)
    expect(validationRules(mm, { receiptConfirmed: false, reference: 'TX-1' }).canConfirm).toBe(false)
    expect(validationRules(mm, { receiptConfirmed: true, reference: 'TX-1' })).toMatchObject({
      canConfirm: true, referenceRequired: true,
    })
  })

  it('demande absente ou moyen inconnu : jamais confirmable', () => {
    expect(validationRules(null, { receiptConfirmed: true, reference: 'x', cashGiven: 10 }).canConfirm).toBe(false)
    expect(validationRules({ method: 'cheque', total_amount: 1 }, { receiptConfirmed: true }).canConfirm).toBe(false)
  })
})

describe('buildValidationPayload', () => {
  it('espèces : ni référence ni autre champ', () => {
    expect(buildValidationPayload({ method: 'cash' }, 'ignorée')).toEqual({ receipt_confirmed: true })
  })

  it('carte : la référence n’est envoyée que si elle est saisie', () => {
    expect(buildValidationPayload({ method: 'card' }, '')).toEqual({ receipt_confirmed: true })
    expect(buildValidationPayload({ method: 'card' }, '  TPE-77 ')).toEqual({
      receipt_confirmed: true, reference: 'TPE-77',
    })
  })

  it('mobile money : la référence est envoyée sans espaces autour', () => {
    expect(buildValidationPayload({ method: 'mobile_money' }, ' TX-1 ')).toEqual({
      receipt_confirmed: true, reference: 'TX-1',
    })
  })
})
describe('validationHint', () => {
  it('dit pourquoi le bouton est grisé, étape par étape', () => {
    const mm = { method: 'mobile_money', total_amount: 100 }

    expect(validationHint(mm, {})).toBe('Cochez la vérification du téléphone caisse pour valider.')
    expect(validationHint(mm, { receiptConfirmed: true, reference: ' ' })).toBe(
      'Saisissez la référence de la transaction pour valider.',
    )
    expect(validationHint(mm, { receiptConfirmed: true, reference: 'TX-1' })).toBe('')
  })

  it('carte : seule la confirmation manque', () => {
    expect(validationHint({ method: 'card' }, {})).toBe('Cochez la vérification du terminal pour valider.')
    expect(validationHint({ method: 'card' }, { receiptConfirmed: true })).toBe('')
  })

  it('espèces : le montant doit couvrir le total, sans doubler le message de session', () => {
    const cash = { method: 'cash', total_amount: 4920 }

    expect(validationHint(cash, { cashGiven: 4000 })).toBe('Le montant reçu doit couvrir le total à encaisser.')
    expect(validationHint(cash, { cashGiven: 4920 })).toBe('')
    expect(validationHint(cash, { cashGiven: 10, sessionBlocked: true })).toBe('')
  })
})
