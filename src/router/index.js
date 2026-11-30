import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useNavLoader } from '@/composables/useNavLoader'
import { authGuard } from '@/router/guard'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login.vue'),
    meta: { requiresGuest: true },
  },

  {
    path: '/register',
    name: 'Register',
    component: () => import('@/views/Register.vue'),
    meta: { requiresGuest: true },
  },
  {
    path: '/platform',
    name: 'Platform',
    component: () => import('@/views/Platform.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/',
    name: 'Dashboard',
    component: () => import('@/views/Dashboard.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/tables',
    name: 'Tables',
    component: () => import('@/views/Tables.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/menu',
    name: 'Menu',
    component: () => import('@/views/Menu.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/orders',
    name: 'Orders',
    component: () => import('@/views/Orders.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/waiter',
    name: 'WaiterDashboard',
    component: () => import('@/views/WaiterDashboard.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/orders/new',
    name: 'NewOrderSelect',
    component: () => import('@/views/NewOrder.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/orders/new/:tableId',
    name: 'NewOrder',
    component: () => import('@/views/NewOrder.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/kitchen',
    name: 'Kitchen',
    component: () => import('@/views/Kitchen.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/payments',
    name: 'Payments',
    component: () => import('@/views/Payments.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/users',
    name: 'Users',
    component: () => import('@/views/Users.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/settings',
    name: 'RestaurantSettings',
    component: () => import('@/views/RestaurantSettings.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/logs',
    name: 'Logs',
    component: () => import('@/views/Logs.vue'),
    meta: { requiresAuth: true },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  const { start } = useNavLoader()
  start()

  return authGuard(to, useAuthStore())
})

router.afterEach(() => {
  const { done } = useNavLoader()
  done()
})

export default router
