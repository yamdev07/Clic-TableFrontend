import { defineStore } from 'pinia'
import api from '@/services/api'
import { clear as clearImpersonation } from '@/utils/impersonation'
import { resetEcho } from '@/composables/useEcho'
import { useCashStore } from '@/stores/cash'
import { useStockStore } from '@/stores/stock'

const ROLE_LABELS = {
  super_admin: 'Plateforme',
  sous_admin: 'Sous-Admin',
  admin: 'Administrateur',
  manager: 'Gérant',
  waiter: 'Serveur',
  kitchen: 'Cuisinier',
  cashier: 'Caissier',
}

// Which routes each role can access (by route name)
const ROLE_PERMISSIONS = {
  super_admin: ['Platform'],
  sous_admin: ['Platform'],
  admin: ['Dashboard', 'Tables', 'Menu', 'Orders', 'NewOrderSelect', 'NewOrder', 'Kitchen', 'Payments','Stock', 'Users', 'Logs', 'RestaurantSettings'],
  manager: ['Dashboard', 'Tables', 'Menu', 'Orders', 'NewOrderSelect', 'NewOrder', 'Kitchen', 'Payments', 'Stock', 'Logs'],
  waiter: ['Tables', 'Menu', 'Orders', 'NewOrderSelect', 'NewOrder'],
  kitchen: ['Kitchen', 'Menu'],
   cashier: ['Payments', 'Orders', 'Tables', 'Menu'],
}

const ROLE_HOME = {
  super_admin: '/platform',
  sous_admin: '/platform',
  admin: '/',
  manager: '/',
  waiter: '/orders',
  kitchen: '/kitchen',
  cashier: '/payments',
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,
    token: localStorage.getItem('token'),
    loading: false,
  }),

  getters: {
    isAuthenticated: (state) => !!state.token,
    isSuperAdmin: (state) => state.user?.role === 'super_admin',
    isPlatformUser: (state) => ['super_admin', 'sous_admin'].includes(state.user?.role),
    isAdmin: (state) => state.user?.role === 'admin',
    isWaiter: (state) => state.user?.role === 'waiter',
    isKitchen: (state) => state.user?.role === 'kitchen',
    isManager: (state) => state.user?.role === 'manager',
    userName: (state) => state.user?.name || '',
    userRole: (state) => state.user?.role || '',
    userRoleLabel: (state) => ROLE_LABELS[state.user?.role] || state.user?.role || '',
    homeRoute: (state) => ROLE_HOME[state.user?.role] || '/',
    restaurantId: (state) => state.user?.restaurant_id || '',
    restaurantName: (state) => state.user?.restaurant?.name || '',
    canAccess: (state) => (routeName) => {
      if (!state.user?.role) return false
      const allowed = ROLE_PERMISSIONS[state.user.role] || []
      return allowed.includes(routeName)
    },

    // Ce que l'écran Menu affiche : gestion complète (admin, gérant), signalement
    // de rupture (cuisinier) ou consultation seule (les autres).
    // Il ne fait que cacher des boutons : le backend refuse ce qui n'est pas permis.
    menuMode: (state) => {
      const role = state.user?.role
      if (role === 'admin' || role === 'manager') return 'manage'
      if (role === 'kitchen') return 'report'
      return 'view'
    },
  },

  actions: {
    async login(email, password) {
      this.loading = true
      try {
        const response = await api.post('/login', { email, password })
        this.token = response.data.token
        this.user = response.data.user
        localStorage.setItem('token', response.data.token)
        return { success: true }
      } catch (error) {
        return {
          success: false,
          message: error.response?.data?.message || 'Erreur de connexion',
        }
      } finally {
        this.loading = false
      }
    },

    // Inscription SaaS : crée le restaurant + son administrateur, puis connecte
    async register(payload) {
      this.loading = true
      try {
        const response = await api.post('/register', payload)
        this.token = response.data.token
        this.user = response.data.user
        localStorage.setItem('token', response.data.token)
        return { success: true }
      } catch (error) {
        return {
          success: false,
          message: error.response?.data?.message || "Erreur lors de l'inscription",
          errors: error.response?.data?.errors || {},
        }
      } finally {
        this.loading = false
      }
    },

    logout({ remote = true } = {}) {
      const token = this.token

      // 1. Nettoyage local immédiat
      this.token = null
      this.user = null
      localStorage.removeItem('token')
      const platformToken = clearImpersonation()
      if (platformToken) {
        api.post('/logout', {}, { headers: { Authorization: 'Bearer ' + platformToken } }).catch(() => {})
      }

      // 2. Fermer la connexion temps réel de l'ancien utilisateur
      resetEcho()
            // 2 bis. Vider les données de l'ancien utilisateur : le suivant ne doit pas les voir, même une seconde
      useCashStore().reset()
useStockStore().reset()
      // 3. Invalider le token côté serveur, sans bloquer la déconnexion
      if (remote && token) {
        api.post('/logout', {}, { headers: { Authorization: `Bearer ${token}` } }).catch(() => {})
      }
    },

    async fetchMe() {
      try {
        const response = await api.get('/me')
        this.user = response.data
        return response.data
      } catch (error) {
        // Seul un refus d'authentification (401) invalide la session :
        // une coupure réseau ou une erreur serveur ne déconnecte pas l'utilisateur.
        if (error.response?.status === 401) this.logout({ remote: false })
        return null
      }
    },
  },
})
