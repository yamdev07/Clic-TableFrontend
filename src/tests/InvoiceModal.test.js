import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import InvoiceModal from '@/components/cash/InvoiceModal.vue'

const receipt = {
  receipt_number: 'FA-20261202-0001',
  issued_at: '2026-12-02T10:30:00+01:00',
  preview: false,
  restaurant: { name: 'Chez Awa', ifu: '123', rccm: 'RB/1', phone: '+22997001122', address: 'Cotonou' },
  order: { order_number: 'ORD-1', type: 'dine_in', table: { number: '3' }, guest_count: 2, waiter: { name: 'Jean Serveur' } },
  items: [{ name: 'Yassa', quantity: 2, unit_price: 5500, options: [], line_total: 11000 }],
  totals: { subtotal: 11000, tax: 1980, service_charge: 550, total: 13530, paid_amount: 13530 },
  payments: [{ method: 'cash', operator: null, reference: null, amount: 13530, paid_at: '2026-12-02T10:31:00+01:00', cashier: { name: 'Marie' } }],
}

const mountModal = (props = {}) =>
  mount(InvoiceModal, { props: { open: true, loading: false, error: false, receipt, pdfBusy: false, ...props } })

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)

describe('InvoiceModal', () => {
  it('n’affiche rien tant qu’elle est fermée', () => {
    expect(mountModal({ open: false }).find('[data-test="close"]').exists()).toBe(false)
  })

  it('affiche la facture du backend : numéro, identité fiscale, totaux, règlement', () => {
    const wrapper = mountModal()

    expect(wrapper.text()).toContain('Facture Définitive Client')
    expect(find(wrapper, 'invoice-number').text()).toBe('FA-20261202-0001')
    expect(find(wrapper, 'restaurant-name').text()).toBe('Chez Awa')
    expect(wrapper.text()).toContain('IFU : 123')
    expect(wrapper.text()).toContain('RCCM : RB/1')
    expect(wrapper.text()).toContain('2x Yassa')
    expect(find(wrapper, 'total').text()).toBe('13 530 F CFA')
    expect(wrapper.text()).toContain('Espèces')
    expect(wrapper.text()).toContain('Marie')
    expect(wrapper.text()).toContain('PAYÉ INTÉGRALEMENT')
  })

  it('l’aperçu provisoire ne montre pas de numéro de facture', () => {
    const wrapper = mountModal({ receipt: { ...receipt, preview: true, receipt_number: null, payments: [] } })

    expect(wrapper.text()).toContain('Aperçu Facture Provisoire')
    expect(find(wrapper, 'invoice-number').exists()).toBe(false)
    expect(wrapper.text()).toContain('EN ATTENTE DU RÈGLEMENT EN CAISSE')
  })

  it('affiche le chargement, puis l’erreur avec « Réessayer »', async () => {
    expect(find(mountModal({ loading: true, receipt: null }), 'loading').exists()).toBe(true)

    const wrapper = mountModal({ error: true, receipt: null })
    expect(find(wrapper, 'error').exists()).toBe(true)
    expect(find(wrapper, 'pdf-a4').exists()).toBe(false)

    await find(wrapper, 'retry').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })

  it('émet l’export PDF dans les deux formats', async () => {
    const wrapper = mountModal()

    await find(wrapper, 'pdf-a4').trigger('click')
    await find(wrapper, 'pdf-ticket').trigger('click')

    expect(wrapper.emitted('pdf')).toEqual([['a4'], ['ticket']])
  })

  it('désactive les exports pendant la génération et se ferme', async () => {
    const busy = mountModal({ pdfBusy: true })
    expect(find(busy, 'pdf-a4').attributes('disabled')).toBeDefined()

    const wrapper = mountModal()
    await find(wrapper, 'close').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
