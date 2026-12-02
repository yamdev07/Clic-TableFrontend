import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import RestaurantSettings from '@/views/RestaurantSettings.vue'
import { useAuthStore } from '@/stores/auth'
import { initTheme } from '@/composables/useTheme'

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

vi.mock('@/composables/useNotif', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import api from '@/services/api'
import { toast } from '@/composables/useNotif'

const restaurant = {
  id: 'r1',
  name: 'Chez Awa',
  email: 'contact@chezawa.ci',
  phone: '+22997001122',
  address: 'Akpakpa, Cotonou',
  currency: 'XOF',
}
const settings = {
  name: 'Chez Awa',
  ifu: '0201810034567',
  rccm: 'CI-ABJ-2022-B-12345',
  phone: '+22997001122',
  address: 'Akpakpa, Cotonou',
  settings: { tax_enabled: true, service_charge_enabled: true },
}

const find = (wrapper, name) => wrapper.find(`[data-test="${name}"]`)

const mountView = async () => {
  const pinia = createPinia()
  setActivePinia(pinia)
  useAuthStore().user = { id: 'u1', name: 'Awa Koffi', role: 'admin' }
  const wrapper = mount(RestaurantSettings, { global: { plugins: [pinia] } })
  await flushPromises()
  return wrapper
}

describe('écran Mon restaurant', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    initTheme()
    api.get.mockImplementation((url) => {
      if (url === '/restaurant') return Promise.resolve({ data: restaurant })
      if (url === '/restaurant/settings') return Promise.resolve({ data: settings })
      return Promise.resolve({ data: {} })
    })
    api.put.mockResolvedValue({ data: restaurant })
    api.patch.mockResolvedValue({ data: settings })
  })

  afterEach(() => {
    document.documentElement.removeAttribute('data-theme')
  })

  it('charge l’identité et les paramètres fiscaux', async () => {
    const wrapper = await mountView()

    expect(find(wrapper, 'role-badge').text()).toBe('Administrateur · Accès complet')
    expect(find(wrapper, 'r-name').element.value).toBe('Chez Awa')
    expect(find(wrapper, 'r-email').element.value).toBe('contact@chezawa.ci')
    expect(find(wrapper, 'ifu').element.value).toBe('0201810034567')
    expect(find(wrapper, 'ifu-counter').text()).toBe('13/30')
    expect(find(wrapper, 'rccm-counter').text()).toBe('19/30')
  })

  it('affiche l’aperçu de l’en-tête de facture', async () => {
    const wrapper = await mountView()

    expect(find(wrapper, 'preview-name').text()).toBe('Chez Awa')
    expect(find(wrapper, 'preview-address').text()).toBe('Akpakpa, Cotonou')
    expect(find(wrapper, 'preview-contact').text()).toBe('Tél : +22997001122 · contact@chezawa.ci')
    expect(find(wrapper, 'preview-legal').text()).toBe('IFU : 0201810034567 · RCCM : CI-ABJ-2022-B-12345')

    await find(wrapper, 'r-name').setValue('Chez Awa Bar')
    expect(find(wrapper, 'preview-name').text()).toBe('Chez Awa Bar')
  })

  it('enregistre l’identité', async () => {
    const wrapper = await mountView()

    await find(wrapper, 'r-phone').setValue('  ')
    await find(wrapper, 'identity-form').trigger('submit')
    await flushPromises()

    expect(api.put).toHaveBeenCalledWith('/restaurant', {
      name: 'Chez Awa',
      email: 'contact@chezawa.ci',
      phone: null,
      address: 'Akpakpa, Cotonou',
    })
    expect(toast.success).toHaveBeenCalledWith('Informations enregistrées')
  })

  it('n’envoie pas l’identité deux fois pendant l’enregistrement', async () => {
    const wrapper = await mountView()
    let release
    api.put.mockReturnValueOnce(new Promise((resolve) => { release = resolve }))

    await find(wrapper, 'identity-form').trigger('submit')
    await find(wrapper, 'identity-form').trigger('submit')

    expect(api.put).toHaveBeenCalledTimes(1)
    release({ data: restaurant })
    await flushPromises()
  })

  it('la simulation suit les interrupteurs', async () => {
    const wrapper = await mountView()

    expect(find(wrapper, 'sim-subtotal').text()).toBe('10 000 F CFA')
    expect(find(wrapper, 'sim-tax').text()).toBe('+ 1 800 F CFA')
    expect(find(wrapper, 'sim-service').text()).toBe('+ 500 F CFA')
    expect(find(wrapper, 'sim-total').text()).toBe('12 300 F CFA')
    expect(find(wrapper, 'tax-status').text()).toBe('Activée (18 %)')

    await find(wrapper, 'switch-tax').trigger('click')

    expect(find(wrapper, 'tax-status').text()).toBe('Désactivée (0 %)')
    expect(find(wrapper, 'sim-tax').text()).toBe('0 F CFA (Désactivée)')
    expect(find(wrapper, 'sim-total').text()).toBe('10 500 F CFA')
  })

  it('un préréglage règle les deux interrupteurs', async () => {
    const wrapper = await mountView()

    await find(wrapper, 'preset-takeaway').trigger('click')

    expect(find(wrapper, 'sim-total').text()).toBe('10 000 F CFA')
    expect(find(wrapper, 'service-status').text()).toBe('Désactivé (0 %)')
    expect(find(wrapper, 'preset-takeaway').classes()).toContain('active')

    await find(wrapper, 'preset-benin').trigger('click')
    expect(find(wrapper, 'sim-total').text()).toBe('12 300 F CFA')
  })

  it('enregistre les paramètres fiscaux avec les noms du backend', async () => {
    const wrapper = await mountView()

    await find(wrapper, 'preset-no-vat').trigger('click')
    await find(wrapper, 'save-fiscal').trigger('click')
    await flushPromises()

    expect(api.patch).toHaveBeenCalledWith('/restaurant/settings', {
      ifu: '0201810034567',
      rccm: 'CI-ABJ-2022-B-12345',
      tax_enabled: false,
      service_charge_enabled: true,
    })
    expect(toast.success).toHaveBeenCalledWith('Paramètres fiscaux enregistrés')
  })

  it('le choix du mode sombre est appliqué à l’application', async () => {
    const wrapper = await mountView()

    await find(wrapper, 'theme-dark').trigger('click')

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(find(wrapper, 'theme-dark').classes()).toContain('active')

    await find(wrapper, 'theme-light').trigger('click')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })
})
