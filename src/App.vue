<template>
  <div class="app-container">
    <!-- Barre de progression navigation -->
    <div class="nav-progress-bar" :class="{ visible: navLoader.loading.value }" :style="{ width: navLoader.progress.value + '%' }"></div>

   <button
  v-if="showSidebar"
  class="menu-toggle"
  type="button"
  aria-label="Ouvrir le menu"
  @click="menuOpen = true"
>
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
    <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
  </svg>
</button>
<div v-if="showSidebar && menuOpen" class="menu-overlay" @click="menuOpen = false"></div>
<Sidebar v-if="showSidebar" :open="menuOpen" />
    <div class="main-content" :class="{ 'full-width': !showSidebar }">
      <ImpersonationBanner />
      <router-view v-slot="{ Component }">
        <Transition name="page" mode="out-in">
          <component :is="Component" />
        </Transition>
      </router-view>
    </div>
    <Notification />
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Notification from '@/components/Notification.vue'
import Sidebar from '@/components/Sidebar.vue'
import ImpersonationBanner from '@/components/platform/ImpersonationBanner.vue'
import { useAuthStore } from '@/stores/auth'
import { useNavLoader } from '@/composables/useNavLoader'

const route = useRoute()
const authStore = useAuthStore()
const navLoader = useNavLoader()
const menuOpen = ref(false)

// Le menu se ferme tout seul quand on change de page
watch(
  () => route.path,
  () => {
    menuOpen.value = false
  },
)

// Pas de sidebar restaurant sur les pages publiques ni sur l'espace plateforme
const showSidebar = computed(
  () => route.matched.length > 0 && !['/login', '/register'].includes(route.path) && !authStore.isPlatformUser,
)

</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

.app-container {
  display: flex;
  min-height: 100vh;
  position: relative;
}

.main-content {
  flex: 1;
  min-width: 0;
}

/* ── Barre de progression navigation ── */
.nav-progress-bar {
  position: fixed;
  top: 0;
  left: 0;
  height: 3px;
  background: linear-gradient(90deg, var(--gold), #e2c278, var(--gold));
  background-size: 200% 100%;
  animation: shimmer 1.2s linear infinite;
  z-index: 9999;
  width: 0%;
  opacity: 0;
  transition: width 0.25s ease, opacity 0.2s ease;
  box-shadow: 0 0 8px rgba(201, 162, 77, 0.6);
  pointer-events: none;
}

.nav-progress-bar.visible {
  opacity: 1;
}

@keyframes shimmer {
  0%   { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* ── Transition entre pages ── */
.page-enter-active,
.page-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.page-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.page-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
/* ── Menu tiroir (téléphone) ── */
.menu-toggle,
.menu-overlay {
  display: none;
}

@media (max-width: 900px) {
  .menu-toggle {
    display: flex;
    align-items: center;
    justify-content: center;
    position: fixed;
    top: 10px;
    left: 10px;
    z-index: 998;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: 12px;
    background: var(--brand-button);
    color: #ffffff;
    cursor: pointer;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
  }

  .menu-overlay {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 999;
    background: rgba(0, 0, 0, 0.5);
  }

  .main-content {
    padding-top: 64px;
  }
}
/* ── Téléphone : pas de barre de défilement visible, pas de bande blanche ── */
@media (max-width: 900px) {
  * {
    scrollbar-width: none;
    -ms-overflow-style: none;
  }

  *::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
  }

  .main-content {
    background: var(--bg);
  }
}
</style>
