import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import OrderCard from '@/components/orders/OrderCard.vue'

const STRUCK = '2026-11-25T10:01:00.000000Z'
const NOW = Date.parse('2026-11-25T10:05:00Z')

const item = (id, extra = {}) => ({
  id,
  menu_item_id: `m-${id}`,
  item_name: `Plat ${id}`,
  quantity: 1,
  total_price: 4000,
  kitchen_status: 'pending',
  out_of_stock_at: null,
  ...extra,
})

const order = (status, extra = {}) => ({
  id: 'o1',
  order_number: 'ORD-8H9NQJ',
  status,
  type: 'dine_in',
  table: { number: '11' },
  guest_count: null,
  confirmed_at: '2026-11-25T10:00:00.000000Z',
  created_at: '2026-11-25T09:07:00.000000Z',
  total: 15990,
  pending_collection_request_id: null,
  items: [item('a')],
  ...extra,
})

const mountCard = (o, props = {}) =>
  mount(OrderCard, { props: { order: o, now: NOW, menuOutIds: new Set(), ...props } })

const plain = (text) => text.replace(/[\u00a0\u202f]/g, ' ')
const buttonByText = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text)

describe('OrderCard : contenu', () => {
  it('affiche le numéro, la table, l\'heure du restaurant, les plats et le total du backend', () => {
    const text = plain(mountCard(order('in_progress')).text())
    expect(text).toContain('#ORD-8H9NQJ')
    expect(text).toContain('Table 11')
    expect(text).toContain('10:07') // 09:07 UTC = 10:07 à Porto-Novo
    expect(text).toContain('Plat a')
    expect(text).toContain('4 000 F CFA')
    expect(text).toContain('15 990 F CFA')
  })

  it('n\'invente pas de nombre de personnes', () => {
    expect(mountCard(order('open')).text()).not.toContain('personnes à table')
    expect(mountCard(order('open', { guest_count: 4 })).text()).toContain('4 personnes à table')
  })

  it('affiche la durée estimée seulement si le backend la renvoie', () => {
    expect(mountCard(order('open', { estimated_prep_time: 12 })).text()).toContain('12m')
    expect(mountCard(order('open')).text()).not.toContain('15m')
  })

  it('commande à emporter', () => {
    const card = mountCard(order('open', { type: 'takeaway', table: null }))
    expect(card.text()).toContain('À emporter (Comptoir)')
    expect(card.text()).not.toContain('Table')
  })

  it('anneau : attente, retard ; aucun pour un brouillon', () => {
    expect(mountCard(order('open', { estimated_prep_time: 15 })).find('.oc-ring--waiting').exists()).toBe(true)
    expect(mountCard(order('open', { estimated_prep_time: 3 })).find('.oc-ring--late').exists()).toBe(true)
    expect(mountCard(order('open', { confirmed_at: null })).find('.oc-ring').exists()).toBe(false)
  })
})

describe('OrderCard : actions selon le statut', () => {
  it('en attente : annulation et message d\'attente', async () => {
    const o = order('open')
    const card = mountCard(o)
    expect(card.text()).toContain('En attente que le cuisinier lance la cuisson')

    await buttonByText(card, 'Annuler la commande').trigger('click')
    expect(card.emitted('cancel')).toEqual([[o]])
  })

  it('brouillon : indiqué comme non envoyé, annulation possible', () => {
    const card = mountCard(order('open', { confirmed_at: null }))
    expect(card.text()).toContain('Brouillon')
    expect(card.text()).toContain('Pas encore envoyée en cuisine')
    expect(buttonByText(card, 'Annuler la commande')).toBeTruthy()
  })

  it('lancée : pas d\'annulation tant qu\'un plat est actif, annulation si tout est barré', () => {
    const cooking = mountCard(order('in_progress', { items: [item('a', { kitchen_status: 'cooking' })] }))
    expect(cooking.text()).toContain('En cours de préparation par le cuisinier')
    expect(buttonByText(cooking, 'Annuler la commande')).toBeUndefined()

    const allStruck = mountCard(order('in_progress', { items: [item('a', { out_of_stock_at: STRUCK })] }))
    expect(buttonByText(allStruck, 'Annuler la commande')).toBeTruthy()
  })

  it('prête : confirmer le service', async () => {
    const o = order('ready')
    const card = mountCard(o)
    expect(card.text()).toContain('Commande prête au passe')

    await buttonByText(card, 'Plat prêt : Confirmer le service').trigger('click')
    expect(card.emitted('serve')).toEqual([[o]])
  })

  it('servie : demande d\'encaissement, ou demande déjà transmise', async () => {
    const o = order('served')
    const card = mountCard(o)
    await buttonByText(card, "Demander l'encaissement").trigger('click')
    expect(card.emitted('collect')).toEqual([[o]])

    const pending = mountCard(order('served', { pending_collection_request_id: 'cr1' }))
    expect(pending.text()).toContain("Demande d'encaissement transmise")
    expect(buttonByText(pending, "Demander l'encaissement")).toBeUndefined()
  })

  it('payée et annulée', () => {
    expect(mountCard(order('paid')).text()).toContain('Commande réglée')
    const cancelled = mountCard(order('cancelled'))
    expect(cancelled.text()).toContain('Commande annulée')
    expect(cancelled.findAll('button')).toHaveLength(0)
  })
})

describe('OrderCard : plats indisponibles et envoi en cours', () => {
  it('plat barré, plat en rupture du menu et retrait', async () => {
    const struck = item('a', { out_of_stock_at: STRUCK, kitchen_status: 'served' })
    const menuOut = item('b')
    const o = order('open', { items: [struck, menuOut, item('c')] })
    const card = mountCard(o, { menuOutIds: new Set(['m-b']) })

    expect(card.text()).toContain('Rupture')
    expect(card.text()).toContain('Indisponible')
    const trashes = card.findAll('button[aria-label="Retirer"]')
    expect(trashes).toHaveLength(2) // le plat barré et le plat en rupture du menu, pas le plat disponible

    await trashes[1].trigger('click')
    expect(card.emitted('remove')).toEqual([[o, menuOut]])

    const launched = mountCard(order('in_progress', { items: [struck] }))
    expect(launched.findAll('button[aria-label="Retirer"]')).toHaveLength(0)
  })

  it('pendant une action, les boutons sont désactivés', () => {
    const open = mountCard(order('open'), { busy: true })
    expect(buttonByText(open, 'Annuler la commande').element.disabled).toBe(true)
    const ready = mountCard(order('ready'), { busy: true })
    expect(buttonByText(ready, 'Plat prêt : Confirmer le service').element.disabled).toBe(true)
  })
})
