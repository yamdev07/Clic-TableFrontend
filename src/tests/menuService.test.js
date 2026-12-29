import { describe, it, expect, vi, beforeEach } from 'vitest'
import { menuService } from '@/services/menuService'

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

describe('menuService', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('fetchMenu lit GET /menu et renvoie les catégories', async () => {
    api.get.mockResolvedValueOnce({ data: [{ id: 'c1', name: 'Entrées', menu_items: [] }] })
    const categories = await menuService.fetchMenu()
    expect(api.get).toHaveBeenCalledWith('/menu')
    expect(categories).toHaveLength(1)
  })

  it('createItem envoie un formulaire multipart avec le fichier image', async () => {
    api.post.mockResolvedValueOnce({ data: { id: 'p1' } })
    const image = new File(['x'], 'plat.png', { type: 'image/png' })

    await menuService.createItem({
      name: 'Poisson braisé',
      description: 'Sauce tomate',
      price: 4500,
      category_id: 'c1',
      preparation_time: 20,
      image,
    })

    const [url, body, config] = api.post.mock.calls[0]
    expect(url).toBe('/menu')
    expect(body).toBeInstanceOf(FormData)
    expect(body.get('name')).toBe('Poisson braisé')
    expect(body.get('price')).toBe('4500')
    expect(body.get('category_id')).toBe('c1')
    expect(body.get('image').name).toBe('plat.png')
    expect(config.headers['Content-Type']).toBe('multipart/form-data')
  })

  it("createItem n'envoie pas les champs vides ni l'image absente", async () => {
    api.post.mockResolvedValueOnce({ data: { id: 'p2' } })

    await menuService.createItem({
      name: 'Eau',
      description: '',
      price: 500,
      category_id: null,
      preparation_time: null,
      image: null,
    })

    const body = api.post.mock.calls[0][1]
    expect(body.get('name')).toBe('Eau')
    expect(body.has('description')).toBe(false)
    expect(body.has('category_id')).toBe(false)
    expect(body.has('preparation_time')).toBe(false)
    expect(body.has('image')).toBe(false)
  })

  it('updateItem envoie PUT /menu/{id} en JSON', async () => {
    api.put.mockResolvedValueOnce({ data: { id: 'p1' } })
    await menuService.updateItem('p1', { name: 'Nouveau nom', price: 1000 })
    expect(api.put).toHaveBeenCalledWith('/menu/p1', { name: 'Nouveau nom', price: 1000 })
  })

    it('updateItem avec une image envoie un POST multipart avec _method=PUT', async () => {
    api.post.mockResolvedValueOnce({ data: { id: 'p1' } })
    const image = new File(['x'], 'neuf.png', { type: 'image/png' })

    await menuService.updateItem('p1', { name: 'Plat', description: '', image })

    const [url, body] = api.post.mock.calls[0]
    expect(url).toBe('/menu/p1')
    expect(body.get('_method')).toBe('PUT')
    expect(body.get('description')).toBe('')
    expect(body.get('image').name).toBe('neuf.png')
    expect(api.put).not.toHaveBeenCalled()
  })

  it("updateItem n'envoie pas une image ou un temps de préparation absents", async () => {
    api.put.mockResolvedValueOnce({ data: { id: 'p1' } })
    await menuService.updateItem('p1', { name: 'Plat', preparation_time: null, image: null })
    expect(api.put).toHaveBeenCalledWith('/menu/p1', { name: 'Plat' })
  })
  it('deleteItem envoie DELETE /menu/{id}', async () => {
    api.delete.mockResolvedValueOnce({})
    await menuService.deleteItem('p1')
    expect(api.delete).toHaveBeenCalledWith('/menu/p1')
  })

  it('declareOutOfStock envoie le motif sur /out-of-stock', async () => {
    api.patch.mockResolvedValueOnce({ data: { id: 'p1' } })
    await menuService.declareOutOfStock('p1', 'Stock journalier terminé')
    expect(api.patch).toHaveBeenCalledWith('/menu/p1/out-of-stock', {
      reason: 'Stock journalier terminé',
    })
  })

  it('restock appelle /in-stock', async () => {
    api.patch.mockResolvedValueOnce({ data: { id: 'p1' } })
    await menuService.restock('p1')
    expect(api.patch).toHaveBeenCalledWith('/menu/p1/in-stock')
  })
  describe('menuService : suppléments', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('fetchSupplements lit GET /supplements et renvoie la liste', async () => {
    api.get.mockResolvedValueOnce({ data: { data: [{ id: 's1' }] } })
    const list = await menuService.fetchSupplements()
    expect(api.get).toHaveBeenCalledWith('/supplements')
    expect(list).toEqual([{ id: 's1' }])
  })

  it('createSupplement envoie le nom et le prix en JSON', async () => {
    api.post.mockResolvedValueOnce({ data: { id: 's2' } })
    await menuService.createSupplement({ name: 'Sauce verte', price_delta: 500 })
    expect(api.post).toHaveBeenCalledWith('/supplements', { name: 'Sauce verte', price_delta: 500 })
  })

  it('deleteSupplement envoie DELETE /supplements/{id}', async () => {
    api.delete.mockResolvedValueOnce({})
    await menuService.deleteSupplement('s1')
    expect(api.delete).toHaveBeenCalledWith('/supplements/s1')
  })
})
})
