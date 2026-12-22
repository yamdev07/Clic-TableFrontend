import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import MovementsPanel from '@/components/stock/MovementsPanel.vue'
import Stock from '@/views/Stock.vue'
import { useAuthStore } from '@/stores/auth'
import { todayInRestaurant } from '@/utils/stockMovements'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    patch: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))

vi.mock('@/composables/useNotif', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import api from '@/services/api'
import { toast } from '@/composables/useNotif'

const base = { category: null, recipes_count: 0, preparations_min: null, preparations_max: null }
const allIngredients = [
  { ...base, id: 'i1', name: 'Riz', unit: 'kg', quantity: 10, min_threshold: 4, preferred_supplier: null, status: 'ok' },
  { ...base, id: 'i2', name: 'Huile', unit: 'L', quantity: 3, min_threshold: 5, preferred_supplier: 'Sodigros', status: 'low' },
  { ...base, id: 'i3', name: 'Thon', unit: 'kg', quantity: 0, min_threshold: 3, preferred_supplier: null, status: 'out' },
]

const m1 = {
  id: 'm1', type: 'restock', ingredient_name: 'Riz', unit: 'kg', delta: 10, quantity_before: 4, quantity_after: 14,
  supplier: 'Sodigros', note: 'BL-204', performed_by: 'Awa Koffi', performed_by_role: 'admin', created_at: '2026-12-21T10:30:00+01:00',
}
const m2 = {
  id: 'm2', type: 'kitchen', ingredient_name: 'Huile', unit: 'L', delta: -2.5, quantity_before: 5.5, quantity_after: 3,
  order_number: 'ORD-20261221-ABC123', performed_by: 'Chef', performed_by_role: 'kitchen', created_at: '2026-12-21T10:20:00+01:00',
}
const m3 = {
  id: 'm3', type: 'adjustment', ingredient_name: 'Thon', unit: 'kg', delta: -1, quantity_before: 1, quantity_after: 0,
  adjustment_reason: 'Péremption', performed_by: 'Awa Koffi', performed_by_role: 'admin', created_at: '2026-12-21T09:00:00+01:00',
}

describe('onglet Ravitaillement et mouvements', () => {
  let wrapper
  let ingredients
  let movements
  let forcedPages
  let movementsFail

  const find = (name) => wrapper.find(`[data-test="${name}"]`)
  const rows = () => wrapper.findAll('[data-test="movement-row"]')
  const movementCalls = () => api.get.mock.calls.filter(([url]) => url === '/stock/movements')
  const lastParams = () => movementCalls().at(-1)[1].params

  const mountPanel = async (props = {}) => {
    const pinia = createPinia()
    setActivePinia(pinia)
    wrapper = mount(MovementsPanel, { props, global: { plugins: [pinia] } })
    await flushPromises()
  }

  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    ingredients = allIngredients
    movements = [m1, m2, m3]
    forcedPages = null
    movementsFail = false

    // Le « serveur » filtre l'historique comme le ferait GET /stock/movements
    api.get.mockImplementation((url, config = {}) => {
      if (url === '/stock/ingredients') return Promise.resolve({ data: { data: ingredients } })
      if (url === '/stock/movements') {
        if (movementsFail) return Promise.reject(new Error('réseau'))
        const params = config.params ?? {}
        const page = Number(params.page ?? 1)
        const term = String(params.search ?? '').toLowerCase()
        const filtered = movements
          .filter((movement) => !params.type || movement.type === params.type)
          .filter((movement) => !term || movement.ingredient_name.toLowerCase().includes(term))
        const pages = forcedPages ?? [filtered]
        return Promise.resolve({
          data: {
            data: pages[page - 1] ?? [],
            meta: { current_page: page, last_page: pages.length, per_page: 30, total: pages.flat().length },
          },
        })
      }
      return Promise.reject(new Error(`url inattendue : ${url}`))
    })
    api.post.mockResolvedValue({ data: {} })
  })

  afterEach(() => {
    wrapper?.unmount()
    vi.restoreAllMocks()
  })

  it('affiche l’historique : type, auteur, variation et stock avant et après', async () => {
    await mountPanel()

    expect(rows()).toHaveLength(3)
    expect(rows()[0].text()).toContain('Riz')
    expect(rows()[0].text()).toContain('Ravitaillement')
    expect(rows()[0].text()).toContain('+10 kg')
    expect(rows()[0].text()).toContain('4 → 14 kg')
    expect(rows()[0].text()).toContain('Awa Koffi (Administrateur)')
    expect(rows()[0].text()).toContain('Fournisseur : Sodigros')
    expect(rows()[0].text()).toContain('BL-204')

    expect(rows()[1].text()).toContain('Déduction cuisine')
    expect(rows()[1].text()).toContain('ORD-20261221-ABC123')
    expect(rows()[1].text()).toContain('-2,5 L')
    expect(rows()[1].text()).toContain('5,5 → 3 L')

    expect(rows()[2].text()).toContain('Péremption')
    expect(rows()[2].text()).toContain('-1 kg')
    expect(rows()[2].text()).toContain('1 → 0 kg')
  })

  it('filtre par type avec les pastilles', async () => {
    await mountPanel()

    await find('movement-filter-kitchen').trigger('click')
    await flushPromises()

    expect(lastParams()).toMatchObject({ type: 'kitchen', page: 1 })
    expect(rows()).toHaveLength(1)
    expect(rows()[0].text()).toContain('Huile')

    await find('movement-filter-all').trigger('click')
    await flushPromises()

    expect(rows()).toHaveLength(3)
  })

  it('cherche dans l’historique après un court délai', async () => {
    await mountPanel()
    const before = movementCalls().length

    await find('movement-search').setValue('huile')
    expect(movementCalls()).toHaveLength(before)

    await new Promise((resolve) => setTimeout(resolve, 450))
    await flushPromises()

    expect(lastParams()).toMatchObject({ search: 'huile', page: 1 })
    expect(rows()).toHaveLength(1)
  })

  it('parcourt les pages de l’historique', async () => {
    forcedPages = [[m1], [m2]]
    await mountPanel()

    expect(find('movements-page').text()).toContain('Page 1 / 2')
    expect(find('movements-prev').attributes('disabled')).toBeDefined()

    await find('movements-next').trigger('click')
    await flushPromises()

    expect(lastParams().page).toBe(2)
    expect(find('movements-page').text()).toContain('Page 2 / 2')
    expect(find('movements-next').attributes('disabled')).toBeDefined()

    await find('movements-prev').trigger('click')
    await flushPromises()

    expect(lastParams().page).toBe(1)
  })

  it('historique vide ou inaccessible : un message, et les formulaires restent là', async () => {
    movements = []
    await mountPanel()

    expect(find('movements-empty').exists()).toBe(true)

    wrapper.unmount()
    movementsFail = true
    await mountPanel()

    expect(find('movements-error').exists()).toBe(true)
    expect(find('restock-form').exists()).toBe(true)
  })

  it('propose le premier ingrédient à racheter et son fournisseur habituel', async () => {
    await mountPanel()

    expect(find('restock-ingredient').element.value).toBe('i2')
    expect(find('restock-supplier').element.value).toBe('Sodigros')
    expect(find('adjust-ingredient').element.value).toBe('i1')
    expect(find('restock-date').element.value).toBe(todayInRestaurant())
  })

  it('enregistre un ravitaillement : valeurs envoyées, champs vidés, historique rechargé', async () => {
    await mountPanel()
    expect(find('restock-submit').attributes('disabled')).toBeDefined()

    await find('restock-quantity').setValue('4')
    expect(find('restock-preview').text()).toContain('Nouveau stock : 7 L')
    expect(find('restock-preview').text()).toContain('au-dessus du seuil')
    expect(find('restock-submit').attributes('disabled')).toBeUndefined()

    const before = movementCalls().length
    await find('restock-form').trigger('submit')
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith('/stock/ingredients/i2/restock', {
      quantity: 4,
      date: todayInRestaurant(),
      supplier: 'Sodigros',
      note: null,
    })
    expect(toast.success).toHaveBeenCalled()
    expect(find('restock-quantity').element.value).toBe('')
    expect(movementCalls()).toHaveLength(before + 1)
  })

  it('refuse un ravitaillement incomplet ou daté du futur', async () => {
    await mountPanel()

    await find('restock-quantity').setValue('0')
    expect(find('restock-submit').attributes('disabled')).toBeDefined()
    await find('restock-quantity').setValue('abc')
    expect(find('restock-submit').attributes('disabled')).toBeDefined()

    await find('restock-quantity').setValue('1')
    await find('restock-date').setValue('2999-01-01')

    expect(find('restock-error').text()).toBe('La date ne peut pas être dans le futur.')
    expect(find('restock-submit').attributes('disabled')).toBeDefined()

    await find('restock-form').trigger('submit')
    expect(api.post).not.toHaveBeenCalled()
  })

  it('si le serveur refuse, la saisie est conservée', async () => {
    api.post.mockRejectedValue({ response: { status: 422 } })
    await mountPanel()

    await find('restock-quantity').setValue('4')
    await find('restock-form').trigger('submit')
    await flushPromises()

    expect(toast.success).not.toHaveBeenCalled()
    expect(find('restock-quantity').element.value).toBe('4')
  })

  it('enregistre un retrait de stock avec son motif', async () => {
    await mountPanel()

    await find('adjust-quantity').setValue('1,5')
    expect(find('adjust-preview').text()).toContain('Stock estimé après ajustement : 8,5 kg')

    await find('adjust-reason').setValue('Casse')
    await find('adjust-note').setValue(' Bidon renversé ')
    await find('adjust-form').trigger('submit')
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith('/stock/ingredients/i1/adjust', {
      direction: 'remove',
      quantity: 1.5,
      reason: 'Casse',
      date: todayInRestaurant(),
      note: 'Bidon renversé',
    })
    expect(find('adjust-quantity').element.value).toBe('')
    expect(find('adjust-note').element.value).toBe('')
  })

  it('enregistre une correction positive', async () => {
    await mountPanel()

    await find('adjust-add').trigger('click')
    await find('adjust-quantity').setValue('2')
    await find('adjust-form').trigger('submit')
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith(
      '/stock/ingredients/i1/adjust',
      expect.objectContaining({ direction: 'add', quantity: 2, reason: 'Perte / Gaspillage' }),
    )
  })

  it('prévient quand le retrait dépasse le stock, et bloque le retrait sur un stock déjà à 0', async () => {
    await mountPanel()

    await find('adjust-quantity').setValue('50')
    expect(find('adjust-preview').text()).toContain('limité à 0')

    await find('adjust-ingredient').setValue('i3')
    await find('adjust-quantity').setValue('1')

    expect(find('adjust-empty').exists()).toBe(true)
    expect(find('adjust-submit').attributes('disabled')).toBeDefined()

    await find('adjust-add').trigger('click')

    expect(find('adjust-empty').exists()).toBe(false)
    expect(find('adjust-submit').attributes('disabled')).toBeUndefined()
  })

  it('sans ingrédient, invite à en créer d’abord', async () => {
    ingredients = []
    await mountPanel()

    expect(find('restock-no-ingredients').exists()).toBe(true)
    expect(find('adjust-no-ingredients').exists()).toBe(true)
    expect(find('restock-submit').exists()).toBe(false)
  })

  it('applique l’ingrédient choisi depuis le tableau de bord', async () => {
    await mountPanel({ preset: { ingredientId: 'i3', mode: 'adjust' } })

    expect(find('adjust-ingredient').element.value).toBe('i3')
    expect(wrapper.emitted('consumed')).toHaveLength(1)
  })

  it('les raccourcis du tableau de bord ouvrent le bon formulaire avec l’ingrédient choisi', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role: 'admin' }
    wrapper = mount(Stock, { global: { plugins: [pinia] } })
    await flushPromises()

    await find('restock-i3').trigger('click')
    await flushPromises()

    expect(find('movements-panel').exists()).toBe(true)
    expect(find('restock-ingredient').element.value).toBe('i3')

    await find('tab-dashboard').trigger('click')
    await find('adjust-i2').trigger('click')
    await flushPromises()

    expect(find('movements-panel').exists()).toBe(true)
    expect(find('adjust-ingredient').element.value).toBe('i2')
  })
})
