import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ZReportPanel from '@/components/cash/ZReportPanel.vue'
import { zReportView } from '@/utils/zReport'
import { zReportDrawer, zReportLive } from '@/tests/fixtures/zReport'

const mountPanel = (report = zReportLive, props = {}) =>
  mount(ZReportPanel, { props: { view: zReportView(report), pdfBusy: false, ...props } })

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)

describe('ZReportPanel', () => {
  it('attend le rapport sans rien inventer', () => {
    const wrapper = mountPanel(null)

    expect(wrapper.text()).toContain('Chargement du rapport Z…')
    expect(find(wrapper, 'pdf').attributes('disabled')).toBeDefined()
  })

  it('affiche la séquence, l’identité et les quatre cartes', () => {
    const wrapper = mountPanel()

    expect(find(wrapper, 'badge').text()).toBe('Séquence N° 1 · Z-20261130-0001')
    expect(find(wrapper, 'identity').text()).toBe('Chez Awa · IFU : 0201810034567 · Cotonou')
    expect(find(wrapper, 'card-total').text()).toContain('20 418 F CFA')
    expect(find(wrapper, 'card-ht').text()).toContain('TVA : 2 988 F CFA')
    expect(find(wrapper, 'card-cash').text()).toContain('Aucune session de caisse')
    expect(find(wrapper, 'card-mobile').text()).toContain('20 418 F CFA')
  })

  it('affiche la répartition par canal et l’état du tiroir', () => {
    const wrapper = mountPanel(zReportDrawer)

    expect(find(wrapper, 'channel-moov_money').text()).toContain('1 ticket(s)')
    expect(find(wrapper, 'channel-moov_money').text()).toContain('100%')
    expect(find(wrapper, 'channel-card').exists()).toBe(true)
    expect(find(wrapper, 'drawer-status').text()).toContain('en attente du comptage')
  })

  it('émet l’ouverture de la fenêtre et l’export PDF du jour', async () => {
    const wrapper = mountPanel()

    await find(wrapper, 'open').trigger('click')
    await find(wrapper, 'pdf').trigger('click')

    expect(wrapper.emitted('open')).toHaveLength(1)
    expect(wrapper.emitted('pdf')[0]).toEqual([{ format: 'a4', date: '2026-11-30', code: 'Z-20261130-0001' }])
  })

  it('désactive l’export pendant la génération', () => {
    expect(find(mountPanel(zReportLive, { pdfBusy: true }), 'pdf').attributes('disabled')).toBeDefined()
  })
})
