// Numéros Mobile Money du restaurant : mêmes règles que le backend (PaymentNumberController).
import { OPERATOR_CHOICES } from '@/utils/cashDisplay'

const LABELS = Object.fromEntries(OPERATOR_CHOICES.map((choice) => [choice.key, choice.label]))
const BENIN_PHONE = /^\+229\d{8,10}$/

// Retire espaces, tirets, points et parenthèses (le backend ne retire que les espaces).
export function normalizePhone(value) {
  return String(value ?? '').replace(/[\s.\-()]/g, '')
}

export function isValidBeninPhone(value) {
  return BENIN_PHONE.test(normalizePhone(value))
}

// « +22997001122 » -> « +229 97 00 11 22 »
export function formatPhone(value) {
  const phone = normalizePhone(value)
  if (!/^\+229\d+$/.test(phone)) return phone
  return `+229 ${phone.slice(4).replace(/(\d{2})(?=\d)/g, '$1 ')}`
}

// Phrase d'aide : le premier défaut qui empêche l'enregistrement.
export function paymentNumberHint(form) {
  const phone = normalizePhone(form.phone)

  if (!phone) return 'Saisissez le numéro de téléphone (+229…).'
  if (!phone.startsWith('+229')) return 'Le numéro doit commencer par +229 (Bénin).'
  if (!BENIN_PHONE.test(phone)) return 'Le numéro doit contenir 8 à 10 chiffres après +229.'
  if (!String(form.beneficiary ?? '').trim()) return 'Indiquez le nom du bénéficiaire.'
  return ''
}

// Corps de POST /payment-numbers
export function buildPaymentNumberPayload(form) {
  return {
    operator: form.operator,
    phone_number: normalizePhone(form.phone),
    beneficiary_name: String(form.beneficiary ?? '').trim(),
    is_active: true,
  }
}

export function numberCards(list = []) {
  return list.map((item) => ({
    id: item.id,
    operator: item.operator,
    operatorLabel: LABELS[item.operator] ?? item.operator ?? '',
    phone: formatPhone(item.phone_number),
    beneficiary: item.beneficiary_name ?? '',
    isActive: Boolean(item.is_active),
    statusLabel: item.is_active ? 'Actif' : 'Inactif',
    raw: item,
  }))
}

export function deleteMessage(card) {
  return `Supprimer le numéro ${card.operatorLabel} ${card.phone} ?`
}
