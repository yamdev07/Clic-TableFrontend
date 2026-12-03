import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ZReportModal from '@/components/cash/ZReportModal.vue'
import { historyRows, zReportView } from '@/utils/zReport'
import { closedList, zReportClosed, zReportDrawer } from '@/tests/fixtures/zReport'

const mountModal = (props = {}) =>
  mount(ZReportModal, {
    props: {
      open: true,
      view: zReportView(zReportDrawer),
      archive: null,
      history: historyRows(closedList),
      cashierName: 'Marie Caissière',
      submitting: false,
      pdfBusy: false,
      ...props,
    },
  })

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)

describe('ZReportModal', () => {
  it('n’affiche rien fermée', () => {
    expect(mountModal({ open: false }).find('[data-test="close"]').exists()).toBe(false)
  })

  it('attend le rapport', () => {
    expect(mountModal({ view: null }).text()).toContain('Chargement du rapport Z…')
  })

  it('vue A4 : identité, totaux, canaux, tiroir et journal des tickets', () => {
    const wrapper = mountModal()

    expect(find(wrapper, 'badge').text()).toBe('Séquence N° 1 · Z-20261130-0001')
    expect(find(wrapper, 'fiscal').text()).toContain('IFU : 0201810034567')
    expect(find(wrapper, 'totals-ttc').text()).toContain('20 418 F CFA')
    expect(find(wrapper, 'totals-ht').text()).toContain('16 600 F CFA')
    expect(find(wrapper, 'totals-tax').text()).toContain('2 988 F CFA')
    expect(find(wrapper, 'totals-service').text()).toContain('830 F CFA')
    expect(find(wrapper, 'channel-moov_money').text()).toContain('1 transaction')
    expect(find(wrapper, 'channel-moov_money').text()).toContain('100.0%')
    expect(find(wrapper, 'drawer-total').text()).toContain('58 840 F CFA')
    expect(find(wrapper, 'open-warning').text()).toContain('1 session(s) de caisse encore ouverte(s)')
    expect(find(wrapper, 'meta-cashier').text()).toContain('Marie Caissière')

    const rows = wrapper.findAll('[data-test="ticket-row"]')
    expect(rows).toHaveLength(1)
    expect(rows[0].text()).toContain('#ORD-9')
    expect(rows[0].text()).toContain('Table 8')
    expect(rows[0].text()).toContain('TX-MOOV-994821')
  })

  it('valide la clôture du jour', async () => {
    const wrapper = mountModal()

    expect(find(wrapper, 'validate').text()).toContain('Valider la Clôture Z N° 1')
    await find(wrapper, 'validate').trigger('click')

    expect(wrapper.emitted('close-z')).toHaveLength(1)
  })

  it('bloque la validation pendant l’envoi', () => {
    expect(find(mountModal({ submitting: true }), 'validate').attributes('disabled')).toBeDefined()
  })

  it('un rapport clôturé n’a plus de bouton de validation et montre qui l’a clôturé', () => {
    const wrapper = mountModal({ view: zReportView(zReportClosed) })

    expect(find(wrapper, 'validate').exists()).toBe(false)
    expect(find(wrapper, 'archived-note').text()).toContain('Rapport Z N° 1 archivé')
    expect(find(wrapper, 'meta-cashier').text()).toContain('Awa Koffi')
    expect(find(wrapper, 'open-warning').exists()).toBe(false)
  })

  it('ticket 80 mm', async () => {
    const wrapper = mountModal()

    await find(wrapper, 'tab-ticket').trigger('click')

    expect(wrapper.text()).toContain('*** RAPPORT FISCAL Z - CLÔTURE DE CAISSE ***')
    expect(wrapper.text()).toContain('SÉQUENCE N° 1')
    expect(wrapper.text()).toContain('TOTAL BRUT TTC ENCAISSÉ')
  })

  it('historique : liste les clôtures et ouvre une archive', async () => {
    const wrapper = mountModal()

    expect(find(wrapper, 'tab-history').text()).toBe('Historique (1)')
    await find(wrapper, 'tab-history').trigger('click')

    const row = find(wrapper, 'history-row')
    expect(row.text()).toContain('Séquence N° 1')
    expect(row.text()).toContain('Z-20261130-0001')
    expect(row.text()).toContain('20 418 F CFA')
    expect(row.text()).toContain('Awa Koffi')

    await row.trigger('click')
    expect(wrapper.emitted('select-archive')[0]).toEqual(['z1'])
  })

  it('une archive affichée se quitte par « Retour au rapport du jour »', async () => {
    const wrapper = mountModal({ archive: zReportView(zReportClosed) })

    expect(find(wrapper, 'archive-banner').text()).toContain('30/11/2026')
    expect(find(wrapper, 'validate').exists()).toBe(false)

    await find(wrapper, 'back-today').trigger('click')
    expect(wrapper.emitted('clear-archive')).toHaveLength(1)
  })

  it('exporte le rapport affiché en PDF, dans le format de l’onglet', async () => {
    const wrapper = mountModal()

    await find(wrapper, 'pdf').trigger('click')
    await find(wrapper, 'tab-ticket').trigger('click')
    await find(wrapper, 'pdf').trigger('click')

    expect(wrapper.emitted('pdf')).toEqual([
      [{ format: 'a4', date: '2026-11-30', code: 'Z-20261130-0001' }],
      [{ format: 'ticket', date: '2026-11-30', code: 'Z-20261130-0001' }],
    ])
  })
})
