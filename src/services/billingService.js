import api from '@/services/api'

export const billingService = {
  // { tax_enabled, tax_rate, service_charge_enabled, service_charge_rate }
  async fetchBilling() {
    const res = await api.get('/restaurant/billing')
    return res.data
  },
}
