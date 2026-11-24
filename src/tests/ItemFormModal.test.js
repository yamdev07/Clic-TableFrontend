import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ItemFormModal from '@/components/menu/ItemFormModal.vue'

const categories = [
  { id: 'c1', name: 'Entrées' },
  { id: 'c2', name: 'Desserts' },
]

const mountForm = (props = {}) => mount(ItemFormModal, { props: { categories, ...props } })

const buttonByText = (wrapper, text) =>
  wrapper.findAll('button').find((button) => button.text().includes(text))
const saveButton = (wrapper) => buttonByText(wrapper, 'Enregistrer')

async function fillRequired(wrapper) {
  await wrapper.find('input[name="name"]').setValue('Poisson braisé')
  await wrapper.find('input[name="price"]').setValue('4500')
  await wrapper.find('select[name="category"]').setValue('c1')
}

async function chooseFile(wrapper, file) {
  const input = wrapper.find('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
}

const png = () => new File(['x'], 'plat.png', { type: 'image/png' })

describe('ItemFormModal', () => {
  it('affiche le titre, les champs et les catégories proposées', () => {
    const wrapper = mountForm()
    expect(wrapper.text()).toContain('Nouveau plat')
    expect(wrapper.find('input[name="name"]').exists()).toBe(true)
    expect(wrapper.find('textarea[name="description"]').exists()).toBe(true)
    expect(wrapper.find('input[name="price"]').exists()).toBe(true)
    expect(wrapper.find('input[type="file"]').exists()).toBe(true)
    expect(wrapper.find('input[name="preparation_time"]').element.value).toBe('15')
    expect(wrapper.findAll('select[name="category"] option').map((o) => o.text())).toEqual([
      'Sélectionner une catégorie',
      'Entrées',
      'Desserts',
    ])
  })

  it('Enregistrer reste désactivé tant que le nom, le prix et la catégorie manquent', async () => {
    const wrapper = mountForm()
    expect(saveButton(wrapper).element.disabled).toBe(true)

    await wrapper.find('input[name="name"]').setValue('   ')
    await wrapper.find('input[name="price"]').setValue('4500')
    await wrapper.find('select[name="category"]').setValue('c1')
    expect(saveButton(wrapper).element.disabled).toBe(true)

    await wrapper.find('input[name="name"]').setValue('Poisson braisé')
    expect(saveButton(wrapper).element.disabled).toBe(false)

    await wrapper.find('select[name="category"]').setValue('')
    expect(saveButton(wrapper).element.disabled).toBe(true)
  })

  it('refuse un prix négatif ou à virgule, accepte 0', async () => {
    const wrapper = mountForm()
    await fillRequired(wrapper)
    const price = wrapper.find('input[name="price"]')

    await price.setValue('-5')
    expect(saveButton(wrapper).element.disabled).toBe(true)
    await price.setValue('12.5')
    expect(saveButton(wrapper).element.disabled).toBe(true)
    await price.setValue('0')
    expect(saveButton(wrapper).element.disabled).toBe(false)
  })

  it('refuse un temps de préparation hors de 1 à 240 minutes, accepte un champ vide', async () => {
    const wrapper = mountForm()
    await fillRequired(wrapper)
    const prep = wrapper.find('input[name="preparation_time"]')

    await prep.setValue('0')
    expect(saveButton(wrapper).element.disabled).toBe(true)
    await prep.setValue('241')
    expect(saveButton(wrapper).element.disabled).toBe(true)
    await prep.setValue('240')
    expect(saveButton(wrapper).element.disabled).toBe(false)
    await prep.setValue('')
    expect(saveButton(wrapper).element.disabled).toBe(false)
  })

  it('confirme avec les valeurs saisies, nettoyées et converties', async () => {
    const wrapper = mountForm()
    await wrapper.find('input[name="name"]').setValue('  Poisson braisé  ')
    await wrapper.find('textarea[name="description"]').setValue('  Sauce tomate  ')
    await wrapper.find('input[name="price"]').setValue('4500')
    await wrapper.find('select[name="category"]').setValue('c2')
    await wrapper.find('input[name="preparation_time"]').setValue('20')

    await saveButton(wrapper).trigger('click')

    expect(wrapper.emitted('confirm')).toEqual([
      [
        {
          name: 'Poisson braisé',
          description: 'Sauce tomate',
          price: 4500,
          category_id: 'c2',
          preparation_time: 20,
          image: null,
        },
      ],
    ])
  })

  it("envoie null comme temps de préparation s'il est laissé vide", async () => {
    const wrapper = mountForm()
    await fillRequired(wrapper)
    await wrapper.find('input[name="preparation_time"]').setValue('')

    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('confirm')[0][0].preparation_time).toBeNull()
  })

  it("joint l'image choisie et affiche son nom", async () => {
    const wrapper = mountForm()
    await fillRequired(wrapper)
    const file = png()
    await chooseFile(wrapper, file)

    expect(wrapper.text()).toContain('plat.png')
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('confirm')[0][0].image).toBe(file)
  })

  it("refuse un fichier qui n'est pas jpg, png ou webp", async () => {
    const wrapper = mountForm()
    await fillRequired(wrapper)
    await chooseFile(wrapper, new File(['x'], 'doc.pdf', { type: 'application/pdf' }))

    expect(wrapper.text()).toContain("Format d'image non accepté")
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('confirm')[0][0].image).toBeNull()
  })

  it('refuse une image de plus de 2 Mo', async () => {
    const wrapper = mountForm()
    await fillRequired(wrapper)
    const heavy = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'gros.png', { type: 'image/png' })
    await chooseFile(wrapper, heavy)

    expect(wrapper.text()).toContain('Image trop lourde')
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('confirm')[0][0].image).toBeNull()
  })

  it("une image valide efface le message d'une image refusée", async () => {
    const wrapper = mountForm()
    await chooseFile(wrapper, new File(['x'], 'doc.pdf', { type: 'application/pdf' }))
    expect(wrapper.text()).toContain("Format d'image non accepté")

    await chooseFile(wrapper, png())
    expect(wrapper.text()).not.toContain("Format d'image non accepté")
  })

  it('désactive Enregistrer pendant un envoi', async () => {
    const wrapper = mountForm({ busy: true })
    await fillRequired(wrapper)
    expect(saveButton(wrapper).element.disabled).toBe(true)
  })

  it('annule avec le bouton Annuler ou la croix', async () => {
    const wrapper = mountForm()
    await buttonByText(wrapper, 'Annuler').trigger('click')
    await wrapper.find('button[aria-label="Fermer"]').trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(2)
    expect(wrapper.emitted('confirm')).toBeUndefined()
  })
})
