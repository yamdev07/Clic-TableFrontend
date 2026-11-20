import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { authGuard } from '@/router/guard'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}))

import api from '@/services/api'

const route = (name, meta = { requiresAuth: true }) => ({ name, meta })

// Store avec une session déjà enregistrée dans le navigateur (cas d'un rechargement de page)
function storeWithToken() {
  localStorage.setItem('token', 'tok')
  return useAuthStore()
}

describe('authGuard', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.resetAllMocks()
  })

  it('sans session : une page protégée renvoie vers /login, sans requête', async () => {
    const store = useAuthStore()

    expect(await authGuard(route('Kitchen'), store)).toBe('/login')
    expect(api.get).not.toHaveBeenCalled()
  })

  it('au rechargement : charge le profil avant de vérifier le rôle', async () => {
    const store = storeWithToken()
    api.get.mockResolvedValueOnce({ data: { id: '1', role: 'waiter', restaurant_id: 'r1' } })

    // Un serveur n'a pas accès à la cuisine : il est renvoyé vers son accueil
    expect(await authGuard(route('Kitchen'), store)).toBe('/waiter')
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(api.get).toHaveBeenCalledWith('/me')
  })

  it('au rechargement : un cuisinier entre dans la cuisine et son profil est chargé', async () => {
    const store = storeWithToken()
    api.get.mockResolvedValueOnce({ data: { id: '2', role: 'kitchen', restaurant_id: 'r1' } })

    expect(await authGuard(route('Kitchen'), store)).toBe(true)
    expect(store.user.restaurant_id).toBe('r1')
  })

  it('profil déjà chargé : aucune nouvelle requête', async () => {
    const store = storeWithToken()
    store.user = { role: 'kitchen', restaurant_id: 'r1' }

    expect(await authGuard(route('Kitchen'), store)).toBe(true)
    expect(api.get).not.toHaveBeenCalled()
  })

  it('une page réservée aux invités renvoie un utilisateur connecté vers son accueil', async () => {
    const store = storeWithToken()
    store.user = { role: 'kitchen', restaurant_id: 'r1' }

    expect(await authGuard(route('Login', { requiresGuest: true }), store)).toBe('/kitchen')
  })

  it('jeton refusé (401) : déconnexion et retour vers /login', async () => {
    const store = storeWithToken()
    api.get.mockRejectedValueOnce({ response: { status: 401 } })

    expect(await authGuard(route('Kitchen'), store)).toBe('/login')
    expect(store.token).toBeNull()
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('coupure réseau : la session est conservée et la navigation continue', async () => {
    const store = storeWithToken()
    api.get.mockRejectedValueOnce(new Error('réseau'))

    expect(await authGuard(route('Kitchen'), store)).toBe(true)
    expect(store.token).toBe('tok')
    expect(store.user).toBeNull()
  })
})

describe('fetchMe', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.resetAllMocks()
  })

  it('remplit le profil et le renvoie', async () => {
    const store = storeWithToken()
    api.get.mockResolvedValueOnce({ data: { id: '1', role: 'admin' } })

    const data = await store.fetchMe()

    expect(data.role).toBe('admin')
    expect(store.user.role).toBe('admin')
  })

  it('401 : déconnecte', async () => {
    const store = storeWithToken()
    api.get.mockRejectedValueOnce({ response: { status: 401 } })

    expect(await store.fetchMe()).toBeNull()
    expect(store.token).toBeNull()
  })

  it('erreur serveur (500) : renvoie null mais garde la session', async () => {
    const store = storeWithToken()
    api.get.mockRejectedValueOnce({ response: { status: 500 } })

    expect(await store.fetchMe()).toBeNull()
    expect(store.token).toBe('tok')
  })
})
