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

describe("Accès et mode de l'écran Menu", () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.clearAllMocks()
  })

  it("le caissier peut ouvrir le Menu sans gagner d'autres accès", () => {
    const store = useAuthStore()
    store.user = { role: 'cashier' }

    expect(store.canAccess('Menu')).toBe(true)
    expect(store.canAccess('Payments')).toBe(true)
    expect(store.canAccess('Users')).toBe(false)
    expect(store.canAccess('Kitchen')).toBe(false)
  })

  it('menuMode : gestion, signalement ou consultation selon le rôle', () => {
    const store = useAuthStore()
    const expected = {
      admin: 'manage',
      manager: 'manage',
      kitchen: 'report',
      waiter: 'view',
      cashier: 'view',
    }

    for (const [role, mode] of Object.entries(expected)) {
      store.user = { role }
      expect(store.menuMode, `rôle ${role}`).toBe(mode)
    }
  })

  it('menuMode : consultation par défaut sans utilisateur ou pour un autre rôle', () => {
    const store = useAuthStore()
    expect(store.menuMode).toBe('view')

    store.user = { role: 'super_admin' }
    expect(store.menuMode).toBe('view')
  })
})
