import { describe, it, expect } from 'vitest'
import { ORDER_ACTION_ROLES, canActOnOrders } from '@/utils/orderAccess'

describe('canActOnOrders', () => {
  it('l’administrateur, le gérant et le serveur peuvent agir sur les commandes', () => {
    expect(ORDER_ACTION_ROLES).toEqual(['admin', 'manager', 'waiter'])
    for (const role of ORDER_ACTION_ROLES) expect(canActOnOrders(role)).toBe(true)
  })

  it('le caissier, le cuisinier et un utilisateur inconnu consultent seulement', () => {
    expect(canActOnOrders('cashier')).toBe(false)
    expect(canActOnOrders('kitchen')).toBe(false)
    expect(canActOnOrders(undefined)).toBe(false)
  })
})
