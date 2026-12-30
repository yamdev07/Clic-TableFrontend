import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ItemFormModal from '@/components/menu/ItemFormModal.vue'

const item = {
  id: 'p1',
  name: 'Yassa',
  description: null,
  price: 5500,
  preparation_time: 20,
  category_id: 'c1',
  image_url: 'yassa.jpg',
}

describe('ItemFormModal : modification', () => {
  it('préremplit le formulaire et renvoie les valeurs modifiées', async () => {
    const wrapper = mount(ItemFormModal, {
      props: { item, categories: [{ id: 'c1', name: 'Plats Principaux' }] },
    })

    expect(wrapper.text()).toContain('Modifier le plat')
    expect(wrapper.text()).toContain('Image actuelle')
        expect(wrapper.find('img.ifm-preview').attributes('src')).toBe('yassa.jpg')
    expect(wrapper.find('input[name="name"]').element.value).toBe('Yassa')
    expect(wrapper.find('select').element.value).toBe('c1')

    await wrapper.find('input[name="price"]').setValue('6000')
    await wrapper.find('.ifm-btn--save').trigger('click')

    expect(wrapper.emitted('confirm')[0][0]).toEqual({
      name: 'Yassa',
      description: '',
      price: 6000,
      category_id: 'c1',
      preparation_time: 20,
      image: null,
    })
  })
})
