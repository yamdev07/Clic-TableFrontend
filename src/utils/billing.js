// Aperçu des totaux d'une commande à partir des réglages du restaurant (GET /restaurant/billing).
// Même arrondi que le backend : partie entière de sous-total × taux. Ce n'est qu'un aperçu : le montant
// officiel est toujours celui que renvoie le backend après l'envoi de la commande.
export function orderTotals(subtotal, billing) {
  const base = Number(subtotal) || 0

  if (!billing) {
    return { subtotal: base, tax: null, service: null, total: null, taxEnabled: null, serviceEnabled: null }
  }

  const taxEnabled = Boolean(billing.tax_enabled)
  const serviceEnabled = Boolean(billing.service_charge_enabled)
  const tax = taxEnabled ? Math.trunc(base * (Number(billing.tax_rate) / 100)) : 0
  const service = serviceEnabled ? Math.trunc(base * (Number(billing.service_charge_rate) / 100)) : 0

  return {
    subtotal: base,
    tax,
    service,
    total: base + tax + service,
    taxEnabled,
    serviceEnabled,
    taxRate: Number(billing.tax_rate),
    serviceRate: Number(billing.service_charge_rate),
  }
}
