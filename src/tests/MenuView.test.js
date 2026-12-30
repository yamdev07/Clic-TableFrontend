import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}))

import api from '@/services/api'
import Menu from '@/views/Menu.vue'
import MenuItemCard from '@/components/menu/MenuItemCard.vue'
import OutOfStockModal from '@/components/menu/OutOfStockModal.vue'
import ItemFormModal from '@/components/menu/ItemFormModal.vue'
import { useAuthStore } from '@/stores/auth'

const makeItem = (id, name, extra = {}) => ({
  id,
  name,
  description: null,
  price: 3000,
  image_url: null,
  is_available: true,
  orders_count: 100,
  out_of_stock_at: null,
  out_of_stock_reason: null,
  out_of_stock_by: null,
  ...extra,
})

const makeMenu = () => [
  {
    id: 'c1',
    name: 'Entrées',
    menu_items: [
      makeItem('p1', 'Beignets de Poisson', {
        category_id: 'c1',
        description: 'Beignets croustillants de mérou',
      }),
      makeItem('p2', 'Pastels au Thon', { category_id: 'c1' }),
    ],
  },
  {
    id: 'c2',
    name: 'Plats Principaux',
    menu_items: [
      makeItem('p3', 'Attiéké Garba', {
        category_id: 'c2',
        is_available: false,
        out_of_stock_at: '2026-11-23T10:20:00.000000Z',
        out_of_stock_reason: 'Rupture de thon frais',
        out_of_stock_by: { id: 'u1', name: 'Kouassi Diallo' },
      }),
      makeItem('p4', 'Plat masqué', { category_id: 'c2', is_available: false }),
    ],
  },
]

const deferred = () => {
  let resolve
  const promise = new Promise((res) => {
    resolve = res
  })
  return { promise, resolve }
}

const mounted = []

async function mountMenu(role = 'manager') {
  const auth = useAuthStore()
  auth.user = { role, name: 'Awa Koffi' }
  const wrapper = mount(Menu)
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

function unmount(wrapper) {
  wrapper.unmount()
  mounted.splice(mounted.indexOf(wrapper), 1)
}

const cards = (wrapper) => wrapper.findAllComponents(MenuItemCard)
const shownNames = (wrapper) => cards(wrapper).map((card) => card.props('item').name)
const buttonByText = (wrapper, text) =>
  wrapper.findAll('button').find((button) => button.text() === text)
const cardButton = (card, text) =>
  card.findAll('button').find((button) => button.text().includes(text))

const ALL_NAMES = ['Beignets de Poisson', 'Pastels au Thon', 'Attiéké Garba', 'Plat masqué']

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
  localStorage.clear()
    // Sans espace pour les tests existants ; le menu pour le reste
  api.get.mockImplementation((url) =>
    Promise.resolve({ data: url === '/menu-spaces' ? [] : makeMenu() }),
  )
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Menu : chargement', () => {
  it('charge le menu au démarrage et affiche un plat par carte', async () => {
    const wrapper = await mountMenu()

     expect(api.get).toHaveBeenCalledTimes(2)
    expect(api.get).toHaveBeenCalledWith('/menu-spaces')
    expect(api.get).toHaveBeenCalledWith('/menu')
    expect(shownNames(wrapper)).toEqual(ALL_NAMES)
  })

  it('affiche un état de chargement pendant le premier chargement seulement', async () => {
    const first = deferred()
    api.get.mockReturnValueOnce(first.promise)
    const auth = useAuthStore()
    auth.user = { role: 'manager', name: 'Awa Koffi' }
    const wrapper = mount(Menu)
    mounted.push(wrapper)
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true)

    first.resolve({ data: makeMenu() })
    await flushPromises()
    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(false)
  })
})

describe('Menu : titre selon le rôle', () => {
  it('affiche le titre et le badge de chaque rôle', async () => {
    const badges = {
      admin: 'Gestion & Réapprovisionnement',
      manager: 'Gestion & Réapprovisionnement',
      kitchen: 'Cuisine · Consultation & Signalement rupture',
      waiter: 'Consultation seule (Serveur)',
      cashier: 'Consultation seule (Caisse)',
    }

    for (const [role, badge] of Object.entries(badges)) {
      const wrapper = await mountMenu(role)
      expect(wrapper.find('h1').text(), `rôle ${role}`).toBe('Menu')
      expect(wrapper.text(), `rôle ${role}`).toContain(badge)
      unmount(wrapper)
    }
  })

  it('transmet le mode aux cartes selon le rôle', async () => {
    const modes = { admin: 'manage', manager: 'manage', kitchen: 'report', waiter: 'view', cashier: 'view' }

    for (const [role, mode] of Object.entries(modes)) {
      const wrapper = await mountMenu(role)
      expect(cards(wrapper)[0].props('mode'), `rôle ${role}`).toBe(mode)
      unmount(wrapper)
    }
  })
})

describe('Menu : catégories, recherche et filtre', () => {
  it('filtre par catégorie avec les onglets', async () => {
    const wrapper = await mountMenu()

    expect(buttonByText(wrapper, 'Tous (4)').attributes('aria-pressed')).toBe('true')
    expect(buttonByText(wrapper, 'Entrées')).toBeTruthy()

    await buttonByText(wrapper, 'Plats Principaux').trigger('click')
    expect(shownNames(wrapper)).toEqual(['Attiéké Garba', 'Plat masqué'])
    expect(buttonByText(wrapper, 'Plats Principaux').attributes('aria-pressed')).toBe('true')
    expect(buttonByText(wrapper, 'Tous (4)').attributes('aria-pressed')).toBe('false')

    await buttonByText(wrapper, 'Tous (4)').trigger('click')
    expect(shownNames(wrapper)).toEqual(ALL_NAMES)
  })

  it('cherche dans le nom et la description, sans tenir compte des majuscules ni des accents', async () => {
    const wrapper = await mountMenu()
    const input = wrapper.find('input[type="search"]')

    await input.setValue('pastel')
    expect(shownNames(wrapper)).toEqual(['Pastels au Thon'])

    await input.setValue('MEROU')
    expect(shownNames(wrapper)).toEqual(['Beignets de Poisson'])
  })

  it('filtre par disponibilité : un plat masqué ne se voit que sous « Tous »', async () => {
    const wrapper = await mountMenu()

    await buttonByText(wrapper, 'Disponibles').trigger('click')
    expect(shownNames(wrapper)).toEqual(['Beignets de Poisson', 'Pastels au Thon'])

    await buttonByText(wrapper, 'Épuisés').trigger('click')
    expect(shownNames(wrapper)).toEqual(['Attiéké Garba'])

    await buttonByText(wrapper, 'Tous').trigger('click')
    expect(shownNames(wrapper)).toEqual(ALL_NAMES)
  })

  it("affiche un message quand aucun plat ne correspond", async () => {
    const wrapper = await mountMenu()
    await wrapper.find('input[type="search"]').setValue('zzz')

    expect(shownNames(wrapper)).toEqual([])
    expect(wrapper.text()).toContain('Aucun plat trouvé')
  })

  it("donne à chaque carte le nom de sa catégorie et l'heure courante", async () => {
    const wrapper = await mountMenu()

    expect(cards(wrapper)[0].props('categoryName')).toBe('Entrées')
    expect(cards(wrapper)[2].props('categoryName')).toBe('Plats Principaux')
    expect(typeof cards(wrapper)[0].props('now')).toBe('number')
  })
})

describe("Menu : création d'un plat", () => {
  it('le bouton « Nouveau plat » est réservé au gérant et à l\'administrateur', async () => {
    for (const role of ['admin', 'manager']) {
      const wrapper = await mountMenu(role)
      expect(buttonByText(wrapper, 'Nouveau plat'), `rôle ${role}`).toBeTruthy()
      unmount(wrapper)
    }
    for (const role of ['kitchen', 'waiter', 'cashier']) {
      const wrapper = await mountMenu(role)
      expect(buttonByText(wrapper, 'Nouveau plat'), `rôle ${role}`).toBeUndefined()
      unmount(wrapper)
    }
  })

  it('ouvre le formulaire avec les catégories du menu', async () => {
    const wrapper = await mountMenu('manager')
    expect(wrapper.findComponent(ItemFormModal).exists()).toBe(false)

    await buttonByText(wrapper, 'Nouveau plat').trigger('click')
    expect(wrapper.findComponent(ItemFormModal).props('categories')).toEqual([
      { id: 'c1', name: 'Entrées' },
      { id: 'c2', name: 'Plats Principaux' },
    ])
  })

  it('envoie le plat au backend, ferme le formulaire et recharge le menu', async () => {
    const wrapper = await mountMenu('manager')
    await buttonByText(wrapper, 'Nouveau plat').trigger('click')
    api.post.mockResolvedValueOnce({ data: { id: 'p9' } })
    api.get.mockClear()

    wrapper.findComponent(ItemFormModal).vm.$emit('confirm', {
      name: 'Eau',
      description: '',
      price: 500,
      category_id: 'c1',
      preparation_time: null,
      image: null,
    })
    await flushPromises()

    const [url, body] = api.post.mock.calls[0]
    expect(url).toBe('/menu')
    expect(body.get('name')).toBe('Eau')
    expect(body.get('price')).toBe('500')
    expect(body.get('category_id')).toBe('c1')
    expect(wrapper.findComponent(ItemFormModal).exists()).toBe(false)
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('garde le formulaire ouvert si le backend refuse le plat', async () => {
    const wrapper = await mountMenu('manager')
    await buttonByText(wrapper, 'Nouveau plat').trigger('click')
    api.post.mockRejectedValueOnce(new Error('422'))
    api.get.mockClear()

    wrapper.findComponent(ItemFormModal).vm.$emit('confirm', {
      name: 'Eau',
      description: '',
      price: 500,
      category_id: 'c1',
      preparation_time: null,
      image: null,
    })
    await flushPromises()

    expect(wrapper.findComponent(ItemFormModal).exists()).toBe(true)
    expect(api.get).not.toHaveBeenCalled()
  })

  it('annuler ferme le formulaire sans rien envoyer', async () => {
    const wrapper = await mountMenu('manager')
    await buttonByText(wrapper, 'Nouveau plat').trigger('click')

    wrapper.findComponent(ItemFormModal).vm.$emit('cancel')
    await flushPromises()

    expect(wrapper.findComponent(ItemFormModal).exists()).toBe(false)
    expect(api.post).not.toHaveBeenCalled()
  })
})

describe('Menu : ruptures et remise en vente', () => {
  it("le gérant déclare une rupture avec un motif depuis l'interrupteur", async () => {
    const wrapper = await mountMenu('manager')
    await cards(wrapper)[0].find('button[role="switch"]').trigger('click')

    const modal = wrapper.findComponent(OutOfStockModal)
    expect(modal.exists()).toBe(true)
    expect(modal.props('item').id).toBe('p1')
    expect(modal.props('categoryName')).toBe('Entrées')
    expect(modal.props('authorName')).toBe('Awa Koffi')
    expect(modal.props('authorRole')).toBe('Gérant')

    api.patch.mockResolvedValueOnce({ data: {} })
    api.get.mockClear()
    modal.vm.$emit('confirm', 'Stock journalier terminé')
    await flushPromises()

    expect(api.patch).toHaveBeenCalledWith('/menu/p1/out-of-stock', {
      reason: 'Stock journalier terminé',
    })
    expect(wrapper.findComponent(OutOfStockModal).exists()).toBe(false)
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('annuler la fenêtre de rupture ne déclare rien', async () => {
    const wrapper = await mountMenu('manager')
    await cards(wrapper)[0].find('button[role="switch"]').trigger('click')

    wrapper.findComponent(OutOfStockModal).vm.$emit('cancel')
    await flushPromises()

    expect(wrapper.findComponent(OutOfStockModal).exists()).toBe(false)
    expect(api.patch).not.toHaveBeenCalled()
  })

  it('le cuisinier signale une rupture avec son nom et son rôle', async () => {
    const wrapper = await mountMenu('kitchen')
    await cardButton(cards(wrapper)[0], 'Signaler une rupture').trigger('click')

    const modal = wrapper.findComponent(OutOfStockModal)
    expect(modal.exists()).toBe(true)
    expect(modal.props('authorRole')).toBe('Cuisinier')
    expect(modal.text()).toContain('Awa Koffi (Cuisinier)')
  })

  it('le gérant remet un plat en vente', async () => {
    const wrapper = await mountMenu('manager')
    api.patch.mockResolvedValueOnce({ data: {} })

    await cardButton(cards(wrapper)[2], 'Réapprovisionner').trigger('click')
    await flushPromises()

    expect(api.patch).toHaveBeenCalledWith('/menu/p3/in-stock')
  })
})

describe("Menu : suppression d'un plat", () => {
  it('supprime le plat après confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const wrapper = await mountMenu('manager')
    api.delete.mockResolvedValueOnce({})

    await cards(wrapper)[0].find('button[aria-label="Supprimer"]').trigger('click')
    await flushPromises()

    expect(confirm).toHaveBeenCalledTimes(1)
    expect(confirm.mock.calls[0][0]).toContain('Beignets de Poisson')
    expect(api.delete).toHaveBeenCalledWith('/menu/p1')
  })

  it('ne supprime rien si on refuse la confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const wrapper = await mountMenu('manager')

    await cards(wrapper)[0].find('button[aria-label="Supprimer"]').trigger('click')
    await flushPromises()

    expect(api.delete).not.toHaveBeenCalled()
  })
})

describe('Menu : rechargement automatique', () => {
  it("recharge le menu toutes les 30 secondes et s'arrête quand on quitte l'écran", async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const wrapper = await mountMenu('manager')
    api.get.mockClear()

    vi.advanceTimersByTime(30000)
    await flushPromises()
    expect(api.get).toHaveBeenCalledTimes(1)

    unmount(wrapper)
    api.get.mockClear()
    vi.advanceTimersByTime(60000)
    await flushPromises()
    expect(api.get).not.toHaveBeenCalled()
  })
})

describe('Menu : espaces', () => {
  it('montre les plats de l’espace choisi et masque les catégories vides', async () => {
    const spaces = [
      { id: 's1', name: 'Restaurant', type: 'restaurant' },
      { id: 's2', name: 'Bar', type: 'bar' },
    ]
    const category = (id, name, space, items) => ({
      id,
      name,
      menu_space_id: space,
      menu_items: items.map(([itemId, itemName]) => makeItem(itemId, itemName, { category_id: id })),
    })
    const menu = [
      category('c1', 'Entrées', 's1', [['p1', 'Salade']]),
      category('c2', 'Desserts', 's1', []),
      category('c3', 'Bières', 's2', [['p2', 'Béninoise']]),
    ]
    api.get.mockImplementation((url) =>
      Promise.resolve({ data: url === '/menu-spaces' ? spaces : menu }),
    )

    const wrapper = await mountMenu()

    expect(shownNames(wrapper)).toEqual(['Salade'])
    expect(buttonByText(wrapper, 'Entrées')).toBeTruthy()
    expect(buttonByText(wrapper, 'Desserts')).toBeUndefined()
    expect(buttonByText(wrapper, 'Bières')).toBeUndefined()

    await wrapper.findAll('button.spb-tab')[1].trigger('click')

    expect(shownNames(wrapper)).toEqual(['Béninoise'])
    expect(buttonByText(wrapper, 'Bières')).toBeTruthy()
    expect(buttonByText(wrapper, 'Entrées')).toBeUndefined()
  })
})
