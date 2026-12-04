import { describe, it, expect, vi } from 'vitest'
import { RouterLinkStub, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Sidebar from '@/components/Sidebar.vue'
import { useAuthStore } from '@/stores/auth'

vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: {} }),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

const labelsFor = (role) => {
  const pinia = createPinia()
  setActivePinia(pinia)
  useAuthStore().user = { id: 'u1', name: 'Test User', role }
  const wrapper = mount(Sidebar, { global: { plugins: [pinia], stubs: { 'router-link': RouterLinkStub } } })
  const labels = wrapper.findAll('.nav-label').map((node) => node.text())
  wrapper.unmount()
  return labels
}

describe('barre latérale : liens visibles selon le rôle', () => {
  it('l’administrateur voit tout, journal compris', () => {
    const labels = labelsFor('admin')

    expect(labels).toEqual(
      expect.arrayContaining([
        'Tableau de bord', 'Gestion commandes', 'Plan des tables', 'Commandes', 'Écran Cuisine',
        'Menu', 'Paiements & Caisse', 'Journal d’activité', 'Personnel & Rôles', 'Mon restaurant',
      ]),
    )
  })

  it('le gérant voit la prise de commande et le journal', () => {
    const labels = labelsFor('manager')

    expect(labels).toContain('Gestion commandes')
    expect(labels).toContain('Journal d’activité')
  })

  it('le serveur prend les commandes, sans caisse ni journal', () => {
    const labels = labelsFor('waiter')

    expect(labels).toContain('Gestion commandes')
    expect(labels).toContain('Commandes')
    expect(labels).not.toContain('Paiements & Caisse')
    expect(labels).not.toContain('Journal d’activité')
  })

  it('le caissier consulte les commandes sans lien de prise de commande', () => {
    const labels = labelsFor('cashier')

    expect(labels).not.toContain('Gestion commandes')
    expect(labels).toContain('Commandes')
    expect(labels).toContain('Paiements & Caisse')
    expect(labels).not.toContain('Journal d’activité')
  })

  it('le cuisinier ne voit que la cuisine et le menu', () => {
    expect(labelsFor('kitchen')).toEqual(['Écran Cuisine', 'Menu'])
  })
})
