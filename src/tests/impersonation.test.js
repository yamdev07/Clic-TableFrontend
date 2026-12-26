import { describe, it, expect } from 'vitest'
import { current, start, stop } from '@/utils/impersonation'

describe('impersonation', () => {
  it('remplace le jeton puis le rétablit', () => {
    localStorage.setItem('token', 'plateforme')
    start({ token: 'visite', restaurant: { name: 'Chez Awa' } }, 'Sous-Admin')
    expect(localStorage.getItem('token')).toBe('visite')
    expect(current()).toEqual({ name: 'Chez Awa', role: 'Sous-Admin' })

    stop()
    expect(localStorage.getItem('token')).toBe('plateforme')
    expect(current()).toBeNull()
  })
})
