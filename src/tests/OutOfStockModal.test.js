import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import OutOfStockModal from '@/components/menu/OutOfStockModal.vue'
import { OTHER_REASON, REASON_PRESETS } from '@/utils/menuDisplay'

const makeItem = (extra = {}) => ({
  id: 'p1',
  name: 'Beignets de Poisson',
  image_url: null,
  ...extra,
})

const mountModal = (props = {}) =>
  mount(OutOfStockModal, {
    props: {
      item: makeItem(),
      categoryName: 'Entrées',
      authorName: 'Awa Koffi',
      authorRole: 'Cuisinier',
      ...props,
    },
  })

const buttonByText = (wrapper, text) =>
  wrapper.findAll('button').find((button) => button.text().includes(text))

describe('OutOfStockModal', () => {
  it('affiche le titre, le plat, sa catégorie et son auteur', () => {
    const text = mountModal().text()
    expect(text).toContain('Signaler une rupture de stock')
    expect(text).toContain('Beignets de Poisson')
    expect(text).toContain('Entrées')
    expect(text).toContain('Awa Koffi (Cuisinier)')
  })

  it("affiche l'image du plat si elle existe, sinon aucune image", () => {
    const withImage = mountModal({
      item: makeItem({ image_url: 'http://localhost/storage/menu-items/r1/plat.jpg' }),
    })
    expect(withImage.find('img').attributes('src')).toBe(
      'http://localhost/storage/menu-items/r1/plat.jpg',
    )
    expect(mountModal().find('img').exists()).toBe(false)
  })

  it('propose les six motifs, le premier étant choisi au départ', () => {
    const wrapper = mountModal()
    for (const preset of REASON_PRESETS) {
      expect(buttonByText(wrapper, preset), preset).toBeTruthy()
    }
    expect(buttonByText(wrapper, REASON_PRESETS[0]).attributes('aria-pressed')).toBe('true')
    expect(buttonByText(wrapper, REASON_PRESETS[2]).attributes('aria-pressed')).toBe('false')
  })

  it('confirme avec le motif par défaut', async () => {
    const wrapper = mountModal()
    await buttonByText(wrapper, 'Confirmer la rupture').trigger('click')
    expect(wrapper.emitted('confirm')).toEqual([['Ingrédient principal épuisé']])
  })

  it('confirme avec le motif choisi', async () => {
    const wrapper = mountModal()
    await buttonByText(wrapper, 'Stock journalier terminé').trigger('click')
    expect(buttonByText(wrapper, 'Stock journalier terminé').attributes('aria-pressed')).toBe('true')
    expect(buttonByText(wrapper, REASON_PRESETS[0]).attributes('aria-pressed')).toBe('false')

    await buttonByText(wrapper, 'Confirmer la rupture').trigger('click')
    expect(wrapper.emitted('confirm')).toEqual([['Stock journalier terminé']])
  })

  it('« Autre motif » exige un texte avant de pouvoir confirmer', async () => {
    const wrapper = mountModal()
    expect(wrapper.find('input[type="text"]').exists()).toBe(false)

    await buttonByText(wrapper, OTHER_REASON).trigger('click')
    const input = wrapper.find('input[type="text"]')
    expect(input.exists()).toBe(true)

    const confirm = buttonByText(wrapper, 'Confirmer la rupture')
    expect(confirm.element.disabled).toBe(true)
    await confirm.trigger('click')
    expect(wrapper.emitted('confirm')).toBeUndefined()

    await input.setValue('   ')
    expect(confirm.element.disabled).toBe(true)

    await input.setValue('  Livraison retardée  ')
    expect(confirm.element.disabled).toBe(false)
    await confirm.trigger('click')
    expect(wrapper.emitted('confirm')).toEqual([['Livraison retardée']])
  })

  it('désactive la confirmation pendant un envoi', () => {
    const wrapper = mountModal({ busy: true })
    expect(buttonByText(wrapper, 'Confirmer la rupture').element.disabled).toBe(true)
  })

  it('annule avec le bouton Annuler ou la croix', async () => {
    const wrapper = mountModal()
    await buttonByText(wrapper, 'Annuler').trigger('click')
    await wrapper.find('button[aria-label="Fermer"]').trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(2)
    expect(wrapper.emitted('confirm')).toBeUndefined()
  })
})
