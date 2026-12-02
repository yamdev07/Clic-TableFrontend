import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import DirectPaymentModal from '@/components/cash/DirectPaymentModal.vue'

const card = { orderId: 'o1', orderNumber: '#ORD-1', tableLabel: 'Table 1', amount: 4920, dueAmount: 4920 }
const okSession = { state: 'ok', label: 'Caisse Principale · SC-1', blocked: false, message: '' }

const mountModal = (props = {}) =>
  mount(DirectPaymentModal, { props: { card, cashierName: 'Marie', sessionTarget: okSession, submitting: false, ...props } })

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)

describe('DirectPaymentModal', () => {
  it('n’affiche rien sans commande', () => {
    expect(mountModal({ card: null }).find('[data-test="due"]').exists()).toBe(false)
  })

  it('résume la commande et le reste à payer', () => {
    const wrapper = mountModal()

    expect(wrapper.text()).toContain('#ORD-1')
    expect(wrapper.text()).toContain('Table 1')
    expect(find(wrapper, 'due').text()).toBe('4 920 F CFA')
  })

  it('espèces : confirmable par défaut, avec la caisse créditée', async () => {
    const wrapper = mountModal()

    expect(find(wrapper, 'session-label').text()).toContain('Caisse Principale · SC-1')
    expect(find(wrapper, 'confirm').attributes('disabled')).toBeUndefined()

    await find(wrapper, 'confirm').trigger('click')
    expect(wrapper.emitted('confirm')[0]).toEqual([
      { amount: 4920, method: 'cash', receipt_confirmed: true, cash_given: 4920 },
    ])
  })

  it('espèces : calcule la monnaie et refuse un montant insuffisant', async () => {
    const wrapper = mountModal()

    await find(wrapper, 'cash-given').setValue('10000')
    expect(find(wrapper, 'change').text()).toContain('5 080 F CFA')

    await find(wrapper, 'cash-given').setValue('4000')
    expect(find(wrapper, 'confirm').attributes('disabled')).toBeDefined()
    expect(find(wrapper, 'hint').text()).toContain('doit couvrir')
  })

  it('espèces : une session obligatoire manquante bloque le bouton', () => {
    const blocked = { state: 'none', label: '', blocked: true, message: 'Aucune session de caisse ouverte' }
    const wrapper = mountModal({ sessionTarget: blocked })

    expect(find(wrapper, 'session-blocked').text()).toContain('Aucune session de caisse ouverte')
    expect(find(wrapper, 'confirm').attributes('disabled')).toBeDefined()
  })

  it('carte : confirmation obligatoire, référence TPE facultative', async () => {
    const wrapper = mountModal()

    await find(wrapper, 'method-card').trigger('click')
    expect(find(wrapper, 'confirm').attributes('disabled')).toBeDefined()

    await find(wrapper, 'receipt-check').setValue(true)
    await find(wrapper, 'reference').setValue(' TPE-7 ')
    await find(wrapper, 'confirm').trigger('click')

    expect(wrapper.emitted('confirm')[0]).toEqual([
      { amount: 4920, method: 'card', receipt_confirmed: true, reference: 'TPE-7' },
    ])
  })

  it('la carte n’est pas bloquée par la session de caisse', async () => {
    const blocked = { state: 'ambiguous', label: '', blocked: true, message: 'Plusieurs sessions' }
    const wrapper = mountModal({ sessionTarget: blocked })

    await find(wrapper, 'method-card').trigger('click')
    await find(wrapper, 'receipt-check').setValue(true)

    expect(find(wrapper, 'session-blocked').exists()).toBe(false)
    expect(find(wrapper, 'confirm').attributes('disabled')).toBeUndefined()
  })

  it('mobile money : opérateur, confirmation et référence', async () => {
    const wrapper = mountModal()

    await find(wrapper, 'method-mobile_money').trigger('click')
    expect(find(wrapper, 'hint').text()).toContain('opérateur')

    await find(wrapper, 'operator-moov_money').trigger('click')
    await find(wrapper, 'receipt-check').setValue(true)
    await find(wrapper, 'reference').setValue('TX-1')
    await find(wrapper, 'confirm').trigger('click')

    expect(wrapper.emitted('confirm')[0]).toEqual([
      { amount: 4920, method: 'mobile_money', receipt_confirmed: true, operator: 'moov_money', reference: 'TX-1' },
    ])
  })

  it('désactive la confirmation pendant l’envoi et se ferme avec Annuler', async () => {
    expect(find(mountModal({ submitting: true }), 'confirm').attributes('disabled')).toBeDefined()

    const wrapper = mountModal()
    await find(wrapper, 'cancel').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
