import { describe, it, expect } from 'vitest'
import { cashSessionTarget } from '@/utils/cashDisplay'

const register = (id, ownerId) => ({
  id,
  name: `Caisse ${id}`,
  open_session: ownerId ? { id: `s-${id}`, code: `SC-${id}`, opened_by: { id: ownerId, name: ownerId } } : null,
})

describe('encaissement : la caissière utilise sa propre session', () => {
  it("sans l'option, la session unique d'une collègue reste acceptée", () => {
    const target = cashSessionTarget([register('1', 'awa')], 'fatou', true)
    expect(target.blocked).toBe(false)
    expect(target.state).toBe('ok')
  })

  it("avec l'option, la session d'une collègue ne suffit pas", () => {
    const target = cashSessionTarget([register('1', 'awa')], 'fatou', true, true)
    expect(target.blocked).toBe(true)
    expect(target.state).toBe('none')
    expect(target.message).toContain('votre propre session')
  })

  it("avec l'option, sa propre session est acceptée", () => {
    const target = cashSessionTarget([register('1', 'awa'), register('2', 'fatou')], 'fatou', true, true)
    expect(target.blocked).toBe(false)
    expect(target.label).toContain('SC-2')
  })

  it("avec l'option mais sans exigence du restaurant, rien n'est bloqué", () => {
    expect(cashSessionTarget([register('1', 'awa')], 'fatou', false, true).blocked).toBe(false)
    expect(cashSessionTarget([register('1', 'awa')], 'fatou', null, true).blocked).toBe(false)
  })

  it("avec l'option et aucune session ouverte, le message habituel s'applique", () => {
    const target = cashSessionTarget([register('1', null)], 'fatou', true, true)
    expect(target.blocked).toBe(true)
    expect(target.message).not.toBe('')
    expect(target.message).not.toContain('votre propre session')
  })
})
