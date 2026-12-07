import { describe, it, expect } from 'vitest'
import { ROLE_UNAVAILABLE, hasOtherManager, roleError } from '@/utils/userRoles'

const admin = { id: 'a', role: 'admin', is_active: true }
const manager = { id: 'm', role: 'manager', is_active: true }
const waiter = { id: 'w', role: 'waiter', is_active: true }
const users = [admin, manager, waiter]

describe('roleError', () => {
  it('le rôle administrateur ne s’attribue pas au personnel', () => {
    expect(roleError('admin', { users })).toBe(ROLE_UNAVAILABLE)
    expect(roleError('admin', { editing: waiter, users })).toBe(ROLE_UNAVAILABLE)
  })

  it('on peut modifier le compte de l’administrateur sans changer son rôle', () => {
    expect(roleError('admin', { editing: admin, users })).toBe('')
  })

  it('un seul gérant actif à la fois', () => {
    expect(roleError('manager', { users })).toBe(ROLE_UNAVAILABLE)
    expect(roleError('manager', { editing: waiter, users })).toBe(ROLE_UNAVAILABLE)
  })

  it('le gérant en place reste modifiable, un gérant désactivé ne bloque pas', () => {
    expect(roleError('manager', { editing: manager, users })).toBe('')
    expect(roleError('manager', { users: [{ ...manager, is_active: false }] })).toBe('')
  })

  it('les autres rôles sont libres', () => {
    for (const role of ['waiter', 'kitchen', 'cashier']) expect(roleError(role, { users })).toBe('')
  })
})

describe('hasOtherManager', () => {
  it('ignore la personne en cours de modification', () => {
    expect(hasOtherManager(users)).toBe(true)
    expect(hasOtherManager(users, manager)).toBe(false)
    expect(hasOtherManager([])).toBe(false)
  })
})
