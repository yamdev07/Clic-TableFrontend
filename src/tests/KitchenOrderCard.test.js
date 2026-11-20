import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import KitchenOrderCard from '@/components/kitchen/KitchenOrderCard.vue'

const NOW = Date.parse('2026-11-18T10:10:00Z')

const makeItem = (extra = {}) => ({
  id: 'i1',
  item_name: 'Frites Maison',
  quantity: 2,
  kitchen_status: 'pending',
  out_of_stock: false,
  special_instructions: null,
  started_at: null,
  ready_at: null,
  options: [],
  ...extra,
})

const makeOrder = (extra = {}) => ({
  id: 'o1',
  order_number: 'ORD-20261116-Y15109',
  status: 'in_progress',
  type: 'dine_in',
  table: { number: '8' },
  guest_count: 4,
  confirmed_at: '2026-11-18T10:00:00.000000Z',
  kitchen_stage: 'pending',
  estimated_prep_time: 15,
  items: [makeItem()],
  ...extra,
})

const mountCard = (order, props = {}) =>
  mount(KitchenOrderCard, { props: { order, now: NOW, ...props } })

describe('KitchenOrderCard', () => {
  it('affiche le numéro, la table et le nombre de couverts', () => {
    const text = mountCard(makeOrder()).text()
    expect(text).toContain('#ORD-20261116-Y15109')
    expect(text).toContain('Table 8 · 4 pers.')
  })

  it("affiche « À emporter » et aucune table pour une commande à emporter", () => {
    const text = mountCard(makeOrder({ type: 'takeaway', table: null, guest_count: null })).text()
    expect(text).toContain('À emporter')
    expect(text).toContain('à emballer')
    expect(text).not.toContain('Table')
  })

  it('commande en attente : bouton de lancement, heure visée, durée max, pas de bouton rupture', () => {
    const wrapper = mountCard(makeOrder({ status: 'open' }))
    expect(wrapper.text()).toContain('Lancer la préparation')
    expect(wrapper.text()).toContain('Prêt visé à 11:15')
    expect(wrapper.text()).toContain('Max 15 min')
    expect(wrapper.find('.koc-rupture').exists()).toBe(false)
  })

  it("affiche « En retard » quand l'heure visée est dépassée", () => {
    const wrapper = mountCard(makeOrder(), { now: Date.parse('2026-11-18T10:20:00Z') })
    expect(wrapper.text()).toContain('En retard')
  })

  it('commande en préparation : minutes écoulées, progression locale et bouton « tous les plats prêts »', async () => {
    const started = '2026-11-18T10:01:00.000000Z'
    const wrapper = mountCard(
      makeOrder({
        kitchen_stage: 'preparing',
        items: [
          makeItem({ id: 'a', kitchen_status: 'cooking', started_at: started }),
          makeItem({ id: 'b', item_name: 'Alloco', kitchen_status: 'cooking', started_at: started }),
        ],
      }),
    )

    expect(wrapper.text()).toContain('Marquer tous les plats prêts')
    expect(wrapper.text()).toContain('9/15m')
    expect(wrapper.text()).toContain('0%')

    await wrapper.findAll('.koc-check')[0].trigger('click')
    expect(wrapper.text()).toContain('50%')
  })

  it('rupture : bouton seulement pour un plat à faire ; plat barré avec le badge « Rupture »', () => {
    const wrapper = mountCard(
      makeOrder({
        kitchen_stage: 'preparing',
        items: [
          makeItem({ id: 'a', kitchen_status: 'cooking' }),
          makeItem({ id: 'b', item_name: 'Alloco', kitchen_status: 'served', out_of_stock: true }),
        ],
      }),
    )
    expect(wrapper.findAll('.koc-rupture')).toHaveLength(1)
    expect(wrapper.text()).toContain('Rupture')
    expect(wrapper.find('.koc-item.is-out').text()).toContain('Alloco')
  })

  it("n'affiche pas le bouton de rupture si la commande n'est pas en préparation", () => {
    const order = makeOrder({
      status: 'ready',
      kitchen_stage: 'ready',
      items: [makeItem({ kitchen_status: 'ready' })],
    })
    expect(mountCard(order).find('.koc-rupture').exists()).toBe(false)
  })

  it("tous les plats en rupture : message d'alerte et aucun bouton d'action", () => {
    const wrapper = mountCard(
      makeOrder({ items: [makeItem({ kitchen_status: 'served', out_of_stock: true })] }),
    )
    expect(wrapper.text()).toContain('Tous les plats sont en rupture')
    expect(wrapper.find('.koc-btn').exists()).toBe(false)
  })

  it("commande prête : heure de passage et bouton pour appeler le serveur", () => {
    const wrapper = mountCard(
      makeOrder({
        status: 'ready',
        kitchen_stage: 'ready',
        items: [
          makeItem({
            kitchen_status: 'ready',
            started_at: '2026-11-18T10:00:00.000000Z',
            ready_at: '2026-11-18T10:20:00.000000Z',
          }),
        ],
      }),
    )
    expect(wrapper.text()).toContain('Prêt au passe à 11:20')
    expect(wrapper.text()).toContain('Servir en salle (Appeler serveur)')
  })

  it('affiche les instructions et les noms des options, jamais de prix', () => {
    const text = mountCard(
      makeOrder({
        items: [
          makeItem({
            special_instructions: 'sans piment',
            options: [{ name: 'Pimenté', price_delta: 500, source_type: 'menu_option' }],
          }),
        ],
      }),
    ).text()
    expect(text).toContain('sans piment')
    expect(text).toContain('Pimenté')
    expect(text).not.toContain('500')
  })

  it('émet les événements des boutons', async () => {
    const pending = makeOrder()
    const startCard = mountCard(pending)
    await startCard.find('.koc-btn').trigger('click')
    expect(startCard.emitted('start')[0][0]).toEqual(pending)

    const preparing = makeOrder({
      kitchen_stage: 'preparing',
      items: [makeItem({ kitchen_status: 'cooking' })],
    })
    const readyCard = mountCard(preparing)
    await readyCard.find('.koc-btn').trigger('click')
    expect(readyCard.emitted('ready')[0][0]).toEqual(preparing)
    await readyCard.find('.koc-rupture').trigger('click')
    expect(readyCard.emitted('report-out-of-stock')[0][0]).toEqual(preparing.items[0])

    const done = makeOrder({
      status: 'ready',
      kitchen_stage: 'ready',
      items: [makeItem({ kitchen_status: 'ready' })],
    })
    const callCard = mountCard(done)
    await callCard.find('.koc-btn').trigger('click')
    expect(callCard.emitted('call-waiter')[0][0]).toEqual(done)
  })

    it('désactive le bouton principal quand busy est vrai', () => {
    const wrapper = mountCard(makeOrder(), { busy: true })
    expect(wrapper.find('.koc-btn').attributes('disabled')).toBeDefined()
  })

  it("affiche l'heure de l'appel quand le serveur a déjà été prévenu", () => {
    const done = makeOrder({
      status: 'ready',
      kitchen_stage: 'ready',
      items: [makeItem({ kitchen_status: 'ready' })],
    })
    const wrapper = mountCard(done, { waiterCalledAt: Date.parse('2026-11-18T10:05:00Z') })
    expect(wrapper.text()).toContain('Serveur prévenu à 11:05')
    expect(wrapper.text()).toContain('Rappeler')
  })
    it('plat indisponible dans le menu : badge, avertissement et lancement désactivé', () => {
    const wrapper = mountCard(
      makeOrder({
        status: 'open',
        items: [
          makeItem({ id: 'a', item_name: 'Beignets de Poisson', menu_out_of_stock: true }),
          makeItem({ id: 'b', item_name: 'Alloco' }),
        ],
      }),
    )

    expect(wrapper.text()).toContain('Indisponible')
    expect(wrapper.text()).toContain('le serveur doit modifier ou annuler la commande')
    expect(wrapper.find('.koc-btn').attributes('disabled')).toBeDefined()
  })

  it("plat indisponible : cliquer sur le bouton de lancement n'émet rien", async () => {
    const wrapper = mountCard(
      makeOrder({ status: 'open', items: [makeItem({ menu_out_of_stock: true })] }),
    )

    await wrapper.find('.koc-btn').trigger('click')

    expect(wrapper.emitted('start')).toBeUndefined()
  })

  it("sans plat indisponible, le lancement reste possible et rien n'est signalé", () => {
    const wrapper = mountCard(makeOrder({ status: 'open' }))

    expect(wrapper.text()).not.toContain('Indisponible')
    expect(wrapper.find('.koc-btn').attributes('disabled')).toBeUndefined()
  })
})

