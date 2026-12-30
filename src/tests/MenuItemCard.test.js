import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MenuItemCard from '@/components/menu/MenuItemCard.vue'

// 23 novembre 2026, 15:00 à Porto-Novo
const NOW = Date.parse('2026-11-23T14:00:00Z')

const makeItem = (extra = {}) => ({
  id: 'p1',
  name: 'Beignets de Poisson',
  description: 'Beignets croustillants de mérou',
  price: 4000,
  image_url: null,
  is_available: true,
  orders_count: 3900,
  out_of_stock_at: null,
  out_of_stock_reason: null,
  out_of_stock_by: null,
  ...extra,
})

const makeOutOfStock = (extra = {}) =>
  makeItem({
    is_available: false,
    out_of_stock_at: '2026-11-23T10:20:00.000000Z',
    out_of_stock_reason: 'Rupture de thon frais au marché ce matin',
    out_of_stock_by: { id: 'u1', name: 'Kouassi Diallo' },
    ...extra,
  })

const mountCard = (item, mode, props = {}) =>
  mount(MenuItemCard, { props: { item, mode, categoryName: 'Entrées', now: NOW, ...props } })

const plain = (text) => text.replace(/[\u00a0\u202f]/g, ' ')
const buttonByText = (wrapper, text) =>
  wrapper.findAll('button').find((button) => button.text().includes(text))
const trashButton = (wrapper) => wrapper.find('button[aria-label="Supprimer"]')
const switchButton = (wrapper) => wrapper.find('button[role="switch"]')

describe('MenuItemCard : contenu commun', () => {
  it('affiche le nom, la description, la catégorie, le prix et le nombre de commandes', () => {
    const text = plain(mountCard(makeItem(), 'view').text())
    expect(text).toContain('Beignets de Poisson')
    expect(text).toContain('Beignets croustillants de mérou')
    expect(text).toContain('Entrées')
    expect(text).toContain('4 000 F CFA')
    expect(text).toContain('3.9k')
        expect(text).not.toContain('commandes')
  })

  it("n'affiche pas de nombre de commandes si le backend n'en renvoie pas", () => {
    const text = mountCard(makeItem({ orders_count: null }), 'view').text()
    expect(text).not.toContain('commandes')
  })

  it("affiche l'image du plat si elle existe, sinon aucune image", () => {
    const withImage = mountCard(
      makeItem({ image_url: 'http://localhost/storage/menu-items/r1/plat.jpg' }),
      'view',
    )
    expect(withImage.find('img').attributes('src')).toBe(
      'http://localhost/storage/menu-items/r1/plat.jpg',
    )
    expect(mountCard(makeItem(), 'view').find('img').exists()).toBe(false)
  })
})

describe('MenuItemCard : gérant et administrateur (manage)', () => {
  it('plat disponible : interrupteur et corbeille, pas de bloc de rupture', () => {
    const wrapper = mountCard(makeItem(), 'manage')
    const text = wrapper.text()
    expect(text).toContain('Disponible')
    expect(text).not.toContain('Disponible en salle')
    expect(text).not.toContain('Rupture déclarée')
    expect(switchButton(wrapper).attributes('aria-checked')).toBe('true')
    expect(trashButton(wrapper).exists()).toBe(true)
  })

  it("l'interrupteur d'un plat disponible demande de signaler une rupture", async () => {
    const item = makeItem()
    const wrapper = mountCard(item, 'manage')
    await switchButton(wrapper).trigger('click')
    expect(wrapper.emitted('report-out-of-stock')).toEqual([[item]])
    expect(wrapper.emitted('restock')).toBeUndefined()
  })

  it("plat en rupture : auteur, date, motif et bouton de remise en vente", async () => {
    const item = makeOutOfStock()
    const wrapper = mountCard(item, 'manage')
    const text = wrapper.text()
    expect(text).toContain('Épuisé')
    expect(text).toContain('Rupture déclarée')
    expect(text).toContain("Aujourd'hui à 11:20")
    expect(text).toContain('Kouassi Diallo')
    expect(text).toContain('Rupture de thon frais au marché ce matin')
    expect(switchButton(wrapper).attributes('aria-checked')).toBe('false')
    expect(trashButton(wrapper).exists()).toBe(false)

    await buttonByText(wrapper, 'Réapprovisionner & Remettre disponible').trigger('click')
    expect(wrapper.emitted('restock')).toEqual([[item]])
  })

  it("l'interrupteur d'un plat en rupture le remet en vente", async () => {
    const item = makeOutOfStock()
    const wrapper = mountCard(item, 'manage')
    await switchButton(wrapper).trigger('click')
    expect(wrapper.emitted('restock')).toEqual([[item]])
    expect(wrapper.emitted('report-out-of-stock')).toBeUndefined()
  })

  it('la corbeille demande la suppression', async () => {
    const item = makeItem()
    const wrapper = mountCard(item, 'manage')
    await trashButton(wrapper).trigger('click')
    expect(wrapper.emitted('delete')).toEqual([[item]])
  })
})

describe('MenuItemCard : cuisinier (report)', () => {
  it('peut signaler une rupture, sans interrupteur ni corbeille', async () => {
    const item = makeItem()
    const wrapper = mountCard(item, 'report')
    expect(wrapper.findAll('button')).toHaveLength(1)
    expect(switchButton(wrapper).exists()).toBe(false)
    expect(trashButton(wrapper).exists()).toBe(false)

    await buttonByText(wrapper, 'Signaler une rupture').trigger('click')
    expect(wrapper.emitted('report-out-of-stock')).toEqual([[item]])
  })

  it("plat en rupture : consultation seule, avec qui l'a déclarée", () => {
    const wrapper = mountCard(makeOutOfStock(), 'report')
    const text = wrapper.text()
    expect(text).toContain('Rupture en cours')
    expect(text).toContain('Rupture déclarée')
    expect(text).toContain('Kouassi Diallo')
    expect(wrapper.findAll('button')).toHaveLength(0)
  })
})

describe('MenuItemCard : serveur et caissier (view)', () => {
  it('consultation seule, sans aucun bouton', () => {
    const available = mountCard(makeItem(), 'view')
    expect(available.text()).toContain('Disponible en salle')
    expect(available.findAll('button')).toHaveLength(0)

    const out = mountCard(makeOutOfStock(), 'view')
    expect(out.text()).toContain('Épuisé / Non disponible')
    expect(out.text()).toContain('Rupture déclarée')
    expect(out.text()).toContain('Kouassi Diallo')
    expect(out.findAll('button')).toHaveLength(0)
  })
})

describe('MenuItemCard : plat masqué et envoi en cours', () => {
  it('un plat masqué est indiqué comme tel, sans bloc de rupture', () => {
    const item = makeItem({ is_available: false })

    const manage = mountCard(item, 'manage')
    expect(manage.text()).toContain('Masqué')
    expect(manage.text()).not.toContain('Rupture déclarée')
    expect(switchButton(manage).element.disabled).toBe(true)

    const report = mountCard(item, 'report')
    expect(report.text()).toContain('Masqué')
    expect(buttonByText(report, 'Signaler une rupture')).toBeUndefined()

    expect(mountCard(item, 'view').text()).toContain('Masqué')
  })

  it('pendant un envoi, les actions sont désactivées', () => {
    const manage = mountCard(makeItem(), 'manage', { busy: true })
    expect(switchButton(manage).element.disabled).toBe(true)

    const restock = mountCard(makeOutOfStock(), 'manage', { busy: true })
    expect(
      buttonByText(restock, 'Réapprovisionner & Remettre disponible').element.disabled,
    ).toBe(true)

    const report = mountCard(makeItem(), 'report', { busy: true })
    expect(buttonByText(report, 'Signaler une rupture').element.disabled).toBe(true)
  })
})
