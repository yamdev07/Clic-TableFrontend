import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CashRequestsSection from '@/components/cash/CashRequestsSection.vue'
import { buildPendingQueue } from '@/utils/cashDisplay'

const request = {
  id: 'r1',
  orders: [{ id: 'o5', order_number: 'ORD-B' }],
  table: { id: 't2', number: '2' },
  requester: { name: 'Marie' },
  total_amount: 6000,
  method: 'mobile_money',
  operator: 'moov_money',
  phone_number: '+22997001122',
}

const awaitingOrder = {
  id: 'o1',
  order_number: 'ORD-A',
  status: 'served',
  due_amount: 4920,
  pending_collection_request_id: null,
  table: { number: '1' },
  user: { name: 'Jean Serveur' },
}

const mountSection = (requests = [], orders = [], props = {}) =>
  mount(CashRequestsSection, { props: { queue: buildPendingQueue(requests, orders), ...props } })

describe('CashRequestsSection', () => {
  it('compte les éléments actifs', () => {
    const wrapper = mountSection([request], [awaitingOrder])

    expect(wrapper.find('[data-test="count"]').text()).toBe('2 active(s)')
  })

  it('montre une commande servie en attente du choix serveur, sans bouton actif', () => {
    const card = mountSection([], [awaitingOrder]).find('[data-test="awaiting-card"]')

    expect(card.text()).toContain('#ORD-A')
    expect(card.text()).toContain('Table 1')
    expect(card.text()).toContain('4 920 F CFA')
    expect(card.text()).toContain('Jean Serveur')
    expect(card.text()).toContain('En attente choix serveur')
    expect(card.find('button').attributes('disabled')).toBeDefined()
  })

  it('montre une demande Mobile Money avec l’opérateur et le numéro, et émet la validation', async () => {
    const wrapper = mountSection([request])
    const card = wrapper.find('[data-test="request-card"]')

    expect(card.text()).toContain('#ORD-B')
    expect(card.text()).toContain('Table 2')
    expect(card.text()).toContain('Mobile Money')
    expect(card.text()).toContain('Moov Money')
    expect(card.text()).toContain('+22997001122')

    const button = card.find('[data-test="collect"]')
    expect(button.text()).toContain('Encaisser 6 000 F CFA')
    await button.trigger('click')

    expect(wrapper.emitted('validate')[0]).toEqual([request])
  })

  it('affiche « À emporter » sans table', () => {
    const wrapper = mountSection([{ ...request, table: null }])

    expect(wrapper.find('[data-test="request-card"]').text()).toContain('À emporter')
  })

  it('affiche la carte bancaire', () => {
    const wrapper = mountSection([{ ...request, method: 'card', operator: null, phone_number: null }])

    expect(wrapper.find('[data-test="request-card"]').text()).toContain('Carte bancaire')
  })

  it('désactive Encaisser pendant une validation', () => {
    const wrapper = mountSection([request], [], { submitting: true })

    expect(wrapper.find('[data-test="collect"]').attributes('disabled')).toBeDefined()
  })

  it('le dit quand il n’y a rien à encaisser', () => {
    expect(mountSection().text()).toContain('Aucune commande servie ni demande d’encaissement en attente.')
  })
})
