import { describe, it, expect } from 'vitest'
import {
  FISCAL_PRESETS,
  activePreset,
  buildFiscalPayload,
  buildIdentityPayload,
  counterLabel,
  invoiceHeaderPreview,
  serviceCopy,
  simulateTicket,
  taxCopy,
} from '@/utils/restaurantSettings'

describe('simulateTicket', () => {
  it('applique 18 % de TVA et 5 % de service sur un ticket de 10 000', () => {
    expect(simulateTicket(true, true)).toEqual({ subtotal: 10000, tax: 1800, service: 500, total: 12300 })
  })

  it('sans TVA ni service, le total est le sous-total', () => {
    expect(simulateTicket(false, false)).toEqual({ subtotal: 10000, tax: 0, service: 0, total: 10000 })
  })

  it('TVA seule ou service seul', () => {
    expect(simulateTicket(false, true).total).toBe(10500)
    expect(simulateTicket(true, false).total).toBe(11800)
  })

  it('arrondit comme le backend (partie entière)', () => {
    expect(simulateTicket(true, true, 1234)).toEqual({ subtotal: 1234, tax: 222, service: 61, total: 1517 })
  })
})

describe('préréglages fiscaux', () => {
  it('propose les trois préréglages de la maquette', () => {
    expect(FISCAL_PRESETS.map((p) => p.label)).toEqual([
      'Restaurant classique Bénin (18% + 5%)',
      'Non assujetti TVA (0% TVA + 5% Service)',
      'Vente à emporter pure (0% TVA + 0% Service)',
    ])
  })

  it('reconnaît le préréglage actif', () => {
    expect(activePreset(true, true)).toBe('benin')
    expect(activePreset(false, true)).toBe('no-vat')
    expect(activePreset(false, false)).toBe('takeaway')
    expect(activePreset(true, false)).toBeNull()
  })
})

describe('textes des interrupteurs', () => {
  it('TVA', () => {
    expect(taxCopy(true)).toEqual({
      status: 'Activée (18 %)',
      text: 'Activée : une taxe de 18 % est calculée sur le sous-total de chaque nouvelle commande.',
    })
    expect(taxCopy(false)).toEqual({
      status: 'Désactivée (0 %)',
      text: 'Désactivée : taxe = 0 F CFA (adapté aux restaurants non assujettis à la TVA).',
    })
  })

  it('frais de service', () => {
    expect(serviceCopy(true)).toEqual({
      status: 'Activé (5 %)',
      text: 'Activé : 5 % de frais de service ajoutés sur les nouvelles commandes.',
    })
    expect(serviceCopy(false)).toEqual({
      status: 'Désactivé (0 %)',
      text: 'Désactivé : frais = 0 F CFA (adapté aux établissements de vente à emporter pure).',
    })
  })
})

describe('counterLabel', () => {
  it('compte les caractères sur 30', () => {
    expect(counterLabel('0201810034567')).toBe('13/30')
    expect(counterLabel(null)).toBe('0/30')
    expect(counterLabel('abc', 10)).toBe('3/10')
  })
})

describe('payloads', () => {
  it('identité : espaces retirés, champs vides envoyés à null', () => {
    expect(buildIdentityPayload({ name: ' Chez Awa ', email: ' a@b.ci ', phone: '  ', address: ' Cotonou ' })).toEqual({
      name: 'Chez Awa',
      email: 'a@b.ci',
      phone: null,
      address: 'Cotonou',
    })
  })

  it('fiscal : noms attendus par le backend', () => {
    expect(buildFiscalPayload({ ifu: ' 123 ', rccm: '', taxEnabled: true, serviceEnabled: false })).toEqual({
      ifu: '123',
      rccm: null,
      tax_enabled: true,
      service_charge_enabled: false,
    })
  })
})

describe('invoiceHeaderPreview', () => {
  it('construit l’aperçu complet', () => {
    expect(
      invoiceHeaderPreview({
        name: 'Chez Awa',
        address: 'Cotonou',
        phone: '+22997001122',
        email: 'a@b.ci',
        ifu: '123',
        rccm: 'RB/1',
      }),
    ).toEqual({
      name: 'Chez Awa',
      address: 'Cotonou',
      contact: 'Tél : +22997001122 · a@b.ci',
      legal: 'IFU : 123 · RCCM : RB/1',
    })
  })

  it('n’affiche que ce qui est renseigné', () => {
    expect(invoiceHeaderPreview({ name: 'X', email: 'a@b.ci', ifu: '123' })).toEqual({
      name: 'X',
      address: '',
      contact: 'a@b.ci',
      legal: 'IFU : 123',
    })
    expect(invoiceHeaderPreview({}).name).toBe('—')
    expect(invoiceHeaderPreview({ name: 'X' }).legal).toBe('')
  })
})
