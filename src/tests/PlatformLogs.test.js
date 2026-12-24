import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import PlatformLogs from '@/components/platform/PlatformLogs.vue'
import api from '@/services/api'

vi.mock('@/services/api', () => ({ default: { get: vi.fn() } }))

describe('PlatformLogs', () => {
  it('affiche les actions et filtre par type', async () => {
    const log = { id: 1, action: 'restaurant.suspended', target_name: 'GKS FOOD', details: 'Restaurant suspendu', actor_name: 'Super Admin', actor_role: 'super_admin', created_at: '2026-12-24T08:00:00Z' }
    api.get.mockResolvedValue({ data: { data: [log], total: 1, current_page: 1, last_page: 1 } })

    const wrapper = mount(PlatformLogs)
    await flushPromises()
    expect(wrapper.text()).toContain('GKS FOOD')
    expect(wrapper.text()).toContain('Super Administrateur')
    expect(wrapper.emitted('total')[0]).toEqual([1])

    await wrapper.findAll('button.pill')[1].trigger('click')
    expect(api.get).toHaveBeenLastCalledWith('/platform/logs', { params: { page: 1, type: 'user', search: undefined } })
  })
})
