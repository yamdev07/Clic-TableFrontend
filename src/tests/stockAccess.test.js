import { describe, it, expect, vi, beforeEach } from 'vitest'
import { RouterLinkStub, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Sidebar from '@/components/Sidebar.vue'
import { useAuthStore } from '@/stores/auth'
import { authGuard } from '@/router/guard'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: {} }),
    post: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

const storeFor = (role) => {
  localStorage.setItem('token', 'tok')
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useAuthStore()
  store.user = { id: 'u1', name: 'Test User', role }
  return { pinia, store }
}

describe('Espace Stock : accès selon le rôle', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('seuls l’administrateur et le gérant y ont accès', () => {
    for (const role of ['admin', 'manager']) {
      expect(storeFor(role).store.canAccess('Stock'), role).toBe(true)
    }
    for (const role of ['waiter', 'kitchen', 'cashier', 'super_admin']) {
      expect(storeFor(role).store.canAccess('Stock'), role).toBe(false)
    }
  })

  it('la garde de navigation renvoie les autres rôles vers leur accueil', async () => {
    const to = { name: 'Stock', meta: { requiresAuth: true } }

    expect(await authGuard(to, storeFor('admin').store)).toBe(true)
    expect(await authGuard(to, storeFor('manager').store)).toBe(true)
    expect(await authGuard(to, storeFor('waiter').store)).toBe('/orders')
    expect(await authGuard(to, storeFor('kitchen').store)).toBe('/kitchen')
    expect(await authGuard(to, storeFor('cashier').store)).toBe('/payments')
  })

  it('le lien « Espace Stock » n’apparaît que pour l’administrateur et le gérant', () => {
    const labelsFor = (role) => {
      const { pinia } = storeFor(role)
      const wrapper = mount(Sidebar, { global: { plugins: [pinia], stubs: { 'router-link': RouterLinkStub } } })
      const labels = wrapper.findAll('.nav-label').map((node) => node.text())
      wrapper.unmount()
      return labels
    }

    expect(labelsFor('admin')).toContain('Espace Stock')
    expect(labelsFor('manager')).toContain('Espace Stock')
    expect(labelsFor('waiter')).not.toContain('Espace Stock')
    expect(labelsFor('cashier')).not.toContain('Espace Stock')
    expect(labelsFor('kitchen')).not.toContain('Espace Stock')
  })
})
