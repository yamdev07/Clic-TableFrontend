// Garde de navigation : décide où va l'utilisateur, après avoir chargé son profil si besoin.
// Au rechargement d'une page, le profil est vide : sans attendre sa réponse, la vérification
// du rôle serait sautée et l'écran ne connaîtrait pas le restaurant de l'utilisateur.
export async function authGuard(to, authStore) {
  if (authStore.token && !authStore.user) {
    await authStore.fetchMe()
  }

  const isAuthenticated = authStore.isAuthenticated

  if (to.meta.requiresGuest && isAuthenticated) {
    return authStore.homeRoute
  }

  if (to.meta.requiresAuth) {
    if (!isAuthenticated) return '/login'

    // Si le profil n'a pas pu être chargé (coupure réseau), on laisse passer :
    // le backend refuse de toute façon ce que le rôle n'autorise pas.
    if (authStore.user && to.name !== 'Login' && !authStore.canAccess(to.name)) {
      return authStore.homeRoute
    }
  }

  return true
}
