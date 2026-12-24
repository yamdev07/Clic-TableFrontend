import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import PlatformAccounts from '@/components/platform/PlatformAccounts.vue'
import api from '@/services/api'

vi.mock('@/services/api', () => ({ default: { get: vi.fn(), patch: vi.fn() } }))

describe('PlatformAccounts : blocage', () => {
  it('envoie le motif saisi', async () => {
    setActivePinia(createPinia())
    const user = { id: '1', name: 'Sonia', email: 's@x.bj', role: 'waiter', is_active: true }
    api.get.mockResolvedValue({ data: { users: { data: [user], current_page: 1, last_page: 1 }, counts: {} } })
    api.patch.mockResolvedValue({})

    const wrapper = mount(PlatformAccounts)
    await flushPromises()
    await wrapper.find('button.block').trigger('click')
    await wrapper.find('.modal input').setValue('Fraude')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(api.patch).toHaveBeenCalledWith('/platform/users/1/block', { reason: 'Fraude' })
    expect(wrapper.emitted('changed')).toBeTruthy()
  })
})
