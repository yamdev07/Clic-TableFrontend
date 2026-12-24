import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import Dialog from '@/components/platform/PlatformRestaurantDialog.vue'
import api from '@/services/api'

vi.mock('@/services/api', () => ({ default: { post: vi.fn(), patch: vi.fn() } }))

describe('PlatformRestaurantDialog', () => {
  it('bloque un restaurant avec son motif', async () => {
    api.patch.mockResolvedValue({})
    const wrapper = mount(Dialog, { props: { mode: 'block', restaurant: { id: 'r1', name: 'GKS' } } })
    await wrapper.find('[name="reason"]').setValue('Impayé')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(api.patch).toHaveBeenCalledWith('/platform/restaurants/r1', { status: 'suspended', reason: 'Impayé' })
    expect(wrapper.emitted('saved')).toBeTruthy()
  })

  it('crée un restaurant avec son administrateur', async () => {
    api.post.mockResolvedValue({})
    const wrapper = mount(Dialog, { props: { mode: 'create' } })
    for (const [name, value] of [['restaurant_name', 'Chez Test'], ['name', 'Ana'], ['email', 'ana@x.bj'], ['password', 'Secret1234']]) {
      await wrapper.find(`[name="${name}"]`).setValue(value)
    }
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith('/platform/restaurants', { restaurant_name: 'Chez Test', phone: null, name: 'Ana', email: 'ana@x.bj', password: 'Secret1234' })
  })
})
