import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PasswordField from '@/components/platform/PasswordField.vue'

describe('PasswordField', () => {
  it('affiche puis masque le mot de passe', async () => {
    const wrapper = mount(PasswordField, { props: { modelValue: 'secret12' } })
    const input = wrapper.find('input')
    expect(input.attributes('type')).toBe('password')

    await wrapper.find('button').trigger('click')
    expect(input.attributes('type')).toBe('text')

    await wrapper.find('button').trigger('click')
    expect(input.attributes('type')).toBe('password')
  })
})
