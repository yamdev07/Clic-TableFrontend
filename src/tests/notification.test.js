import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import Notification from '@/components/Notification.vue'
import { notif, toast } from '@/composables/useNotif'

describe('Notification — comportement non bloquant (Point 11)', () => {
  beforeEach(() => {
    notif.value = null
  })

  it("ne bloque pas les clics sur l'écran derrière la notification", async () => {
    const wrapper = mount(Notification)
    toast.info('Commande prête', { description: 'Table 3 — Prête au passe' })
    await wrapper.vm.$nextTick()

    const backdrop = wrapper.find('.notif-backdrop')
    expect(backdrop.exists()).toBe(true)

    const style = getComputedStyle(backdrop.element)
    expect(style.pointerEvents).toBe('none')
  })
})
