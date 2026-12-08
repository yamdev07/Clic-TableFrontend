import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useAuthStore } from '@/stores/auth'

vi.mock('@/services/api', () => ({
  default: {
    post: vi.fn(),
    get: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}))

describe("Accès à l'écran Tables", () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })

  it('admin, gérant, serveur et caissier y accèdent', () => {
    const store = useAuthStore()
    for (const role of ['admin', 'manager', 'waiter', 'cashier']) {
      store.user = { role }
      expect(store.canAccess('Tables'), role).toBe(true)
    }
  })

  it("le cuisinier et la plateforme n'y accèdent pas", () => {
    const store = useAuthStore()
    for (const role of ['kitchen', 'super_admin']) {
      store.user = { role }
      expect(store.canAccess('Tables'), role).toBe(false)
    }
  })

  it("le caissier garde ses autres accès et n'en gagne pas d'autres", () => {
    const store = useAuthStore()
    store.user = { role: 'cashier' }
    expect(store.canAccess('Payments')).toBe(true)
    expect(store.canAccess('Orders')).toBe(true)
    expect(store.canAccess('Menu')).toBe(true)
    expect(store.canAccess('Users')).toBe(false)
    expect(store.canAccess('Logs')).toBe(false)
    expect(store.canAccess('NewOrder')).toBe(false)
  })
})
