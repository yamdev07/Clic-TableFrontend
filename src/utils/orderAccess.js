// Qui peut agir sur les commandes de salle (créer, servir, annuler, retirer un plat, demander l'encaissement).
// Les autres rôles qui voient l'écran (le caissier) le consultent sans pouvoir agir : le backend refuserait.
export const ORDER_ACTION_ROLES = ['admin', 'manager', 'waiter']

export const canActOnOrders = (role) => ORDER_ACTION_ROLES.includes(role)
