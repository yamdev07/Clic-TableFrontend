import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import PlatformTeam from '@/components/platform/PlatformTeam.vue'
import { useAuthStore } from '@/stores/auth'
import api from '@/services/api'

vi.mock('@/services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))

async function mountAs(role) {
  setActivePinia(createPinia())
  useAuthStore().user = { id: '1', role }
  api.get.mockResolvedValue({ data: { users: { data: [{ id: '9', name: 'Nadia', email: 'n@x.bj', role: 'sous_admin' }] } } })
  api.delete.mockResolvedValue({})
  const wrapper = mount(PlatformTeam)
  await flushPromises()
  return wrapper
}

describe('PlatformTeam', () => {
  it('permet au super admin de révoquer', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const wrapper = await mountAs('super_admin')
    await wrapper.find('[data-test="revoke"]').trigger('click')
    await flushPromises()
    expect(api.delete).toHaveBeenCalledWith('/platform/team/9')
  })

  it('ne montre aucune action au sous-admin', async () => {
    const wrapper = await mountAs('sous_admin')
    expect(wrapper.text()).toContain('Nadia')
    expect(wrapper.findAll('button')).toHaveLength(0)
    expect(useAuthStore().homeRoute).toBe('/platform')
  })
})
