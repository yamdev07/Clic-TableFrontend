import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import PlatformAccounts from '@/components/platform/PlatformAccounts.vue'
import { useAuthStore } from '@/stores/auth'
import api from '@/services/api'

vi.mock('@/services/api', () => ({ default: { get: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))

async function mountAs(role) {
  setActivePinia(createPinia())
  useAuthStore().user = { id: '1', role }
  const user = { id: '9', name: 'Jean', email: 'j@x.bj', role: 'waiter', is_active: true }
  api.get.mockResolvedValue({ data: { users: { data: [user], current_page: 1, last_page: 1 }, counts: {} } })
  api.delete.mockResolvedValue({})
  const wrapper = mount(PlatformAccounts)
  await flushPromises()
  return wrapper
}

describe('PlatformAccounts : suppression', () => {
  it('supprime seulement après confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const wrapper = await mountAs('super_admin')
    await wrapper.find('[data-test="delete"]').trigger('click')
    expect(api.delete).not.toHaveBeenCalled()

    confirm.mockReturnValue(true)
    await wrapper.find('[data-test="delete"]').trigger('click')
    await flushPromises()
    expect(api.delete).toHaveBeenCalledWith('/platform/users/9')
  })

  it('cache la corbeille au sous-admin', async () => {
    const wrapper = await mountAs('sous_admin')
    expect(wrapper.find('[data-test="delete"]').exists()).toBe(false)
  })
})
