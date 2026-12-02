import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import MobileMoneyModal from '@/components/cash/MobileMoneyModal.vue'

const numbers = [
  { id: 'n1', operator: 'mtn_momo', phone_number: '+22997001122', beneficiary_name: 'Chez Awa - Caisse Principale', is_active: true },
  { id: 'n2', operator: 'moov_money', phone_number: '+22996001122', beneficiary_name: 'Chez Awa - Caisse Bar', is_active: false },
]

const makeHandlers = () => ({
  create: vi.fn().mockResolvedValue(true),
  toggle: vi.fn().mockResolvedValue(true),
  remove: vi.fn().mockResolvedValue(true),
})

const mountModal = (props = {}, handlers = makeHandlers()) =>
  mount(MobileMoneyModal, { props: { open: true, numbers, submitting: false, handlers, ...props } })

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)

const fillForm = async (wrapper, { operator = 'moov_money', phone, beneficiary }) => {
  await find(wrapper, 'add').trigger('click')
  await find(wrapper, `operator-${operator}`).trigger('click')
  await find(wrapper, 'phone').setValue(phone)
  await find(wrapper, 'beneficiary').setValue(beneficiary)
}

describe('MobileMoneyModal', () => {
  it('n’affiche rien fermée', () => {
    expect(mountModal({ open: false }).find('[data-test="close"]').exists()).toBe(false)
  })

  it('liste les numéros avec leur état', () => {
    const wrapper = mountModal()
    const cards = wrapper.findAll('[data-test="number-card"]')

    expect(find(wrapper, 'count').text()).toBe('NUMÉROS CONFIGURÉS (2)')
    expect(cards).toHaveLength(2)
    expect(cards[0].text()).toContain('MTN MoMo')
    expect(cards[0].text()).toContain('+229 97 00 11 22')
    expect(cards[0].text()).toContain('Bénéficiaire : Chez Awa - Caisse Principale')
    expect(cards[1].text()).toContain('Inactif')
  })

  it('le dit quand aucun numéro n’est configuré', () => {
    expect(mountModal({ numbers: [] }).text()).toContain('Aucun numéro Mobile Money configuré pour le moment.')
  })

  it('le formulaire n’invente aucun bénéficiaire et explique pourquoi il est bloqué', async () => {
    const wrapper = mountModal()
    await find(wrapper, 'add').trigger('click')

    expect(find(wrapper, 'beneficiary').element.value).toBe('')
    expect(find(wrapper, 'submit').attributes('disabled')).toBeDefined()
    expect(find(wrapper, 'hint').text()).toBe('Saisissez le numéro de téléphone (+229…).')

    await find(wrapper, 'phone').setValue('+22597001122')
    expect(find(wrapper, 'hint').text()).toBe('Le numéro doit commencer par +229 (Bénin).')

    await find(wrapper, 'phone').setValue('+229 96 00 11 22')
    expect(find(wrapper, 'hint').text()).toBe('Indiquez le nom du bénéficiaire.')
    expect(find(wrapper, 'submit').attributes('disabled')).toBeDefined()
  })

  it('enregistre un numéro valide puis ferme le formulaire', async () => {
    const handlers = makeHandlers()
    const wrapper = mountModal({}, handlers)

    await fillForm(wrapper, { phone: '+229 96 00 11 22', beneficiary: ' Caisse VIP ' })
    expect(find(wrapper, 'hint').exists()).toBe(false)
    await find(wrapper, 'form').trigger('submit')
    await flushPromises()

    expect(handlers.create).toHaveBeenCalledWith({
      operator: 'moov_money',
      phone_number: '+22996001122',
      beneficiary_name: 'Caisse VIP',
      is_active: true,
    })
    expect(find(wrapper, 'form').exists()).toBe(false)
  })

  it('garde le formulaire ouvert si l’enregistrement échoue', async () => {
    const handlers = makeHandlers()
    handlers.create.mockResolvedValueOnce(false)
    const wrapper = mountModal({}, handlers)

    await fillForm(wrapper, { phone: '+22996001122', beneficiary: 'Caisse VIP' })
    await find(wrapper, 'form').trigger('submit')
    await flushPromises()

    expect(find(wrapper, 'form').exists()).toBe(true)
  })

  it('active ou désactive un numéro', async () => {
    const handlers = makeHandlers()
    const wrapper = mountModal({}, handlers)

    await wrapper.findAll('[data-test="toggle"]')[1].trigger('click')

    expect(handlers.toggle).toHaveBeenCalledWith(numbers[1])
  })

  it('demande une confirmation avant de supprimer', async () => {
    const handlers = makeHandlers()
    const wrapper = mountModal({}, handlers)

    await wrapper.findAll('[data-test="delete"]')[0].trigger('click')
    expect(find(wrapper, 'confirm-delete').text()).toContain('Supprimer le numéro MTN MoMo +229 97 00 11 22 ?')
    expect(handlers.remove).not.toHaveBeenCalled()

    await find(wrapper, 'confirm-no').trigger('click')
    expect(find(wrapper, 'confirm-delete').exists()).toBe(false)

    await wrapper.findAll('[data-test="delete"]')[0].trigger('click')
    await find(wrapper, 'confirm-yes').trigger('click')
    await flushPromises()

    expect(handlers.remove).toHaveBeenCalledWith('n1')
    expect(find(wrapper, 'confirm-delete').exists()).toBe(false)
  })

  it('se ferme avec la croix et le bouton Fermer', async () => {
    const wrapper = mountModal()

    await find(wrapper, 'close').trigger('click')
    await find(wrapper, 'footer-close').trigger('click')

    expect(wrapper.emitted('close')).toHaveLength(2)
  })
})
