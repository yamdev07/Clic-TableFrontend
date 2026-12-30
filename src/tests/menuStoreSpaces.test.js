import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useMenuStore } from '@/stores/menu'
import { menuService } from '@/services/menuService'

vi.mock('@/services/menuService', () => ({
  menuService: { fetchSpaces: vi.fn(), createSpace: vi.fn(), fetchMenu: vi.fn() },
}))

describe('store menu : espaces', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('crée un espace puis recharge les espaces et le menu', async () => {
    menuService.createSpace.mockResolvedValueOnce({ id: 's1' })
    menuService.fetchSpaces.mockResolvedValueOnce([{ id: 's1', name: 'Bar', type: 'bar' }])
    menuService.fetchMenu.mockResolvedValueOnce([
      { id: 'c1', name: 'Bières', menu_space_id: 's1', menu_items: [] },
    ])
    const store = useMenuStore()

    expect(await store.createSpace({ name: 'Bar', type: 'bar' })).toBe('s1')
    expect(store.spaces).toEqual([{ id: 's1', name: 'Bar', type: 'bar' }])
    expect(store.categories[0].menu_space_id).toBe('s1')
  })

  it('renvoie null sans recharger si le backend refuse', async () => {
    menuService.createSpace.mockRejectedValueOnce(new Error('422'))
    const store = useMenuStore()

    expect(await store.createSpace({ name: 'Bar', type: 'bar' })).toBeNull()
    expect(menuService.fetchMenu).not.toHaveBeenCalled()
    expect(store.saving).toBe(false)
  })
})
