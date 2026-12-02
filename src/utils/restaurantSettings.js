// Fonctions de l'écran « Mon restaurant » : paramètres fiscaux et aperçu de l'en-tête de facture.
// La simulation n'est qu'un aperçu : les vrais totaux sont toujours calculés par le backend.

export const TAX_RATE = 0.18
export const SERVICE_RATE = 0.05
export const SAMPLE_SUBTOTAL = 10000
export const FISCAL_MAX_LENGTH = 30

export const FISCAL_PRESETS = [
  { key: 'benin', label: 'Restaurant classique Bénin (18% + 5%)', tax: true, service: true },
  { key: 'no-vat', label: 'Non assujetti TVA (0% TVA + 5% Service)', tax: false, service: true },
  { key: 'takeaway', label: 'Vente à emporter pure (0% TVA + 0% Service)', tax: false, service: false },
]

const clean = (value) => String(value ?? '').trim()
const orNull = (value) => clean(value) || null

// Clé du préréglage qui correspond aux deux interrupteurs, ou null.
export function activePreset(taxEnabled, serviceEnabled) {
  const found = FISCAL_PRESETS.find(
    (preset) => preset.tax === Boolean(taxEnabled) && preset.service === Boolean(serviceEnabled),
  )
  return found ? found.key : null
}

// Ticket type de 10 000 F CFA. Même arrondi que le backend : partie entière de sous-total × taux.
export function simulateTicket(taxEnabled, serviceEnabled, subtotal = SAMPLE_SUBTOTAL) {
  const tax = taxEnabled ? Math.floor(subtotal * TAX_RATE) : 0
  const service = serviceEnabled ? Math.floor(subtotal * SERVICE_RATE) : 0
  return { subtotal, tax, service, total: subtotal + tax + service }
}

export function taxCopy(enabled) {
  return enabled
    ? {
        status: 'Activée (18 %)',
        text: 'Activée : une taxe de 18 % est calculée sur le sous-total de chaque nouvelle commande.',
      }
    : {
        status: 'Désactivée (0 %)',
        text: 'Désactivée : taxe = 0 F CFA (adapté aux restaurants non assujettis à la TVA).',
      }
}

export function serviceCopy(enabled) {
  return enabled
    ? {
        status: 'Activé (5 %)',
        text: 'Activé : 5 % de frais de service ajoutés sur les nouvelles commandes.',
      }
    : {
        status: 'Désactivé (0 %)',
        text: 'Désactivé : frais = 0 F CFA (adapté aux établissements de vente à emporter pure).',
      }
}

// « 13/30 » : nombre de caractères saisis sur le maximum.
export function counterLabel(value, max = FISCAL_MAX_LENGTH) {
  return `${clean(value).length}/${max}`
}

// Corps de PUT /restaurant
export function buildIdentityPayload(form) {
  return {
    name: clean(form.name),
    email: clean(form.email),
    phone: orNull(form.phone),
    address: orNull(form.address),
  }
}

// Corps de PATCH /restaurant/settings
export function buildFiscalPayload(form) {
  return {
    ifu: orNull(form.ifu),
    rccm: orNull(form.rccm),
    tax_enabled: Boolean(form.taxEnabled),
    service_charge_enabled: Boolean(form.serviceEnabled),
  }
}

// Aperçu de l'en-tête de facture : seules les lignes renseignées apparaissent.
export function invoiceHeaderPreview(form) {
  const phone = clean(form.phone)
  const email = clean(form.email)
  const ifu = clean(form.ifu)
  const rccm = clean(form.rccm)

  return {
    name: clean(form.name) || '—',
    address: clean(form.address),
    contact: [phone ? `Tél : ${phone}` : '', email].filter(Boolean).join(' · '),
    legal: [ifu ? `IFU : ${ifu}` : '', rccm ? `RCCM : ${rccm}` : ''].filter(Boolean).join(' · '),
  }
}
