import { defineStore } from 'pinia'
import { billingService } from '@/services/billingService'
import { orderTotals } from '@/utils/billing'

export const useBillingStore = defineStore('billing', {
  state: () => ({ billing: null }),

  actions: {
    // Charge les réglages (une seule fois, sauf force = true)
    async load(force = false) {
      if (this.billing && !force) return true
      try {
        this.billing = await billingService.fetchBilling()
        return true
      } catch {
        return false
      }
    },

    totalsFor(subtotal) {
      return orderTotals(subtotal, this.billing)
    },
  },
})
