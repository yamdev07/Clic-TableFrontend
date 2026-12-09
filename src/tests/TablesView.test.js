import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Tables from '@/views/Tables.vue'
import { useAuthStore } from '@/stores/auth'
import { toast } from '@/composables/useNotif'
import tablesSource from '@/views/Tables.vue?raw'
import { formatMoney } from '@/utils/cashDisplay'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
    patch: vi.fn(),

    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))

vi.mock('@/composables/useNotif', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import api from '@/services/api'

const tables = [
  { id: 't1', number: '1', capacity: 4, status: 'free', x_position: 50, y_position: 50, current_order: null },
  { id: 't2', number: '2', capacity: 4, status: 'dirty', x_position: 200, y_position: 50, current_order: null },
]

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)

describe('écran Plan des tables : droits selon le rôle', () => {
  let wrapper
  let push

  const mountAs = async (role) => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role }
    push = vi.fn()
    wrapper = mount(Tables, {
      global: { plugins: [pinia], mocks: { $router: { push } } },
    })
    await flushPromises()
  }

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    api.get.mockResolvedValue({ data: tables })
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('admin et gérant voient les boutons de déplacement et de configuration', async () => {
    for (const role of ['admin', 'manager']) {
      await mountAs(role)
      expect(find(wrapper, 'move-button').exists(), role).toBe(true)
      expect(find(wrapper, 'config-button').exists(), role).toBe(true)
      expect(find(wrapper, 'readonly-note').exists(), role).toBe(false)
      wrapper.unmount()
    }
  })

  it('le serveur ne voit ni le déplacement ni la configuration', async () => {
    await mountAs('waiter')
    expect(find(wrapper, 'move-button').exists()).toBe(false)
    expect(find(wrapper, 'config-button').exists()).toBe(false)
    expect(find(wrapper, 'readonly-note').exists()).toBe(false)
  })

  it('le caissier voit le plan et le message de consultation seule', async () => {
    await mountAs('cashier')
    expect(wrapper.findAll('[data-test="table-item"]')).toHaveLength(2)
    expect(find(wrapper, 'readonly-note').exists()).toBe(true)
    expect(find(wrapper, 'move-button').exists()).toBe(false)
    expect(find(wrapper, 'config-button').exists()).toBe(false)
  })

   it("le détail d'une table n'offre au caissier aucune action", async () => {
    await mountAs('cashier')
    await wrapper.findAll('[data-test="table-item"]')[0].trigger('click')
    expect(wrapper.text()).toContain('Table 1')
    expect(wrapper.text()).not.toContain('Nouvelle commande')
    expect(wrapper.findAll('[data-test^="status-"]')).toHaveLength(0)
    expect(find(wrapper, 'rotate-button').exists()).toBe(false)
  })

  it('le serveur garde les actions du détail', async () => {
    await mountAs('waiter')
    await wrapper.findAll('[data-test="table-item"]')[0].trigger('click')
    expect(wrapper.text()).toContain('Nouvelle commande')
  })

  it('le double-clic ne mène nulle part pour le caissier', async () => {
    await mountAs('cashier')
    await wrapper.findAll('[data-test="table-item"]')[0].trigger('dblclick')
    expect(push).not.toHaveBeenCalled()
  })

  it('le glisser-déposer est bloqué dans le code pour le caissier', async () => {
    await mountAs('cashier')
    await wrapper.setData({ dragMode: true })
    await wrapper.findAll('[data-test="table-item"]')[0].trigger('mousedown', { clientX: 60, clientY: 60 })
    expect(wrapper.vm.draggingTable).toBeNull()
  })
    it('le glisser du comptoir empêche la sélection par défaut du navigateur', async () => {
    await mountAs('admin')
    await wrapper.setData({ dragMode: true })
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: 60, clientY: 560 })
    wrapper.find('.comptoir').element.dispatchEvent(event)
    expect(wrapper.vm.draggingComptoir).toBe(true)
    expect(event.defaultPrevented).toBe(true)
  })
    describe('commande en cours (clé current_order du backend)', () => {
    const withOrder = {
      id: 't3', number: '2', capacity: 4, status: 'occupied',
      x_position: 200, y_position: 50,
      current_order_id: 'o1',
      current_order: { id: 'o1', order_number: 'ORD-20261208-HKYGNM' },
    }
    const withoutOrder = {
      id: 't4', number: '3', capacity: 4, status: 'occupied',
      x_position: 350, y_position: 50,
      current_order_id: null,
      current_order: null,
    }

    beforeEach(() => {
      api.get.mockResolvedValue({ data: [withOrder, withoutOrder] })
    })

      it("l'étiquette affiche le code court de la commande, le détail le numéro complet", async () => {
      await mountAs('admin')
      const items = wrapper.findAll('[data-test="table-item"]')
      const tag = items[0].find('.table-order-tag')
      expect(tag.text()).toBe('#HKYGNM')
      expect(items[0].text()).not.toContain('ORD-20261208')
      expect(items[1].find('.table-order-tag').exists()).toBe(false)

      await items[0].trigger('click')
      expect(wrapper.find('.info-val.mono').text()).toBe('#ORD-20261208-HKYGNM')
    })

    it('le détail affiche la commande en cours', async () => {
      await mountAs('admin')
      await wrapper.findAll('[data-test="table-item"]')[0].trigger('click')
      expect(wrapper.text()).toContain('Commande en cours')
      expect(wrapper.text()).toContain('ORD-20261208-HKYGNM')
    })

        it('les statuts sont bloqués quand une commande est en cours', async () => {
      await mountAs('admin')
      await wrapper.findAll('[data-test="table-item"]')[0].trigger('click')
      for (const s of ['free', 'occupied', 'reserved', 'dirty']) {
        expect(find(wrapper, `status-${s}`).attributes('disabled'), s).toBeDefined()
      }
    })

    it('une table occupée sans commande peut être libérée', async () => {
      await mountAs('admin')
      await wrapper.findAll('[data-test="table-item"]')[1].trigger('click')
      expect(find(wrapper, 'status-free').attributes('disabled')).toBeUndefined()
    })
  })
  describe('écran Plan des tables : chargement', () => {
  let wrapper

  const mountAs = async (role = 'admin') => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role }
    wrapper = mount(Tables, {
      global: { plugins: [pinia], mocks: { $router: { push: vi.fn() } } },
    })
    await flushPromises()
  }

  const table = { id: 't1', number: '1', capacity: 4, status: 'free', x_position: 50, y_position: 50, current_order: null }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    localStorage.clear()
    api.get.mockResolvedValue({ data: [table] })
  })

  afterEach(() => {
    wrapper?.unmount()
    vi.useRealTimers()
  })

  it('« Actualiser » ne vide pas le plan pendant le rechargement', async () => {
    await mountAs()
    expect(wrapper.findAll('[data-test="table-item"]')).toHaveLength(1)

    let release
    api.get.mockImplementationOnce(() => new Promise((resolve) => { release = resolve }))
    await wrapper.find('.btn-ghost').trigger('click')

    expect(wrapper.findAll('[data-test="table-item"]')).toHaveLength(1)

    release({ data: [table] })
    await flushPromises()
    expect(wrapper.findAll('[data-test="table-item"]')).toHaveLength(1)
  })

  it('aucun rechargement automatique après 30 secondes', async () => {
    await mountAs()
    expect(api.get).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(60000)
    expect(api.get).toHaveBeenCalledTimes(1)
  })

})
describe('écran Plan des tables : configuration', () => {
  let wrapper

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    api.get.mockResolvedValue({
      data: [{ id: 't1', number: '1', capacity: 4, status: 'free', x_position: 50, y_position: 50, current_order: null }],
    })
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it("un échec d'application n'ajoute pas de toast d'erreur en plus de celui d'api.js", async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role: 'admin' }
    wrapper = mount(Tables, {
      global: { plugins: [pinia], mocks: { $router: { push: vi.fn() } } },
    })
    await flushPromises()

    api.put.mockRejectedValueOnce({ response: { status: 422, data: { message: 'Invalide' } } })
    await wrapper.find('[data-test="config-button"]').trigger('click')
    await wrapper.find('.action-btn.primary').trigger('click')
    await flushPromises()

    expect(api.put).toHaveBeenCalled()
    expect(toast.error).not.toHaveBeenCalled()
    expect(toast.success).not.toHaveBeenCalled()
  })
})
describe('écran Plan des tables : couleurs de statut', () => {
  const style = tablesSource.slice(tablesSource.indexOf('<style scoped>')).toLowerCase()

  it('aucune couleur de statut en dur dans le style', () => {
    for (const code of [
      '#22d37a', '#ff4848', '#ffcc00', '#4da8ff',
      '34, 211, 122', '255, 70', '255, 72', '255, 204', '77, 166', '77, 168',
    ]) {
      expect(style, code).not.toContain(code)
    }
  })

  it('le point, la légende et le halo utilisent les variables du thème', () => {
      const block = (selector) => {
      const match = style.match(new RegExp(`${selector.replace(/\./g, '\\.')}\\s*\\{[^}]*\\}`))
      expect(match, `sélecteur introuvable : ${selector}`).not.toBeNull()
      return match[0]
    }
    for (const [name, variable] of [
      ['free', '--success'], ['occupied', '--danger'], ['reserved', '--gold'], ['dirty', '--silver'],
    ]) {
           expect(block(`.status-dot.${name}`), `status-dot ${name}`).toContain(`var(${variable})`)
      expect(block(`.ldot.${name}`), `ldot ${name}`).toContain(`var(${variable})`)
      expect(block(`.table-item.${name}`), `halo ${name}`).toContain(`var(${variable})`)
    }
  })
})
describe('écran Plan des tables : rotation', () => {
  let wrapper

  const base = { capacity: 6, status: 'free', x_position: 50, y_position: 50, current_order: null }
  const flat = { ...base, id: 't1', number: '1', rotation: 0 }
  const turned = { ...base, id: 't2', number: '2', rotation: 90, x_position: 200 }

  const mountAs = async (role) => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role }
    wrapper = mount(Tables, {
      global: { plugins: [pinia], mocks: { $router: { push: vi.fn() } } },
    })
    await flushPromises()
  }

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    api.get.mockResolvedValue({ data: [flat, turned] })
    api.patch.mockResolvedValue({ data: {} })
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('une table à 90° est pivotée dans le plan, une table à 0° ne l\'est pas', async () => {
    await mountAs('admin')
    const items = wrapper.findAll('[data-test="table-item"]')
    expect(items[0].find('.table-body').attributes('style') || '').not.toContain('rotate')
    expect(items[1].find('.table-body').attributes('style')).toContain('rotate(90deg)')
  })

  it('admin, gérant et serveur peuvent pivoter, pas le caissier', async () => {
    for (const [role, allowed] of [['admin', true], ['manager', true], ['waiter', true], ['cashier', false]]) {
      await mountAs(role)
      await wrapper.findAll('[data-test="table-item"]')[0].trigger('click')
      expect(wrapper.find('[data-test="rotate-button"]').exists(), role).toBe(allowed)
      wrapper.unmount()
    }
  })

  it('pivoter envoie 90 depuis 0, puis recharge le plan', async () => {
    await mountAs('waiter')
    await wrapper.findAll('[data-test="table-item"]')[0].trigger('click')
    await wrapper.find('[data-test="rotate-button"]').trigger('click')
    await flushPromises()
    expect(api.patch).toHaveBeenCalledWith('/tables/t1/rotate', { rotation: 90 })
    expect(api.get).toHaveBeenCalledTimes(2)
  })

  it('pivoter depuis 90 renvoie 0', async () => {
    await mountAs('admin')
    await wrapper.findAll('[data-test="table-item"]')[1].trigger('click')
    await wrapper.find('[data-test="rotate-button"]').trigger('click')
    await flushPromises()
    expect(api.patch).toHaveBeenCalledWith('/tables/t2/rotate', { rotation: 0 })
  })
})
describe('écran Plan des tables : panneau de détail', () => {
  let wrapper

  const base = { capacity: 4, rotation: 0, y_position: 50, current_order: null }
  const free = { ...base, id: 't1', number: '1', status: 'free', x_position: 50 }
  const dirty = { ...base, id: 't2', number: '2', status: 'dirty', x_position: 200 }
  const busy = {
    ...base, id: 't3', number: '3', status: 'occupied', x_position: 350, current_order_id: 'o1',
    current_order: { id: 'o1', order_number: 'ORD-1-ABC', items: [{ id: 'i1', item_name: 'Pastels au Thon', quantity: 2 }] },
  }

  const mountAs = async (role = 'admin') => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role }
    wrapper = mount(Tables, { global: { plugins: [pinia], mocks: { $router: { push: vi.fn() } } } })
    await flushPromises()
  }
  const items = () => wrapper.findAll('[data-test="table-item"]')
  const status = (s) => wrapper.find(`[data-test="status-${s}"]`)

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    api.get.mockResolvedValue({ data: [free, dirty, busy] })
    api.patch.mockResolvedValue({ data: {} })
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it("sans sélection le panneau invite à cliquer, et un clic n'ouvre aucune modale", async () => {
    await mountAs()
    expect(wrapper.find('[data-test="detail-panel"]').text()).toContain('Cliquez sur une table')
    await items()[0].trigger('click')
    expect(wrapper.find('.modal-overlay').exists()).toBe(false)
    expect(wrapper.find('[data-test="detail-panel"]').text()).toContain('Table 1')
  })

  it('recliquer sur la même table la désélectionne', async () => {
    await mountAs()
    await items()[0].trigger('click')
    await items()[0].trigger('click')
    expect(wrapper.find('[data-test="detail-panel"]').text()).toContain('Cliquez sur une table')
  })

  it('affiche les plats de la commande en cours', async () => {
    await mountAs()
    await items()[2].trigger('click')
    expect(wrapper.find('[data-test="detail-panel"]').text()).toContain('2x Pastels au Thon')
  })

  it("« Occupée » n'est jamais cliquable, « Réservée » envoie le statut puis recharge", async () => {
    await mountAs()
    await items()[0].trigger('click')
    expect(status('occupied').attributes('disabled')).toBeDefined()
    await status('reserved').trigger('click')
    await flushPromises()
    expect(api.patch).toHaveBeenCalledWith('/tables/t1/status', { status: 'reserved' })
    expect(api.get).toHaveBeenCalledTimes(2)
  })

  it('une table à nettoyer repasse libre', async () => {
    await mountAs()
    await items()[1].trigger('click')
    await status('free').trigger('click')
    await flushPromises()
    expect(api.patch).toHaveBeenCalledWith('/tables/t2/status', { status: 'free' })
  })

  it('admin, gérant et serveur ont les statuts, pas le caissier', async () => {
    for (const [role, allowed] of [['admin', true], ['manager', true], ['waiter', true], ['cashier', false]]) {
      await mountAs(role)
      await items()[0].trigger('click')
      expect(status('free').exists(), role).toBe(allowed)
      wrapper.unmount()
    }
  })

  it('le panneau se vide en mode déplacement', async () => {
    await mountAs()
    await items()[0].trigger('click')
    await wrapper.setData({ dragMode: true })
    expect(wrapper.find('.detail-card').exists()).toBe(false)
  })

  it('la sélection survit au rechargement', async () => {
    await mountAs()
    await items()[0].trigger('click')
    api.get.mockResolvedValue({ data: [{ ...free, status: 'reserved' }, dirty, busy] })
    await wrapper.find('.btn-ghost').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="detail-panel"]').text()).toContain('Table 1')
    expect(wrapper.find('[data-test="detail-panel"]').text()).toContain('Réservée')
  })
    it('affiche le total de la commande en cours', async () => {
    api.get.mockResolvedValue({
      data: [{ ...busy, current_order: { ...busy.current_order, total: 6765 } }],
    })
    await mountAs()
    await items()[0].trigger('click')
    expect(formatMoney(6765)).not.toBe('')
    expect(wrapper.find('[data-test="order-total"]').text()).toContain(formatMoney(6765))
  })

  it("n'affiche aucun total quand le backend n'en renvoie pas", async () => {
    await mountAs()
    await items()[2].trigger('click')
    expect(wrapper.find('[data-test="order-total"]').exists()).toBe(false)
  })
})
describe('écran Plan des tables : CSS', () => {
  const style = tablesSource.slice(tablesSource.indexOf('<style scoped>'))

  it("l'ancienne modale de détail ne laisse aucune règle orpheline", () => {
    for (const selector of ['.modal-card', '.modal-info-grid', '.info-cell.full', '.action-btn.warning']) {
      expect(style, selector).not.toContain(selector)
    }
  })

  it('les classes encore utilisées par la configuration restent définies', () => {
    for (const selector of ['.modal-overlay', '.modal-header', '.modal-actions', '.modal-close', '.config-card']) {
      expect(style, selector).toContain(selector)
    }
  })
})
describe('écran Plan des tables : espaces', () => {
  let wrapper

  const mk = (id, number, space, x) => ({
    id, number, capacity: 4, status: 'free', x_position: x, y_position: 50, rotation: 0, current_order: null, space,
  })
  const data = [mk('t1', '1', 'Salle principale', 50), mk('t2', '2', 'Salle principale', 200), mk('t3', '3', 'Terrasse', 50)]

  const mountAs = async (role = 'admin') => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role }
    wrapper = mount(Tables, { global: { plugins: [pinia], mocks: { $router: { push: vi.fn() } } } })
    await flushPromises()
  }
  const tabs = () => wrapper.findAll('[data-test="space-tab"]')
  const items = () => wrapper.findAll('[data-test="table-item"]')

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    api.get.mockResolvedValue({ data })
    api.post.mockResolvedValue({ data: {} })
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it("un onglet par espace avec son nombre de tables", async () => {
    await mountAs()
    expect(tabs()).toHaveLength(2)
    expect(tabs()[0].text()).toContain('Salle principale')
    expect(tabs()[0].text()).toContain('2')
    expect(tabs()[1].text()).toContain('Terrasse')
    expect(tabs()[1].text()).toContain('1')
  })

  it("le plan n'affiche que les tables de l'espace choisi", async () => {
    await mountAs()
    expect(items()).toHaveLength(2)
    await tabs()[1].trigger('click')
    expect(items()).toHaveLength(1)
    expect(items()[0].find('.table-num').text()).toBe('3')
  })

  it("changer d'espace désélectionne la table", async () => {
    await mountAs()
    await items()[0].trigger('click')
    expect(wrapper.find('[data-test="detail-panel"]').text()).toContain('Table 1')
    await tabs()[1].trigger('click')
    expect(wrapper.find('[data-test="detail-panel"]').text()).toContain('Cliquez sur une table')
  })

  it('une table sans espace est classée dans la salle principale', async () => {
    api.get.mockResolvedValue({ data: [{ ...data[0], space: undefined }] })
    await mountAs()
    expect(tabs()).toHaveLength(1)
    expect(tabs()[0].text()).toContain('Salle principale')
  })

  it('le bouton « Créer un espace » est réservé à l\'admin et au gérant', async () => {
    for (const [role, allowed] of [['admin', true], ['manager', true], ['waiter', false], ['cashier', false]]) {
      await mountAs(role)
      expect(wrapper.find('[data-test="new-space-button"]').exists(), role).toBe(allowed)
      wrapper.unmount()
    }
  })

  it('créer un espace envoie le nom et le nombre, puis affiche le nouvel espace', async () => {
    await mountAs()
    await wrapper.find('[data-test="new-space-button"]').trigger('click')
    await wrapper.find('[data-test="space-name-input"]').setValue('Jardin')
    await wrapper.find('[data-test="space-count-input"]').setValue(2)

    api.get.mockResolvedValue({ data: [...data, mk('t4', '4', 'Jardin', 40), mk('t5', '5', 'Jardin', 185)] })
    await wrapper.find('[data-test="space-submit"]').trigger('click')
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith('/tables/spaces', { name: 'Jardin', table_count: 2 })
    expect(tabs()).toHaveLength(3)
    expect(items()).toHaveLength(2)
    expect(wrapper.find('[data-test="space-name-input"]').exists()).toBe(false)
  })

  it('une suggestion remplit le nom, un nom vide bloque la création', async () => {
    await mountAs()
    await wrapper.find('[data-test="new-space-button"]').trigger('click')
    expect(wrapper.find('[data-test="space-submit"]').attributes('disabled')).toBeDefined()
    await wrapper.findAll('[data-test="space-suggestion"]')[0].trigger('click')
    expect(wrapper.find('[data-test="space-name-input"]').element.value).not.toBe('')
    expect(wrapper.find('[data-test="space-submit"]').attributes('disabled')).toBeUndefined()
  })

  it("la collision ignore les tables d'un autre espace", async () => {
    await mountAs()
    const base = { x_position: 50, y_position: 50 }
    expect(wrapper.vm.hasCollision({ id: 'tx', space: 'Terrasse', ...base, x_position: 200 })).toBe(false)
    expect(wrapper.vm.hasCollision({ id: 'tx', space: 'Salle principale', ...base })).toBe(true)
  })
})
describe("écran Plan des tables : configuration d'un espace", () => {
  let wrapper

  const mk = (id, number, space, extra = {}) => ({
    id, number, capacity: 4, status: 'free', x_position: 50, y_position: 50, rotation: 0, current_order: null, space, ...extra,
  })
  const data = [
    mk('t1', '1', 'Salle principale'),
    mk('t2', '2', 'Salle principale'),
    mk('t3', '3', 'Terrasse'),
    mk('t4', '4', 'Terrasse'),
  ]

  const open = async (tables = data) => {
    api.get.mockResolvedValue({ data: tables })
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role: 'admin' }
    wrapper = mount(Tables, { global: { plugins: [pinia], mocks: { $router: { push: vi.fn() } } } })
    await flushPromises()
    await wrapper.findAll('[data-test="space-tab"]')[1].trigger('click')
    await wrapper.find('[data-test="config-button"]').trigger('click')
    await flushPromises()
  }
  const rows = () => wrapper.findAll('.config-table-row')
  const submit = () => wrapper.find('.config-card .action-btn.primary')

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    api.put.mockResolvedValue({ data: {} })
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it("la fenêtre liste les tables de l'espace affiché avec leurs vrais numéros", async () => {
    await open()
    expect(rows()).toHaveLength(2)
    expect(rows()[0].text()).toContain('Table 3')
    expect(rows()[1].text()).toContain('Table 4')
    expect(wrapper.find('.config-card').text()).not.toContain('Table 1')
    expect(wrapper.find('.config-card').text()).toContain('Terrasse')
  })

  it('appliquer envoie un seul appel avec l\'espace et les capacités', async () => {
    await open()
    await rows()[0].findAll('.stepper-btn')[1].trigger('click')
    await submit().trigger('click')
    await flushPromises()

    expect(api.put).toHaveBeenCalledTimes(1)
    expect(api.put).toHaveBeenCalledWith('/tables/spaces/config', {
      space: 'Terrasse',
      tables: [{ capacity: 5 }, { capacity: 4 }],
    })
    expect(api.post).not.toHaveBeenCalled()
    expect(wrapper.find('.config-card').exists()).toBe(false)
  })

  it('ajouter une table crée une ligne « Nouvelle table » envoyée au backend', async () => {
    await open()
    await wrapper.findAll('.config-card .stepper-btn')[1].trigger('click')
    await flushPromises()
    expect(rows()).toHaveLength(3)
    expect(rows()[2].text()).toContain('Nouvelle table')

    await submit().trigger('click')
    await flushPromises()
    expect(api.put.mock.calls[0][1].tables).toHaveLength(3)
  })

  it("retirer une table qui n'est pas libre bloque l'application", async () => {
    await open([data[0], data[1], data[2], mk('t4', '4', 'Terrasse', { status: 'reserved' })])
    await wrapper.findAll('.config-card .stepper-btn')[0].trigger('click')
    await flushPromises()

    expect(wrapper.find('.config-warning').exists()).toBe(true)
    expect(submit().attributes('disabled')).toBeDefined()
    await submit().trigger('click')
    expect(api.put).not.toHaveBeenCalled()
  })

  it('retirer une table libre est permis', async () => {
    await open()
    await wrapper.findAll('.config-card .stepper-btn')[0].trigger('click')
    await flushPromises()

    expect(wrapper.find('.config-warning').exists()).toBe(false)
    await submit().trigger('click')
    await flushPromises()
    expect(api.put).toHaveBeenCalledWith('/tables/spaces/config', { space: 'Terrasse', tables: [{ capacity: 4 }] })
  })
})
describe('écran Plan des tables : suppression', () => {
  let wrapper

  const mk = (id, number, extra = {}) => ({
    id, number, capacity: 4, status: 'free', x_position: 50, y_position: 50, rotation: 0, current_order: null, space: 'Salle principale', ...extra,
  })
  const free = mk('t1', '1')
  const reserved = mk('t2', '2', { status: 'reserved', x_position: 200 })
  const busy = mk('t3', '3', { status: 'occupied', x_position: 350, current_order: { id: 'o1', order_number: 'ORD-1-ABC', items: [] } })

  const mountAs = async (role = 'admin') => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role }
    wrapper = mount(Tables, { global: { plugins: [pinia], mocks: { $router: { push: vi.fn() } } } })
    await flushPromises()
  }
  const items = () => wrapper.findAll('[data-test="table-item"]')
  const del = () => wrapper.find('[data-test="delete-button"]')

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    api.get.mockResolvedValue({ data: [free, reserved, busy] })
    api.delete.mockResolvedValue({ data: null })
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('le bouton est réservé à l\'admin et au gérant', async () => {
    for (const [role, allowed] of [['admin', true], ['manager', true], ['waiter', false], ['cashier', false]]) {
      await mountAs(role)
      await items()[0].trigger('click')
      expect(del().exists(), role).toBe(allowed)
      wrapper.unmount()
    }
  })

  it("le bouton n'est actif que pour une table libre sans commande", async () => {
    await mountAs()
    await items()[0].trigger('click')
    expect(del().attributes('disabled')).toBeUndefined()
    await items()[1].trigger('click')
    expect(del().attributes('disabled')).toBeDefined()
    await items()[2].trigger('click')
    expect(del().attributes('disabled')).toBeDefined()
  })

  it('une confirmation est demandée avant de supprimer', async () => {
    await mountAs()
    await items()[0].trigger('click')
    await del().trigger('click')
    expect(api.delete).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="delete-confirm"]').exists()).toBe(true)
  })

  it('annuler ne supprime rien', async () => {
    await mountAs()
    await items()[0].trigger('click')
    await del().trigger('click')
    await wrapper.find('[data-test="delete-cancel"]').trigger('click')
    expect(api.delete).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="delete-confirm"]').exists()).toBe(false)
  })

  it('confirmer supprime la table, recharge le plan et vide le panneau', async () => {
    await mountAs()
    await items()[0].trigger('click')
    await del().trigger('click')
    api.get.mockResolvedValue({ data: [reserved, busy] })
    await wrapper.find('[data-test="delete-confirm"]').trigger('click')
    await flushPromises()

    expect(api.delete).toHaveBeenCalledWith('/tables/t1')
    expect(api.get).toHaveBeenCalledTimes(2)
    expect(items()).toHaveLength(2)
    expect(wrapper.find('[data-test="detail-panel"]').text()).toContain('Cliquez sur une table')
  })

  it('changer de table remet la confirmation à zéro', async () => {
    await mountAs()
    await items()[0].trigger('click')
    await del().trigger('click')
    await items()[1].trigger('click')
    await items()[0].trigger('click')
    expect(wrapper.find('[data-test="delete-confirm"]').exists()).toBe(false)
  })

  it("un refus du backend garde la table et n'ajoute pas de toast", async () => {
    await mountAs()
    await items()[0].trigger('click')
    await del().trigger('click')
    api.delete.mockRejectedValueOnce({ response: { status: 422, data: { message: 'Refusé' } } })
    await wrapper.find('[data-test="delete-confirm"]').trigger('click')
    await flushPromises()

    expect(items()).toHaveLength(3)
    expect(toast.error).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="delete-confirm"]').exists()).toBe(false)
  })
})
})
