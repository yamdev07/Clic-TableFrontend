import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useMenuStore } from '@/stores/menu'
import { menuService } from '@/services/menuService'

vi.mock('@/services/menuService', () => ({
  menuService: { updateItem: vi.fn(), fetchMenu: vi.fn() },
}))

describe('store menu : modifier un plat', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('envoie la modification puis recharge le menu', async () => {
    menuService.updateItem.mockResolvedValueOnce({})
    menuService.fetchMenu.mockResolvedValueOnce([])
    const store = useMenuStore()

    expect(await store.updateItem('p1', { name: 'Neuf' })).toBe(true)
    expect(menuService.updateItem).toHaveBeenCalledWith('p1', { name: 'Neuf' })
    expect(menuService.fetchMenu).toHaveBeenCalledTimes(1)
    expect(store.saving).toBe(false)
  })

  it('renvoie false sans recharger si le backend refuse', async () => {
    menuService.updateItem.mockRejectedValueOnce(new Error('422'))
    const store = useMenuStore()

    expect(await store.updateItem('p1', { price: -1 })).toBe(false)
    expect(menuService.fetchMenu).not.toHaveBeenCalled()
    expect(store.saving).toBe(false)
  })
})
