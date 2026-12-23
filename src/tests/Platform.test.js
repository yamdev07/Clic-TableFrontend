import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Platform from '@/views/Platform.vue'
import api from '@/services/api'

vi.mock('@/services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

describe('Platform : onglets', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    api.get.mockImplementation(async (url) =>
      url === '/platform/stats'
        ? { data: { restaurants: 1 } }
        : { data: { data: [{ id: '1', name: 'Chez Awa', status: 'active' }], current_page: 1, last_page: 1 } },
    )
  })

  it('ouvre la vue d’ensemble par défaut', async () => {
    const wrapper = mount(Platform)
    await flushPromises()
    expect(wrapper.find('.stat-row').exists()).toBe(true)
    expect(wrapper.find('.r-card').exists()).toBe(false)
  })

  it('affiche les restaurants en cartes dans leur onglet', async () => {
    const wrapper = mount(Platform)
    await flushPromises()
    await wrapper.find('[data-test="view-restaurants"]').trigger('click')
    expect(wrapper.find('.r-card').text()).toContain('Chez Awa')
    expect(wrapper.find('.stat-row').exists()).toBe(false)
  })
})
