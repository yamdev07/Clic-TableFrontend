import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('@/services/api', () => ({
  default: { post: vi.fn(() => Promise.resolve({})), get: vi.fn() },
}))
vi.mock('@/composables/useEcho', async (importOriginal) => {
  const original = await importOriginal()
  return { ...original, resetEcho: vi.fn() }
})

import { useAuthStore } from '@/stores/auth'
import { useCashStore } from '@/stores/cash'

describe('déconnexion', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })

  it('vide les données de la caisse', () => {
    const auth = useAuthStore()
    const cash = useCashStore()
    cash.loaded = true
    cash.pendingRequests = [{ id: 'a' }]
    cash.paymentsHistory = [{ id: 'p1' }]

    auth.logout({ remote: false })

    expect(cash.loaded).toBe(false)
    expect(cash.pendingRequests).toEqual([])
    expect(cash.paymentsHistory).toEqual([])
  })

  it('arrête le rechargement automatique de la caisse', () => {
    const auth = useAuthStore()
    const cash = useCashStore()
    const stop = vi.spyOn(cash, 'stopAutoRefresh')

    auth.logout({ remote: false })

    expect(stop).toHaveBeenCalled()
  })
})
