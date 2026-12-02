import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ValidateCollectionModal from '@/components/cash/ValidateCollectionModal.vue'

const base = {
  id: 'r1',
  table: { id: 't1', number: '1' },
  requester: { name: 'Jean Serveur' },
  orders: [{ id: 'o1', order_number: 'ORD-1' }],
  total_amount: 4920,
  operator: null,
  phone_number: null,
}
const cashRequest = { ...base, method: 'cash' }
const cardRequest = { ...base, method: 'card' }
const mmRequest = { ...base, method: 'mobile_money', operator: 'moov_money', phone_number: '+22997001122' }

const okSession = { state: 'ok', label: 'Caisse Principale · SC-20261130-001', blocked: false, message: '' }

const mountModal = (requestItem, props = {}) =>
  mount(ValidateCollectionModal, {
    props: { requestItem, cashierName: 'Marie Caissière', sessionTarget: okSession, submitting: false, ...props },
  })

const confirm = (wrapper) => wrapper.find('[data-test="confirm"]')

describe('ValidateCollectionModal', () => {
  it('n’affiche rien sans demande', () => {
    expect(mountModal(null).find('[data-test="amount"]').exists()).toBe(false)
  })

  it('résume la demande', () => {
    const wrapper = mountModal(cashRequest)

    expect(wrapper.find('[data-test="amount"]').text()).toBe('4 920 F CFA')
    expect(wrapper.text()).toContain('Table 1')
    expect(wrapper.text()).toContain('Jean Serveur')
    expect(wrapper.text()).toContain('Marie Caissière')
    expect(wrapper.text()).toContain('#ORD-1')
  })

  it('espèces : confirmable par défaut, avec la caisse créditée', async () => {
    const wrapper = mountModal(cashRequest)

    expect(wrapper.find('[data-test="session-label"]').text()).toContain('Caisse Principale · SC-20261130-001')
    expect(confirm(wrapper).attributes('disabled')).toBeUndefined()

    await confirm(wrapper).trigger('click')
    expect(wrapper.emitted('confirm')[0]).toEqual([{ receipt_confirmed: true }])
  })

  it('espèces : calcule la monnaie et refuse un montant insuffisant', async () => {
    const wrapper = mountModal(cashRequest)
    const input = wrapper.find('[data-test="cash-given"]')

    await input.setValue('10000')
    expect(wrapper.find('[data-test="change"]').text()).toContain('5 080 F CFA')

    await input.setValue('4000')
    expect(confirm(wrapper).attributes('disabled')).toBeDefined()
  })

  it('espèces : une session obligatoire manquante bloque le bouton et le dit', () => {
    const blocked = {
      state: 'none', label: '', blocked: true,
      message: 'Aucune session de caisse ouverte : ouvrez le fond de caisse avant d’encaisser en espèces.',
    }
    const wrapper = mountModal(cashRequest, { sessionTarget: blocked })

    expect(wrapper.find('[data-test="session-blocked"]').text()).toContain('Aucune session de caisse ouverte')
    expect(confirm(wrapper).attributes('disabled')).toBeDefined()
  })

  it('espèces : sans session mais sans exigence, la note est honnête et le bouton actif', () => {
    const none = { state: 'none', label: '', blocked: false, message: '' }
    const wrapper = mountModal(cashRequest, { sessionTarget: none })

    expect(wrapper.find('[data-test="session-none"]').text()).toContain('aucun tiroir')
    expect(confirm(wrapper).attributes('disabled')).toBeUndefined()
  })

  it('mobile money : exige la confirmation et la référence', async () => {
    const wrapper = mountModal(mmRequest)

    expect(wrapper.text()).toContain('Moov Money')
    expect(wrapper.text()).toContain('+22997001122')
    expect(confirm(wrapper).attributes('disabled')).toBeDefined()

    await wrapper.find('[data-test="receipt-check"]').setValue(true)
    expect(confirm(wrapper).attributes('disabled')).toBeDefined()

    await wrapper.find('[data-test="reference"]').setValue('  TX-MOOV-1 ')
    expect(confirm(wrapper).attributes('disabled')).toBeUndefined()

    await confirm(wrapper).trigger('click')
    expect(wrapper.emitted('confirm')[0]).toEqual([{ receipt_confirmed: true, reference: 'TX-MOOV-1' }])
  })

  it('carte : exige la confirmation, la référence du ticket TPE est facultative', async () => {
    const wrapper = mountModal(cardRequest)

    expect(wrapper.text()).toContain('Carte bancaire')
    expect(confirm(wrapper).attributes('disabled')).toBeDefined()

    await wrapper.find('[data-test="receipt-check"]').setValue(true)
    await confirm(wrapper).trigger('click')
    expect(wrapper.emitted('confirm')[0]).toEqual([{ receipt_confirmed: true }])

    await wrapper.find('[data-test="reference"]').setValue('TPE-77')
    await confirm(wrapper).trigger('click')
    expect(wrapper.emitted('confirm')[1]).toEqual([{ receipt_confirmed: true, reference: 'TPE-77' }])
  })

  it('carte : la caisse ne bloque pas, le tiroir n’est pas concerné', () => {
    const blocked = { state: 'ambiguous', label: '', blocked: true, message: 'Plusieurs sessions' }
    const wrapper = mountModal(cardRequest, { sessionTarget: blocked })

    expect(wrapper.find('[data-test="session-blocked"]').exists()).toBe(false)
  })

  it('désactive la confirmation pendant l’envoi', () => {
    expect(confirm(mountModal(cashRequest, { submitting: true })).attributes('disabled')).toBeDefined()
  })

  it('se ferme avec Annuler', async () => {
    const wrapper = mountModal(cashRequest)

    await wrapper.find('[data-test="cancel"]').trigger('click')

    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
  it('affiche pourquoi la confirmation est grisée', async () => {
    const wrapper = mountModal(mmRequest)

    expect(wrapper.find('[data-test="hint"]').text()).toContain('Cochez la vérification')

    await wrapper.find('[data-test="receipt-check"]').setValue(true)
    expect(wrapper.find('[data-test="hint"]').text()).toContain('Saisissez la référence')

    await wrapper.find('[data-test="reference"]').setValue('TX-1')
    expect(wrapper.find('[data-test="hint"]').exists()).toBe(false)
  })
