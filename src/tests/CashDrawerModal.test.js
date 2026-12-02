import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import CashDrawerModal from '@/components/cash/CashDrawerModal.vue'

const closedReport = {
  session_id: 's1',
  code: 'SC-20261130-001',
  status: 'closed',
  cash_register: { id: 'c1', name: 'Caisse Principale', code: 'CAISSE-01', location: 'Accueil' },
  opened_at: '2026-11-30T11:11:00Z',
  closed_at: '2026-11-30T11:40:00Z',
  opened_by: { id: 'u1', name: 'Awa Koffi' },
  closed_by: { id: 'u1', name: 'Awa Koffi' },
  opening_balance: 50000,
  cash_collected: 9840,
  movements_in: 0,
  movements_out: 1000,
  expected_balance: 58840,
  closing_balance: 58000,
  difference: -840,
  payments_count: 1,
  opening_note: 'Fond vérifié',
  closing_note: 'Rendu en trop',
  movements: [{ id: 'm1', type: 'out', amount: 1000, reason: 'Achat', at: '2026-11-30T11:30:00Z', by: 'Awa Koffi' }],
  cash_payments: [
    { id: 'p1', order_number: 'ORD-9', table_number: '3', amount: 9840, paid_at: '2026-11-30T11:20:00Z', cashier: 'Awa Koffi' },
  ],
}

const openReg = {
  id: 'c1',
  name: 'Caisse Principale',
  code: 'CAISSE-01',
  location: 'Accueil',
  closed_sessions_count: 0,
  open_session: {
    id: 's1',
    code: 'SC-20261130-001',
    opening_balance: 50000,
    expected_balance: 50000,
    cash_collected: 0,
    movements_in: 0,
    movements_out: 0,
    opened_by: { id: 'u1', name: 'Awa Koffi' },
    opened_at: '2026-11-30T11:11:00Z',
  },
}
const closedReg = { id: 'c2', name: 'Caisse Bar', code: 'CAISSE-02', location: 'Comptoir Bar', closed_sessions_count: 0, open_session: null }

const makeHandlers = () => ({
  selectRegister: vi.fn().mockResolvedValue(true),
  loadDetail: vi.fn().mockResolvedValue(true),
  openSession: vi.fn().mockResolvedValue(true),
  addMovement: vi.fn().mockResolvedValue(true),
  closeSession: vi.fn().mockResolvedValue(true),
  createRegister: vi.fn().mockResolvedValue(true),
  downloadPdf: vi.fn().mockResolvedValue(true),
})

const mountModal = (props = {}, handlers = makeHandlers()) =>
  mount(CashDrawerModal, {
    props: {
      open: true,
      registers: [openReg, closedReg],
      sessions: [],
      detail: null,
      restaurantName: 'Chez Awa',
      userName: 'Awa Koffi',
      userRoleLabel: 'Administrateur',
      canManageRegisters: true,
      submitting: false,
      handlers,
      ...props,
    },
  })

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)

describe('CashDrawerModal', () => {
  it('affiche le titre, le nombre de caisses ouvertes et charge la première caisse', async () => {
    const handlers = makeHandlers()
    const wrapper = mountModal({}, handlers)
    await flushPromises()

    expect(wrapper.text()).toContain('Fond de Caisse & Sessions Physiques')
    expect(wrapper.text()).toContain('Chez Awa')
    expect(find(wrapper, 'open-count').text()).toBe('1 caisse(s) ouverte(s)')
    expect(wrapper.findAll('[data-test="reg-pill"]')).toHaveLength(2)
    expect(handlers.selectRegister).toHaveBeenCalledWith('c1')
    expect(handlers.loadDetail).toHaveBeenCalledWith('s1')
  })

  it('une caisse fermée propose l’ouverture avec le fond initial et la note', async () => {
    const handlers = makeHandlers()
    const wrapper = mountModal({}, handlers)
    await wrapper.findAll('[data-test="reg-pill"]')[1].trigger('click')

    expect(find(wrapper, 'tab-session').text()).toBe('Ouverture')
    expect(find(wrapper, 'submit-open').text()).toContain('Ouvrir la session avec 50 000 F CFA')
    expect(wrapper.text()).toContain('Awa Koffi')
    expect(wrapper.text()).toContain('Administrateur')

    await find(wrapper, 'preset-75000').trigger('click')
    await find(wrapper, 'opening-note').setValue('Monnaie vérifiée')
    expect(find(wrapper, 'submit-open').text()).toContain('75 000 F CFA')

    await find(wrapper, 'submit-open').trigger('click')
    expect(handlers.openSession).toHaveBeenCalledWith({
      cash_register_id: 'c2',
      opening_balance: 75000,
      opening_note: 'Monnaie vérifiée',
    })
  })

  it('sans session ouverte, mouvements et clôture sont inaccessibles', async () => {
    const wrapper = mountModal({ registers: [closedReg] })

    expect(find(wrapper, 'tab-movements').attributes('disabled')).toBeDefined()
    expect(find(wrapper, 'tab-close').attributes('disabled')).toBeDefined()
  })

  it('une session ouverte affiche ses chiffres', () => {
    const wrapper = mountModal()

    expect(find(wrapper, 'tab-session').text()).toBe('Session active')
    expect(find(wrapper, 'session-banner').text()).toContain('SC-20261130-001')
    expect(find(wrapper, 'session-banner').text()).toContain('Awa Koffi')
    expect(find(wrapper, 'balance').text()).toContain('50 000 F CFA')
  })

  it('enregistre un retrait puis un apport', async () => {
    const handlers = makeHandlers()
    const wrapper = mountModal({}, handlers)
    await find(wrapper, 'tab-movements').trigger('click')

    expect(find(wrapper, 'submit-movement').text()).toBe('Enregistrer le retrait (−)')
    expect(find(wrapper, 'submit-movement').attributes('disabled')).toBeDefined()

    await find(wrapper, 'movement-amount').setValue('2000')
    await wrapper.findAll('[data-test="reason-chip"]').find((b) => b.text() === 'Dépôt en banque').trigger('click')
    await find(wrapper, 'submit-movement').trigger('click')
    await flushPromises()

    expect(handlers.addMovement).toHaveBeenCalledWith('s1', { type: 'out', amount: 2000, reason: 'Dépôt en banque' })

    await find(wrapper, 'type-in').trigger('click')
    expect(find(wrapper, 'submit-movement').text()).toBe('Enregistrer l’apport (+)')
  })

  it('clôture avec un comptage, l’écart et la note', async () => {
    const handlers = makeHandlers()
    const wrapper = mountModal({}, handlers)
    await find(wrapper, 'tab-close').trigger('click')

    expect(find(wrapper, 'counted').element.value).toBe('50000')
    expect(find(wrapper, 'preview-label').text()).toBe('Tiroir parfaitement conforme')

    await find(wrapper, 'counted').setValue('48000')
    expect(find(wrapper, 'preview-label').text()).toBe('Manquant détecté !')
    expect(find(wrapper, 'preview-amount').text()).toBe('-2 000 F CFA')

    await find(wrapper, 'closing-note').setValue('Monnaie rendue en trop')
    await find(wrapper, 'submit-close').trigger('click')
    await flushPromises()

    expect(handlers.closeSession).toHaveBeenCalledWith('s1', { closing_balance: 48000, closing_note: 'Monnaie rendue en trop' })
    expect(find(wrapper, 'tab-reports').classes()).toContain('active')
  })

  it('une clôture sans note envoie null', async () => {
    const handlers = makeHandlers()
    const wrapper = mountModal({}, handlers)
    await find(wrapper, 'tab-close').trigger('click')
    await find(wrapper, 'submit-close').trigger('click')

    expect(handlers.closeSession).toHaveBeenCalledWith('s1', { closing_balance: 50000, closing_note: null })
  })

  it('le compteur de coupures calcule le total compté', async () => {
    const wrapper = mountModal()
    await find(wrapper, 'tab-close').trigger('click')
    await find(wrapper, 'toggle-counter').trigger('click')

    await find(wrapper, 'denom-10000').setValue('2')
    await find(wrapper, 'denom-500').setValue('3')

    expect(find(wrapper, 'counted').element.value).toBe('21500')
  })

  it('l’onglet Rapports liste les sessions et affiche le détail', async () => {
    const handlers = makeHandlers()
    const sessions = [
      { id: 's1', code: 'SC-20261130-001', status: 'closed', opened_at: '2026-11-30T11:11:00Z', expected_balance: 58840, difference: -840 },
    ]
    const wrapper = mountModal({ registers: [closedReg], sessions, detail: closedReport }, handlers)
    await find(wrapper, 'tab-reports').trigger('click')
    await flushPromises()

    expect(find(wrapper, 'tab-reports').text()).toBe('Rapports (1)')
    expect(wrapper.findAll('[data-test="session-item"]')).toHaveLength(1)
    expect(wrapper.find('[data-test="session-item"]').text()).toContain('Écart : -840 F CFA')
    expect(find(wrapper, 'report-title').text()).toBe('Rapport de Caisse · SC-20261130-001')
    expect(handlers.loadDetail).toHaveBeenLastCalledWith('s1')
  })

  it('crée une caisse avec son emplacement (admin et gérant)', async () => {
    const handlers = makeHandlers()
    const wrapper = mountModal({}, handlers)

    await find(wrapper, 'new-register').trigger('click')
    await find(wrapper, 'new-name').setValue('Caisse VIP')
    await find(wrapper, 'new-location').setValue('Étage')
    await find(wrapper, 'create-register').trigger('click')

    expect(handlers.createRegister).toHaveBeenCalledWith({ name: 'Caisse VIP', location: 'Étage' })
  })

  it('une caisse sans emplacement envoie null et le bouton exige un nom', async () => {
    const handlers = makeHandlers()
    const wrapper = mountModal({}, handlers)
    await find(wrapper, 'new-register').trigger('click')

    expect(find(wrapper, 'create-register').attributes('disabled')).toBeDefined()
    await find(wrapper, 'new-name').setValue('Caisse Jardin')
    await find(wrapper, 'create-register').trigger('click')

    expect(handlers.createRegister).toHaveBeenCalledWith({ name: 'Caisse Jardin', location: null })
  })

  it('le gérant seul… pas le caissier : pas de « Nouvelle caisse »', () => {
    expect(find(mountModal({ canManageRegisters: false }), 'new-register').exists()).toBe(false)
  })

  it('se ferme avec la croix', async () => {
    const wrapper = mountModal()

    await find(wrapper, 'close').trigger('click')

    expect(wrapper.emitted('close')).toHaveLength(1)
  })
    it('exporte le rapport de la session en PDF', async () => {
    const handlers = makeHandlers()
    const sessions = [{ id: 's1', code: 'SC-20261130-001', status: 'closed', opened_at: '2026-11-30T11:11:00Z', expected_balance: 58840, difference: -840 }]
    const wrapper = mountModal({ registers: [closedReg], sessions, detail: closedReport }, handlers)
    await find(wrapper, 'tab-reports').trigger('click')
    await flushPromises()

    await find(wrapper, 'pdf').trigger('click')

    expect(handlers.downloadPdf).toHaveBeenCalledWith('s1', 'SC-20261130-001')
  })
})
