import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import RecipesPanel from '@/components/stock/RecipesPanel.vue'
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

const menu = [
  {
    id: 'c1',
    name: 'Plats Principaux',
    menu_items: [
      { id: 'd1', name: 'Yassa', description: 'Poulet mariné', category_id: 'c1' },
      { id: 'd2', name: 'Alloco', description: 'Banane plantain', category_id: 'c1' },
    ],
  },
  {
    id: 'c2',
    name: 'Boissons',
    menu_items: [{ id: 'd3', name: 'Bissap', description: 'Infusion', category_id: 'c2' }],
  },
]

const allIngredients = [
  { id: 'i1', name: 'Riz', unit: 'kg', quantity: 10, min_threshold: 4, status: 'ok' },
  { id: 'i2', name: 'Huile', unit: 'L', quantity: 3, min_threshold: 5, status: 'low' },
  { id: 'i3', name: 'Thon', unit: 'kg', quantity: 0, min_threshold: 3, status: 'out' },
]

describe('onglet Gestion des recettes', () => {
  let wrapper
  let ingredients
  let serverRecipes
  let menuFails

  const find = (name) => wrapper.find(`[data-test="${name}"]`)

  const mountPanel = async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    wrapper = mount(RecipesPanel, { global: { plugins: [pinia] } })
    await flushPromises()
  }

  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    ingredients = allIngredients
    menuFails = false
    serverRecipes = [
      {
        menu_item_id: 'd1',
        max_portions: 28,
        lines: [{ stock_ingredient_id: 'i1', ingredient_name: 'Riz', unit: 'kg', quantity: 0.35 }],
      },
    ]

    api.get.mockImplementation((url) => {
      if (url === '/menu') return menuFails ? Promise.reject(new Error('réseau')) : Promise.resolve({ data: menu })
      if (url === '/stock/ingredients') return Promise.resolve({ data: { data: ingredients } })
      if (url === '/stock/recipes') return Promise.resolve({ data: { data: serverRecipes } })
      return Promise.reject(new Error(`url inattendue : ${url}`))
    })

    // Le « serveur » enregistre la fiche reçue, comme le ferait PUT /stock/recipes/{plat}
    api.put.mockImplementation((url, body) => {
      const id = url.split('/').pop()
      serverRecipes = serverRecipes.filter((recipe) => recipe.menu_item_id !== id)
      if (body.lines.length > 0) {
        serverRecipes.push({
          menu_item_id: id,
          max_portions: null,
          lines: body.lines.map((line) => {
            const ingredient = allIngredients.find((item) => item.id === line.stock_ingredient_id)
            return { stock_ingredient_id: ingredient.id, ingredient_name: ingredient.name, unit: ingredient.unit, quantity: line.quantity }
          }),
        })
      }
      return Promise.resolve({ data: {} })
    })
  })

  afterEach(() => {
    wrapper?.unmount()
    vi.restoreAllMocks()
  })

  it('liste les plats avec l’état de leur fiche', async () => {
    await mountPanel()

    expect(find('recipe-dish-d1').text()).toContain('1 ingrédient')
    expect(find('recipe-dish-d1').text()).toContain('28 portions en stock')
    expect(find('recipe-dish-d1').text()).toContain('Plats Principaux')
    expect(find('recipe-dish-d2').text()).toContain('Non configurée')
    expect(find('recipe-dish-d3').text()).toContain('Boissons')
  })

  it('sélectionne le premier plat : ses ingrédients, son stock et sa capacité s’affichent', async () => {
    await mountPanel()

    expect(find('recipe-dish-d1').attributes('aria-pressed')).toBe('true')
    expect(find('recipe-line-i1').text()).toContain('Riz')
    expect(find('recipe-line-i1').text()).toContain('Stock : 10 kg')
    expect(find('recipe-qty-i1').element.value).toBe('0.35')
    expect(find('recipe-capacity').text()).toContain('28 prép.')
    expect(find('recipe-limiting').text()).toContain('Riz')
  })

  it('un plat sans fiche affiche une saisie vide et une capacité inconnue', async () => {
    await mountPanel()

    await find('recipe-dish-d2').trigger('click')

    expect(find('recipe-no-lines').exists()).toBe(true)
    expect(find('recipe-capacity').text()).toContain('—')
    expect(find('recipe-limiting').exists()).toBe(false)
  })

  it('modifie une quantité puis enregistre : la fiche est envoyée, rechargée et le plat n’est plus modifié', async () => {
    await mountPanel()
    expect(find('recipe-save').attributes('disabled')).toBeDefined()

    await find('recipe-qty-i1').setValue('0,5')
    expect(find('recipe-dirty').exists()).toBe(true)
    expect(find('recipe-save').attributes('disabled')).toBeUndefined()

    await find('recipe-save').trigger('click')
    await flushPromises()

    expect(api.put).toHaveBeenCalledWith('/stock/recipes/d1', {
      lines: [{ stock_ingredient_id: 'i1', quantity: 0.5 }],
    })
    expect(toast.success).toHaveBeenCalled()
    expect(find('recipe-dirty').exists()).toBe(false)
    expect(find('recipe-save').attributes('disabled')).toBeDefined()
    expect(find('recipe-qty-i1').element.value).toBe('0.5')
    expect(find('recipe-capacity').text()).toContain('20 prép.')
  })

  it('ajoute un ingrédient, sans le proposer deux fois', async () => {
    await mountPanel()
    expect(find('recipe-add-button').attributes('disabled')).toBeDefined()

    await find('recipe-add-ingredient').setValue('i2')
    await find('recipe-add-qty').setValue('0,1')
    expect(find('recipe-add-button').attributes('disabled')).toBeUndefined()

    await find('recipe-add-button').trigger('click')

    expect(find('recipe-line-i2').exists()).toBe(true)
    expect(find('recipe-add-qty').element.value).toBe('')
    expect(find('recipe-add-ingredient').findAll('option').map((option) => option.element.value)).toEqual(['i3'])

    await find('recipe-save').trigger('click')
    await flushPromises()

    expect(api.put).toHaveBeenCalledWith('/stock/recipes/d1', {
      lines: [
        { stock_ingredient_id: 'i1', quantity: 0.35 },
        { stock_ingredient_id: 'i2', quantity: 0.1 },
      ],
    })
  })

  it('retire le dernier ingrédient puis enregistre une fiche vide', async () => {
    await mountPanel()

    await find('recipe-remove-i1').trigger('click')
    expect(find('recipe-no-lines').exists()).toBe(true)

    await find('recipe-save').trigger('click')
    await flushPromises()

    expect(api.put).toHaveBeenCalledWith('/stock/recipes/d1', { lines: [] })
    expect(find('recipe-dish-d1').text()).toContain('Non configurée')
  })

  it('refuse une quantité invalide sans appeler le serveur, puis efface l’erreur dès la correction', async () => {
    await mountPanel()

    await find('recipe-qty-i1').setValue('0')
    await find('recipe-save').trigger('click')

    expect(find('recipe-error').text()).toBe('La quantité par plat doit être supérieure à 0.')

    await find('recipe-qty-i1').setValue('abc')
    await find('recipe-save').trigger('click')
    expect(find('recipe-error').exists()).toBe(true)
    expect(api.put).not.toHaveBeenCalled()

    await find('recipe-qty-i1').setValue('0.4')
    expect(find('recipe-error').exists()).toBe(false)
  })

  it('demande confirmation avant d’abandonner des modifications en changeant de plat', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await mountPanel()
    await find('recipe-qty-i1').setValue('0.9')

    await find('recipe-dish-d2').trigger('click')

    expect(confirm).toHaveBeenCalledTimes(1)
    expect(find('recipe-dish-d1').attributes('aria-pressed')).toBe('true')
    expect(find('recipe-qty-i1').element.value).toBe('0.9')

    confirm.mockReturnValue(true)
    await find('recipe-dish-d2').trigger('click')

    expect(find('recipe-dish-d2').attributes('aria-pressed')).toBe('true')
    expect(find('recipe-no-lines').exists()).toBe(true)
  })

  it('change de plat sans confirmation quand rien n’a été modifié', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await mountPanel()

    await find('recipe-dish-d3').trigger('click')

    expect(confirm).not.toHaveBeenCalled()
    expect(find('recipe-dish-d3').attributes('aria-pressed')).toBe('true')
  })

  it('si le serveur refuse, la saisie est conservée pour être corrigée', async () => {
    api.put.mockRejectedValueOnce({ response: { status: 422 } })
    await mountPanel()

    await find('recipe-qty-i1').setValue('0.5')
    await find('recipe-save').trigger('click')
    await flushPromises()

    expect(toast.success).not.toHaveBeenCalled()
    expect(find('recipe-dirty').exists()).toBe(true)
    expect(find('recipe-qty-i1').element.value).toBe('0.5')
  })

  it('cherche un plat par son nom ou sa description, et filtre par catégorie', async () => {
    await mountPanel()
    const visible = () => ['d1', 'd2', 'd3'].filter((id) => find(`recipe-dish-${id}`).exists())

    await find('recipe-search').setValue('allo')
    expect(visible()).toEqual(['d2'])

    await find('recipe-search').setValue('banane')
    expect(visible()).toEqual(['d2'])

    await find('recipe-search').setValue('')
    await find('recipe-category').setValue('c2')
    expect(visible()).toEqual(['d3'])
  })

  it('sans ingrédient, invite à en créer d’abord', async () => {
    ingredients = []
    await mountPanel()

    expect(find('recipe-no-ingredients').exists()).toBe(true)
    expect(find('recipe-add-button').exists()).toBe(false)
  })

  it('menu inaccessible : message d’erreur', async () => {
    menuFails = true
    await mountPanel()

    expect(find('recipes-menu-error').exists()).toBe(true)
    expect(find('recipe-empty').exists()).toBe(true)
  })

  it('s’ouvre depuis l’onglet « Gestion des recettes » de l’écran Stock', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().user = { id: 'u1', name: 'Awa', role: 'admin' }
    wrapper = mount(Stock, { global: { plugins: [pinia] } })
    await flushPromises()

    expect(find('recipes-panel').exists()).toBe(false)

    await find('tab-recipes').trigger('click')
    await flushPromises()

    expect(find('recipes-panel').exists()).toBe(true)
    expect(find('recipe-dish-d1').exists()).toBe(true)

    await find('tab-dashboard').trigger('click')

    expect(find('recipes-panel').exists()).toBe(false)
  })
})
