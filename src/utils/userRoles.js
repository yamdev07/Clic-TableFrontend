// Règles d'attribution des rôles du personnel côté écran (le backend reste l'autorité).
export const ROLE_UNAVAILABLE = 'Ce rôle n’est pas disponible'

// Un seul gérant actif à la fois, la personne en cours de modification exclue
export const hasOtherManager = (users = [], editing = null) =>
  users.some((user) => user.role === 'manager' && user.is_active && user.id !== editing?.id)

// Le rôle administrateur ne s'attribue pas au personnel ; en revanche on peut modifier
// le compte d'un administrateur existant sans changer son rôle.
export function roleError(role, { editing = null, users = [] } = {}) {
  if (role === 'admin') return editing?.role === 'admin' ? '' : ROLE_UNAVAILABLE
  if (role === 'manager' && hasOtherManager(users, editing)) return ROLE_UNAVAILABLE
  return ''
}
