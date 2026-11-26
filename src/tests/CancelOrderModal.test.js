import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CancelOrderModal from '@/components/orders/CancelOrderModal.vue'

const item = (id, extra = {}) => ({
  id,
  item_name: `Plat ${id}`,
  quantity: 2,
  kitchen_status: 'pending',
  out_of_stock_at: null,
  ...extra,
})

const order = (extra = {}) => ({
  id: 'o1',
  order_number: 'ORD-20261030-3NV7LQ',
  type: 'takeaway',
  table: null,
  items: [item('a'), item('b'), item('c')],
  ...extra,
})

const mountModal = (o = order(), props = {}) => mount(CancelOrderModal, { props: { order: o, ...props } })
const buttonByText = (wrapper, text) => wrapper.findAll('button').find((b) => b.text().includes(text))

describe('CancelOrderModal', () => {
  it('affiche le numéro, le lieu et le nombre de plats', () => {
    const text = mountModal().text()
    expect(text).toContain('Annuler la commande #ORD-20261030-3NV7LQ ?')
    expect(text).toContain('Commande à emporter · 3 plat(s)')
    expect(mountModal(order({ type: 'dine_in', table: { number: '5' } })).text()).toContain('Table 5')
  })

  it('contrôle cuisine : tous les plats en attente', () => {
    const text = mountModal().text()
    expect(text).toContain('Contrôle de sécurité cuisine')
    expect(text).toContain('Tous les plats en attente')
    expect(text).toContain('retirée de l\'écran cuisine')
  })

  it('contrôle cuisine : un plat déjà lancé', () => {
    const text = mountModal(order({ items: [item('a', { kitchen_status: 'cooking' })] })).text()
    expect(text).toContain('Des plats sont déjà lancés')
    expect(text).toContain("L'annulation sera refusée")
  })

  it('affiche l\'état de chaque plat', () => {
    const o = order({
      items: [item('a'), item('b', { kitchen_status: 'cooking' }), item('c', { out_of_stock_at: '2026-11-25T10:00:00Z' })],
    })
    const text = mountModal(o).text()
    expect(text).toContain('2x Plat a')
    expect(text).toContain('En attente')
    expect(text).toContain('En cuisson')
    expect(text).toContain('Rupture')
  })

  it('confirmer et conserver', async () => {
    const wrapper = mountModal()
    await buttonByText(wrapper, "Confirmer l'annulation").trigger('click')
    await buttonByText(wrapper, 'Conserver la commande').trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })

  it('désactive la confirmation pendant l\'annulation', () => {
    const wrapper = mountModal(order(), { busy: true })
    expect(buttonByText(wrapper, "Confirmer l'annulation").element.disabled).toBe(true)
  })
})
