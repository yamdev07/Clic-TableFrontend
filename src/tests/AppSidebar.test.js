import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick, reactive } from 'vue'
import App from '@/App.vue'

const route = reactive({ path: '/', matched: [] })
vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('@/components/Sidebar.vue', async () => {
  const { h } = await import('vue')
  return { default: { render: () => h('aside', { class: 'fake-sidebar' }) } }
})

describe('App : barre latérale restaurant', () => {
  it('attend la fin de la navigation avant de l’afficher', async () => {
    setActivePinia(createPinia())
    const wrapper = mount(App, { global: { stubs: { RouterView: true, Notification: true } } })
    expect(wrapper.find('.fake-sidebar').exists()).toBe(false)

    route.matched = [{}]
    await nextTick()
    expect(wrapper.find('.fake-sidebar').exists()).toBe(true)
  })
})
