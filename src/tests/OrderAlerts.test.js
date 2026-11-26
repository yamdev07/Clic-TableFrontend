import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import OrderAlerts from '@/components/orders/OrderAlerts.vue'

const order = (id, extra = {}) => ({ id, order_number: `ORD-${id}`, type: 'dine_in', table: { number: '3' }, ...extra })
const item = (id) => ({ id, item_name: `Plat ${id}` })
const empty = () => ({ ready: [], blocking: [], allOut: [], info: [] })

const mountAlerts = (alerts) => mount(OrderAlerts, { props: { alerts: { ...empty(), ...alerts } } })
const buttonByText = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text)

describe('OrderAlerts', () => {
  it('n\'affiche rien sans alerte', () => {
    const wrapper = mountAlerts({})
    expect(wrapper.findAll('.oa-banner')).toHaveLength(0)
  })

  it('commande prête : confirmer le service', async () => {
    const o = order('A')
    const wrapper = mountAlerts({ ready: [{ order: o }] })
    expect(wrapper.text()).toContain('Commande prête au passe')
    expect(wrapper.text()).toContain('#ORD-A')
    expect(wrapper.text()).toContain('Table 3')

    await buttonByText(wrapper, 'Confirmer le service').trigger('click')
    expect(wrapper.emitted('serve')).toEqual([[o]])
  })

  it('plat indisponible : retirer le plat ou annuler la commande', async () => {
    const o = order('A')
    const bad = item('a1')
    const wrapper = mountAlerts({ blocking: [{ order: o, items: [bad] }] })
    expect(wrapper.text()).toContain('Plat indisponible sur #ORD-A')
    expect(wrapper.text()).toContain('Plat a1')

    await buttonByText(wrapper, 'Retirer Plat a1').trigger('click')
    await buttonByText(wrapper, 'Annuler la commande').trigger('click')
    expect(wrapper.emitted('remove')).toEqual([[o, bad]])
    expect(wrapper.emitted('cancel')).toEqual([[o]])
  })

  it('tous les plats en rupture : annuler la commande', async () => {
    const o = order('A', { type: 'takeaway', table: null })
    const wrapper = mountAlerts({ allOut: [{ order: o, items: [item('a1'), item('a2')] }] })
    expect(wrapper.text()).toContain('Tous les plats en rupture sur #ORD-A')
    expect(wrapper.text()).toContain('Plat a1, Plat a2')
    expect(wrapper.text()).toContain('À emporter')

    await buttonByText(wrapper, 'Annuler la commande').trigger('click')
    expect(wrapper.emitted('cancel')).toEqual([[o]])
  })

  it('information de rupture sur une commande lancée, sans bouton', () => {
    const wrapper = mountAlerts({ info: [{ order: order('B'), items: [item('b1')] }] })
    expect(wrapper.text()).toContain('Information rupture (#ORD-B)')
    expect(wrapper.text()).toContain('retiré(s) du total client (non facturé)')
    expect(wrapper.findAll('button')).toHaveLength(0)
  })

  it('compte les autres commandes concernées', () => {
    const wrapper = mountAlerts({
      ready: [{ order: order('A') }, { order: order('B') }, { order: order('C') }],
    })
    expect(wrapper.text()).toContain('#ORD-A')
    expect(wrapper.text()).toContain('+2 autre(s)')
  })
})
