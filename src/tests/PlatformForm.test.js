import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import PlatformAccountForm from '@/components/platform/PlatformAccountForm.vue'
import api from '@/services/api'

vi.mock('@/services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }))

describe('PlatformAccountForm', () => {
  it('crée un compte dans le restaurant choisi', async () => {
    api.get.mockResolvedValue({ data: { restaurants: [{ id: 'r1', name: 'Chez Awa' }] } })
    api.post.mockResolvedValue({})
    const wrapper = mount(PlatformAccountForm)
    await flushPromises()
    await wrapper.find('[name="name"]').setValue('Ana')
    await wrapper.find('[name="email"]').setValue('ana@x.bj')
    await wrapper.find('[name="password"]').setValue('secret12')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith('/platform/users', { name: 'Ana', email: 'ana@x.bj', password: 'secret12', role: 'admin', restaurant_id: 'r1' })
    expect(wrapper.emitted('saved')).toBeTruthy()
  })

  it('modifie un compte sans changer le mot de passe', async () => {
    api.patch.mockResolvedValue({})
    const wrapper = mount(PlatformAccountForm, { props: { user: { id: '7', name: 'Ana', email: 'ana@x.bj' } } })
    await wrapper.find('textarea').setValue('Suivi')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(api.patch).toHaveBeenCalledWith('/platform/users/7', { name: 'Ana', email: 'ana@x.bj', password: null, platform_note: 'Suivi' })
  })
})
