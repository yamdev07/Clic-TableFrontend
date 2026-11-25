import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import SupplementsModal from '@/components/menu/SupplementsModal.vue'

const makeSupplements = () => [
  { id: 's1', name: 'Portion Alloco croustillant', price_delta: 1000, is_available: true },
  { id: 's2', name: 'Sauce verte pimentée', price_delta: 500, is_available: true },
]

const mountModal = (props = {}) =>
  mount(SupplementsModal, { props: { supplements: makeSupplements(), ...props } })

const plain = (text) => text.replace(/[\u00a0\u202f]/g, ' ')
const buttonByText = (wrapper, text) =>
  wrapper.findAll('button').find((button) => button.text().includes(text))
const addButton = (wrapper) => buttonByText(wrapper, 'Ajouter')

describe('SupplementsModal', () => {
  it('affiche le titre, le compteur et les suppléments avec leur prix', () => {
    const wrapper = mountModal()
    const text = plain(wrapper.text())
    expect(text).toContain('Gestion des Suppléments & Extras')
    expect(text).toContain('Suppléments configurés')
    expect(wrapper.find('.sm-count').text()).toBe('2')
    expect(text).toContain('Portion Alloco croustillant')
    expect(text).toContain('+1 000 F CFA')
    expect(text).toContain('+500 F CFA')
    expect(text).toContain('Disponible pour les commandes')
  })

  it('indique un supplément indisponible', () => {
    const wrapper = mountModal({
      supplements: [{ ...makeSupplements()[0], is_available: false }],
    })
    expect(wrapper.text()).toContain('Indisponible')
    expect(wrapper.text()).not.toContain('Disponible pour les commandes')
  })

  it("affiche un message quand aucun supplément n'est configuré", () => {
    const wrapper = mountModal({ supplements: [] })
    expect(wrapper.text()).toContain('Aucun supplément configuré')
    expect(wrapper.find('.sm-count').text()).toBe('0')
  })

  it('affiche un état de chargement', () => {
    const wrapper = mountModal({ supplements: [], loading: true })
    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true)
  })

  it('recherche sans tenir compte des majuscules ni des accents', async () => {
    const wrapper = mountModal()
    const search = wrapper.find('input[type="search"]')

    await search.setValue('SAUCE')
    expect(wrapper.text()).toContain('Sauce verte pimentée')
    expect(wrapper.text()).not.toContain('Portion Alloco croustillant')

    await search.setValue('pimentee')
    expect(wrapper.text()).toContain('Sauce verte pimentée')

    await search.setValue('zzz')
    expect(wrapper.text()).toContain('Aucun supplément trouvé')
    expect(wrapper.find('.sm-count').text()).toBe('2')
  })

  it('Ajouter reste désactivé tant que le nom ou le prix est invalide', async () => {
    const wrapper = mountModal()
    const name = wrapper.find('input[name="name"]')
    const price = wrapper.find('input[name="price"]')
    expect(addButton(wrapper).element.disabled).toBe(true)

    await name.setValue('Œuf au plat')
    expect(addButton(wrapper).element.disabled).toBe(true)

    await price.setValue('-5')
    expect(addButton(wrapper).element.disabled).toBe(true)
    await price.setValue('12.5')
    expect(addButton(wrapper).element.disabled).toBe(true)
    await price.setValue('0')
    expect(addButton(wrapper).element.disabled).toBe(false)

    await name.setValue('   ')
    expect(addButton(wrapper).element.disabled).toBe(true)
  })

  it('ajoute avec le nom nettoyé et le prix converti, puis vide les champs', async () => {
    const wrapper = mountModal()
    const name = wrapper.find('input[name="name"]')
    const price = wrapper.find('input[name="price"]')
    await name.setValue('  Œuf au plat  ')
    await price.setValue('500')

    await addButton(wrapper).trigger('click')

    expect(wrapper.emitted('add')).toEqual([[{ name: 'Œuf au plat', price_delta: 500 }]])
    expect(name.element.value).toBe('')
    expect(price.element.value).toBe('')
  })

  it('désactive Ajouter pendant un envoi', async () => {
    const wrapper = mountModal({ saving: true })
    await wrapper.find('input[name="name"]').setValue('Œuf au plat')
    await wrapper.find('input[name="price"]').setValue('500')
    expect(addButton(wrapper).element.disabled).toBe(true)
  })

  it('la corbeille demande la suppression du supplément choisi', async () => {
    const wrapper = mountModal()
    const trashes = wrapper.findAll('button[aria-label="Supprimer"]')
    expect(trashes).toHaveLength(2)

    await trashes[1].trigger('click')
    expect(wrapper.emitted('delete')).toEqual([[makeSupplements()[1]]])
  })

  it('la corbeille est désactivée pendant la suppression de ce supplément', () => {
    const wrapper = mountModal({ busyIds: ['s1'] })
    const trashes = wrapper.findAll('button[aria-label="Supprimer"]')
    expect(trashes[0].element.disabled).toBe(true)
    expect(trashes[1].element.disabled).toBe(false)
  })

  it('ferme avec le bouton Fermer ou la croix', async () => {
    const wrapper = mountModal()
    await buttonByText(wrapper, 'Fermer').trigger('click')
    await wrapper.find('button[aria-label="Fermer"]').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(2)
  })
})
