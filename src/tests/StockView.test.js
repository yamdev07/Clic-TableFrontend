import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Stock from '@/views/Stock.vue'
import { useAuthStore } from '@/stores/auth'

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

const ingredients = [
  { id: 'i1', name: 'Riz', category: 'Épicerie & Céréales', unit: 'kg', quantity: 10, min_threshold: 4, preferred_supplier: 'Sodigros', status: 'ok', recipes_count: 3, preparations_min: 4, preparations_max: 11 },
  { id: 'i2', name: 'Huile', category: 'Huiles & Sauces', unit: 'L', quantity: 3, min_threshold: 5, preferred_supplier: null, status: 'low', recipes_count: 1, preparations_min: 20, preparations_max: 20 },
  { id: 'i3', name: 'Thon', category: 'Viandes & Poissons', unit: 'kg', quantity: 0, min_threshold: 3, preferred_supplier: null, status: 'out', recipes_count: 0, preparations_min: null, preparations_max: null },
]

describe('écran Espace Stock', () => {
  let wrapper

  const mountView = async (role = 'admin') => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role }
    wrapper = mount(Stock, { global: { plugins: [pinia] } })
    await flushPromises()
  }

  const find = (name) => wrapper.find(`[data-test="${name}"]`)
  const rows = () => wrapper.findAll('[data-test="ingredient-row"]')
  const rowNames = () => rows().map((row) => row.find('.sd-name strong').text())
  const rowText = (name) => rows().find((row) => row.find('.sd-name strong').text() === name).text()

  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    api.get.mockResolvedValue({ data: { data: ingredients } })
  })

  afterEach(() => {
    wrapper?.unmount()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('charge le stock à l’ouverture et range les ruptures en premier', async () => {
    await mountView()

    expect(api.get).toHaveBeenCalledWith('/stock/ingredients')
    expect(rowNames()).toEqual(['Thon', 'Huile', 'Riz'])
  })

  it('affiche le stock, le statut, les préparations restantes et les plats liés', async () => {
    await mountView()

    expect(rowText('Riz')).toContain('10 kg')
    expect(rowText('Riz')).toContain('Seuil : 4 kg')
    expect(rowText('Riz')).toContain('Suffisant')
    expect(rowText('Riz')).toContain('4 à 11 prép.')
    expect(rowText('Riz')).toContain('3 plats liés')
    expect(rowText('Riz')).toContain('Sodigros')

    expect(rowText('Huile')).toContain('Stock bas')
    expect(rowText('Huile')).toContain('~20 prép.')

    expect(rowText('Thon')).toContain('Rupture')
    expect(rowText('Thon')).toContain('Non lié aux recettes')
  })

  it('affiche les compteurs', async () => {
    await mountView()

    expect(find('kpi-total').find('.sd-kpi-value').text()).toBe('3')
    expect(find('kpi-low').find('.sd-kpi-value').text()).toBe('1')
    expect(find('kpi-out').find('.sd-kpi-value').text()).toBe('1')
    expect(find('kpi-ok').find('.sd-kpi-value').text()).toBe('1')
    expect(find('chip-all').text()).toContain('(3)')
    expect(find('chip-to_buy').text()).toContain('(2)')
  })

  it('filtre par statut avec les pastilles et les cartes', async () => {
    await mountView()

    await find('chip-to_buy').trigger('click')
    expect(rowNames()).toEqual(['Thon', 'Huile'])

    await find('kpi-ok').trigger('click')
    expect(rowNames()).toEqual(['Riz'])

    await find('chip-all').trigger('click')
    expect(rows()).toHaveLength(3)
  })

  it('filtre par recherche puis propose de tout afficher quand rien ne correspond', async () => {
    await mountView()

    await find('search').setValue('sodi')
    expect(rowNames()).toEqual(['Riz'])

    await find('search').setValue('zzz')
    expect(rows()).toHaveLength(0)
    expect(find('no-match').exists()).toBe(true)

    await find('show-all').trigger('click')
    expect(rows()).toHaveLength(3)
  })

  it('filtre par catégorie', async () => {
    await mountView()

    await find('category-filter').setValue('Huiles & Sauces')

    expect(rowNames()).toEqual(['Huile'])
  })

  it('stock vide : invite à ajouter un premier ingrédient', async () => {
    api.get.mockResolvedValue({ data: { data: [] } })
    await mountView()

    expect(find('empty-stock').exists()).toBe(true)

    await find('empty-create').trigger('click')
    expect(find('ingredient-modal').exists()).toBe(true)
  })

  it('échec du chargement : message d’erreur', async () => {
    api.get.mockRejectedValue(new Error('réseau'))
    await mountView()

    expect(find('load-error').exists()).toBe(true)
    expect(rows()).toHaveLength(0)
  })

  it('crée un ingrédient : valeurs nettoyées, message de succès, fenêtre fermée, liste rechargée', async () => {
    api.post.mockResolvedValue({ data: { name: 'Farine' } })
    await mountView()

    await find('new-ingredient').trigger('click')
    expect(find('ingredient-modal').exists()).toBe(true)

    await find('ing-name').setValue('  Farine ')
    await find('ing-unit').setValue('kg')
    await find('ing-quantity').setValue('12.5')
    await find('ing-threshold').setValue('3')
    await find('ing-supplier').setValue(' Sodigros ')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith('/stock/ingredients', {
      name: 'Farine',
      category: null,
      unit: 'kg',
      quantity: 12.5,
      min_threshold: 3,
      preferred_supplier: 'Sodigros',
    })
    expect(toast.success).toHaveBeenCalled()
    expect(find('ingredient-modal').exists()).toBe(false)
    expect(api.get).toHaveBeenCalledTimes(2)
  })

  it('refuse un formulaire incomplet sans appeler le serveur', async () => {
    await mountView()
    await find('new-ingredient').trigger('click')

    await wrapper.find('form').trigger('submit')
    expect(find('ing-error').text()).toContain('nom')

    await find('ing-name').setValue('Farine')
    await wrapper.find('form').trigger('submit')
    expect(find('ing-error').text()).toContain('seuil')

    expect(api.post).not.toHaveBeenCalled()
  })

  it('si le serveur refuse, la fenêtre reste ouverte pour corriger', async () => {
    api.post.mockRejectedValue({ response: { status: 422 } })
    await mountView()
    await find('new-ingredient').trigger('click')

    await find('ing-name').setValue('Riz')
    await find('ing-threshold').setValue('4')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(find('ingredient-modal').exists()).toBe(true)
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('modifie un ingrédient : l’unité et le stock ne sont pas modifiables', async () => {
    api.put.mockResolvedValue({ data: {} })
    await mountView()

    await find('edit-i1').trigger('click')

    expect(find('ing-name').element.value).toBe('Riz')
    expect(find('ing-unit').attributes('disabled')).toBeDefined()
    expect(find('ing-quantity').exists()).toBe(false)

    await find('ing-threshold').setValue('6')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(api.put).toHaveBeenCalledWith('/stock/ingredients/i1', {
      name: 'Riz',
      category: 'Épicerie & Céréales',
      min_threshold: 6,
      preferred_supplier: 'Sodigros',
    })
    expect(find('ingredient-modal').exists()).toBe(false)
  })

  it('supprime un ingrédient seulement après confirmation', async () => {
    api.delete.mockResolvedValue({ data: null })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await mountView()

    await find('delete-i1').trigger('click')
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Riz'))
    expect(api.delete).not.toHaveBeenCalled()

    confirm.mockReturnValue(true)
    await find('delete-i1').trigger('click')
    await flushPromises()

    expect(api.delete).toHaveBeenCalledWith('/stock/ingredients/i1')
    expect(toast.success).toHaveBeenCalled()
  })

  it('recharge le stock toutes les 30 secondes et s’arrête à la fermeture', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    await mountView()
    expect(api.get).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(30000)
    await flushPromises()
    expect(api.get).toHaveBeenCalledTimes(2)

    wrapper.unmount()
    vi.advanceTimersByTime(60000)
    await flushPromises()
    expect(api.get).toHaveBeenCalledTimes(2)
  })
})
