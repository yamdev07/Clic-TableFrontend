<template>
  <aside class="sidebar" :class="{ 'sidebar--open': open }">
    <!-- Brand -->
    <router-link to="/" class="sidebar-brand">
      <div class="brand-logo">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M7 3v7a3 3 0 0 0 6 0V3M10 3v18" stroke="var(--gold)" stroke-width="1.8" stroke-linecap="round" />
          <path d="M17 3c1.8 2.2 1.8 6.8 0 9v9" stroke="var(--gold)" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </div>
      <div class="brand-text">
        <span class="brand-name">Clic<em>&amp;</em>Table</span>
        <span class="brand-tagline">{{ authStore.restaurantName }}</span>
      </div>
    </router-link>

    <!-- Nav -->
    <nav class="sidebar-nav">
      <div class="nav-section-row">
        <span class="nav-section-label">NAVIGATION</span>
      </div>

      <router-link
        v-if="authStore.canAccess('Dashboard')"
        to="/"
        class="nav-item"
        exact-active-class="nav-active"
      >
        <div class="nav-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8" />
          </svg>
        </div>
        <span class="nav-label">Tableau de bord</span>
      </router-link>

      <!-- Gestion commandes : ajout de plats sur une table / prise de commande -->
      <router-link
              v-if="authStore.canAccess('NewOrderSelect')"
        to="/orders/new"
        class="nav-item"
        active-class="nav-active"
      >
        <div class="nav-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8" />
            <path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </div>
        <span class="nav-label">Gestion commandes</span>
      </router-link>

      <router-link v-if="authStore.canAccess('Tables')" to="/tables" class="nav-item" active-class="nav-active">
        <div class="nav-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <rect x="2" y="7" width="20" height="2" rx="1" fill="currentColor" />
            <rect x="2" y="15" width="20" height="2" rx="1" fill="currentColor" />
            <line x1="6" y1="7" x2="6" y2="17" stroke="currentColor" stroke-width="1.7" />
            <line x1="18" y1="7" x2="18" y2="17" stroke="currentColor" stroke-width="1.7" />
          </svg>
        </div>
        <span class="nav-label">Plan des tables</span>
        <span class="nav-badge" :class="{ 'badge-busy': stats.occupiedTables > 0 }">
          {{ stats.occupiedTables }}/{{ stats.tables }}
        </span>
      </router-link>

      <router-link v-if="authStore.canAccess('Orders')" to="/orders" class="nav-item" active-class="nav-active">
        <div class="nav-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
            <path d="M9 8h6M9 12h6M9 16h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
          </svg>
        </div>
        <span class="nav-label">Commandes</span>
        <span v-if="stats.activeOrders > 0" class="nav-badge badge-accent">
          {{ stats.activeOrders }}
        </span>
      </router-link>

      <router-link v-if="authStore.canAccess('Kitchen')" to="/kitchen" class="nav-item" active-class="nav-active">
        <div class="nav-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M6 14h12v5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-5z" stroke="currentColor" stroke-width="1.7" />
            <path d="M8 14a4 4 0 0 1-1-7.87A4.5 4.5 0 0 1 15.5 5a4.5 4.5 0 0 1 1.5 8.73" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
          </svg>
        </div>
        <span class="nav-label">Écran Cuisine</span>
        <span v-if="stats.activeOrders > 0" class="nav-badge">
          {{ stats.activeOrders }}
        </span>
      </router-link>

      <router-link v-if="authStore.canAccess('Menu')" to="/menu" class="nav-item" active-class="nav-active">
        <div class="nav-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8" />
            <path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </div>
        <span class="nav-label">Menu</span>
      </router-link>

      <router-link v-if="authStore.canAccess('Payments')" to="/payments" class="nav-item" active-class="nav-active">
        <div class="nav-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <rect x="2" y="5" width="20" height="14" rx="2.5" stroke="currentColor" stroke-width="1.8" />
            <path d="M2 10h20" stroke="currentColor" stroke-width="1.8" />
          </svg>
        </div>
        <span class="nav-label">Paiements &amp; Caisse</span>
      </router-link>
            <router-link v-if="authStore.canAccess('Stock')" to="/stock" class="nav-item" active-class="nav-active">
        <div class="nav-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M21 8l-9-5-9 5 9 5 9-5z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
            <path d="M3 8v8l9 5 9-5V8" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
            <path d="M12 13v8" stroke="currentColor" stroke-width="1.7" />
          </svg>
        </div>
              <span class="nav-label">Espace Stock</span>
        <span v-if="stockStore.unreadCount > 0" class="nav-badge badge-accent" data-test="stock-alert-badge">
          {{ stockStore.unreadCount }}
        </span>
      </router-link>
      <router-link v-if="authStore.canAccess('Logs')" to="/logs" class="nav-item" active-class="nav-active">
        <div class="nav-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
            <polyline points="14 2 14 8 20 8" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
            <circle cx="12" cy="14" r="2.5" stroke="currentColor" stroke-width="1.5" />
          </svg>
        </div>
        <span class="nav-label">Journal d’activité</span>
      </router-link>

      <router-link v-if="authStore.canAccess('Users')" to="/users" class="nav-item" active-class="nav-active">
        <div class="nav-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <circle cx="9" cy="8" r="3.5" stroke="currentColor" stroke-width="1.7" />
            <path d="M3 19a6 6 0 0 1 12 0" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
            <circle cx="17" cy="9" r="2.5" stroke="currentColor" stroke-width="1.6" />
            <path d="M17 14.5a4.5 4.5 0 0 1 4 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
          </svg>
        </div>
        <span class="nav-label">Personnel &amp; Rôles</span>
      </router-link>

      <router-link v-if="authStore.canAccess('RestaurantSettings')" to="/settings" class="nav-item" active-class="nav-active">
        <div class="nav-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M3 20h18M5 20V9l7-5 7 5v11" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M10 20v-5h4v5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </div>
        <span class="nav-label">Mon restaurant</span>
      </router-link>
    </nav>

    <div class="sidebar-spacer"></div>

    <!-- Bloc bas 1 : Libres | En Cuisine -->
    <div class="floor-box">
      <div class="floor-col">
        <span class="floor-dot floor-dot--green" aria-hidden="true"></span>
        <div>
          <div class="floor-label">Libres</div>
          <div class="floor-num">{{ freeTablesCount }}</div>
        </div>
      </div>

      <div class="floor-divider" aria-hidden="true"></div>

      <div class="floor-col floor-col--right">
        <div>
          <div class="floor-label">En Cuisine</div>
          <div class="floor-num">{{ stats.activeOrders || 0 }}</div>
        </div>
        <span class="floor-dot floor-dot--purple" aria-hidden="true"></span>
      </div>
    </div>

    <!-- Bloc bas 2 : Carte utilisateur -->
    <div class="sidebar-footer">
      <div class="user-card">
        <div class="user-avatar">{{ initials }}</div>
        <div class="user-meta">
          <span class="user-name">{{ authStore.userName }}</span>
          <span class="user-role">{{ authStore.userRoleLabel }}</span>
        </div>
        <button @click="logout" class="logout-btn" title="Déconnexion" aria-label="Déconnexion">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M15 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M10 12h11m0 0-3-3m3 3-3 3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useStockStore } from '@/stores/stock'
import api from '@/services/api'
defineProps({
  open: { type: Boolean, default: false },
})

const router = useRouter()
const authStore = useAuthStore()

const stats = ref({ tables: 0, occupiedTables: 0, activeOrders: 0 })

const freeTablesCount = computed(() =>
  Math.max(0, Number(stats.value.tables || 0) - Number(stats.value.occupiedTables || 0)),
)

const initials = computed(() =>
  (authStore.userName || 'U')
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2),
)

let statsInterval = null

const loadStats = async () => {
  if (!authStore.token) return
  try {
    const res = await api.get('/stats')
    stats.value = res.data || { tables: 0, occupiedTables: 0, activeOrders: 0 }
  } catch {
    // on garde les dernières valeurs connues
  }
}

const logout = () => {
  authStore.logout()
  router.push('/login')
}

const stockStore = useStockStore()

// Alertes de stock non lues : seulement pour ceux qui ont accès à l'Espace Stock
const loadStockAlerts = () => {
  if (authStore.token && authStore.canAccess('Stock')) stockStore.loadUnreadCount()
}

onMounted(() => {
  loadStats()
  loadStockAlerts()
  statsInterval = setInterval(() => {
    loadStats()
    loadStockAlerts()
  }, 30000)
})

onBeforeUnmount(() => {
  clearInterval(statsInterval)
})
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');

.sidebar {
  width: 248px;
  flex-shrink: 0;
  background: var(--sidebar-bg);
  color: var(--sidebar-text);
  display: flex;
  flex-direction: column;
  position: sticky;
  top: 0;
  height: 100vh;
  overflow-y: auto;
  font-family: 'DM Sans', sans-serif;
  border-right: 1px solid rgba(255, 255, 255, 0.07);
}

.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px 18px 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  text-decoration: none;
}

.brand-logo {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.25);
}

.brand-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.brand-name {
  font-size: 16px;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.brand-name em {
  font-style: normal;
  color: var(--gold);
}

.brand-tagline {
  font-size: 11px;
  color: rgba(216, 223, 217, 0.65);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-nav {
  padding: 14px 12px 10px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.nav-section-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px 8px;
}

.nav-section-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.09em;
  color: rgba(216, 223, 217, 0.55);
}

.nav-version {
  font-size: 11px;
  color: rgba(216, 223, 217, 0.45);
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 11px;
  text-decoration: none;
  font-size: 13px;
  font-weight: 500;
  color: rgba(216, 223, 217, 0.78);
  border-left: 3px solid transparent;
  transition: background 0.15s ease, color 0.15s ease;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.06);
  color: #ffffff;
}

.nav-item.router-link-active,
.nav-item.nav-active {
  background: var(--gold);
  color: #14251b;
  font-weight: 600;
  border-left-color: var(--gold);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
}

.nav-icon {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: inherit;
}

.nav-label {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.nav-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.85);
}

.nav-item.nav-active .nav-badge {
  background: rgba(20, 37, 27, 0.15);
  color: #14251b;
}

.sidebar-spacer {
  flex: 1;
  min-height: 12px;
}

.floor-box {
  margin: 0 12px 10px;
  padding: 11px 13px;
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.floor-col {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.floor-col--right {
  text-align: right;
}

.floor-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.floor-dot--green {
  background: #22c55e;
}

.floor-dot--purple {
  background: #fb923c;
}

.floor-label {
  font-size: 10.5px;
  color: rgba(216, 223, 217, 0.65);
  line-height: 1.2;
}

.floor-num {
  font-size: 14px;
  font-weight: 700;
  color: #ffffff;
  line-height: 1.25;
}

.floor-divider {
  width: 1px;
  height: 26px;
  background: rgba(255, 255, 255, 0.12);
  flex-shrink: 0;
}

.sidebar-footer {
  padding: 0 12px 14px;
}

.user-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.user-avatar {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--gold);
  color: #14251b;
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.user-meta {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.user-name {
  font-size: 13px;
  font-weight: 700;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-role {
  font-size: 11px;
  color: rgba(216, 223, 217, 0.65);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.logout-btn {
  background: transparent;
  border: 0;
  color: rgba(216, 223, 217, 0.65);
  cursor: pointer;
  padding: 6px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s ease, color 0.15s ease;
}

.logout-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #ffffff;
}
/* ── Téléphone / petite tablette : barre latérale en tiroir ── */
@media (max-width: 900px) {
  .sidebar {
    position: fixed;
    top: 0;
    left: 0;
    height: 100vh;
    height: 100dvh;
    z-index: 1000;
    transform: translateX(-100%);
    transition: transform 0.25s ease;
  }

  .sidebar.sidebar--open {
    transform: translateX(0);
    box-shadow: 0 0 40px rgba(0, 0, 0, 0.45);
  }

  .nav-item {
    min-height: 44px;
  }
}
</style>
