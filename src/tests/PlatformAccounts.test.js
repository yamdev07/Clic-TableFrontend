import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Platform from '@/views/Platform.vue'
import api from '@/services/api'

vi.mock('@/services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

describe('Platform : comptes', () => {
  it('affiche le nombre de comptes puis leur liste', async () => {
    setActivePinia(createPinia())
    api.get.mockImplementation(async (url) => {
      if (url === '/platform/users') {
        const user = { id: '1', name: 'Sonia Akpo', email: 's@x.bj', role: 'admin', is_active: true, restaurant: { name: 'Ebène', status: 'suspended' } }
        return { data: { users: { data: [user], current_page: 1, last_page: 1 }, counts: { total: 7, active: 6, blocked: 1 } } }
      }
      return url === '/platform/stats' ? { data: {} } : { data: { data: [], current_page: 1, last_page: 1 } }
    })

    const wrapper = mount(Platform)
    await flushPromises()
    expect(wrapper.find('.stat-row').text()).toContain('7')

    await wrapper.find('[data-test="view-accounts"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('table').text()).toContain('Sonia Akpo')
    expect(wrapper.find('table').text()).toContain('Restaurant suspendu')
  })
})
