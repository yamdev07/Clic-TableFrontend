import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import NewOrder from '@/views/NewOrder.vue'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))
vi.mock('vue-router', () => ({
  useRoute: () => ({ params: {} }),
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('@/composables/useNotif', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/stores/menu', async () => {
  const { ref } = await import('vue')
  return {
    useMenuStore: () => ({
      spaces: [
        { id: 's1', name: 'Restaurant', type: 'restaurant' },
        { id: 's2', name: 'Bar', type: 'bar' },
      ],
      supplements: ref([]),
      loadSupplements: vi.fn(),
      loadSpaces: vi.fn(),
    }),
  }
})

import api from '@/services/api'

const category = (id, name, space, dishes) => ({
  id,
  name,
  menu_space_id: space,
  menu_items: dishes.map((dish, i) => ({
    id: `${id}-${i}`,
    name: dish,
    price: 1000,
    is_available: true,
    description: '',
  })),
})

describe('prise de commande : espaces', () => {
  it('montre l’espace choisi et masque les catégories vides', async () => {
    api.get.mockImplementation((url) =>
      Promise.resolve({
        data:
          url === '/menu'
            ? [
                category('c1', 'Entrées', 's1', ['Salade']),
                category('c2', 'Desserts', 's1', []),
                category('c3', 'Bières', 's2', ['Béninoise']),
              ]
            : [],
      }),
    )
    const pinia = createPinia()
    setActivePinia(pinia)
    const wrapper = mount(NewOrder, { global: { plugins: [pinia] } })
    await flushPromises()

    const dishes = () => wrapper.findAll('.dish-name').map((e) => e.text())
    const pills = () => wrapper.findAll('.cat-pill').map((e) => e.text())

    expect(dishes()).toEqual(['Salade'])
    expect(pills()).toEqual(['Tous les plats', 'Entrées'])

    await wrapper.findAll('button.spb-tab')[1].trigger('click')

    expect(dishes()).toEqual(['Béninoise'])
    expect(pills()).toEqual(['Tous les plats', 'Bières'])
  })
})
