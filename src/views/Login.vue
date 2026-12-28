<template>
  <div class="login-root">
    <div class="login-bg">
      <div class="grid-lines"></div>
    </div>

    <div class="login-left">
      <div class="brand-mark">
        <ClicTableLogo sur-sombre :taille="36" />
      </div>

      <div class="tagline-block">
        <h2>La restauration,<br>réinventée.</h2>
        <p>Gérez vos tables, commandes et équipes depuis une seule interface — conçue pour les professionnels de la salle.</p>
      </div>

      <div class="stats-row">
        <div class="stat">
          <span class="stat-value">2 400+</span>
          <span class="stat-label">Restaurants</span>
        </div>
        <div class="stat-divider"></div>
        <div class="stat">
          <span class="stat-value">98 %</span>
          <span class="stat-label">Satisfaction</span>
        </div>
        <div class="stat-divider"></div>
        <div class="stat">
          <span class="stat-value">24/7</span>
          <span class="stat-label">Support</span>
        </div>
      </div>
    </div>

    <div class="login-right">
      <div class="login-card">
        <div class="login-logo">
          <ClicTableLogo :taille="44" />
        </div>
        <div class="card-header">
          <h1>Connexion</h1>
          <p>Bienvenue. Entrez vos identifiants pour accéder à votre espace.</p>
        </div>

        <form @submit.prevent="handleLogin" class="login-form">
          <div class="field-group">
            <label for="email">Adresse e-mail</label>
            <div class="input-wrap">
              <svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none">
                <rect x="2" y="4" width="20" height="16" rx="2" stroke="currentColor" stroke-width="1.5"/>
                <path d="M2 8l10 6 10-6" stroke="currentColor" stroke-width="1.5"/>
              </svg>
              <input
                id="email"
                type="email"
                v-model="email"
                placeholder="vous@restaurant.com"
                autocomplete="email"
                required
              />
            </div>
          </div>

          <div class="field-group">
            <div class="label-row">
              <label for="password">Mot de passe</label>
            </div>
            <div class="input-wrap">
              <svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none">
                <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" stroke-width="1.5"/>
                <path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" stroke-width="1.5"/>
              </svg>
              <input
                id="password"
                :type="showPassword ? 'text' : 'password'"
                v-model="password"
                placeholder="••••••••"
                autocomplete="current-password"
                required
              />
              <button type="button" class="toggle-pw" @click="showPassword = !showPassword" tabindex="-1">
                <svg v-if="!showPassword" width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z" stroke="currentColor" stroke-width="1.5"/>
                  <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.5"/>
                </svg>
                <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" stroke="currentColor" stroke-width="1.5"/>
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" stroke="currentColor" stroke-width="1.5"/>
                  <line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" stroke-width="1.5"/>
                </svg>
              </button>
            </div>
          </div>

          <p v-if="error" class="error-msg">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.5"/>
              <path d="M12 8v4M12 16h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            {{ error }}
          </p>

          <button type="submit" class="submit-btn" :disabled="authStore.loading">
            <span v-if="authStore.loading" class="loading-dots">
              <span></span><span></span><span></span>
            </span>
            <span v-else>Continuer</span>
          </button>
        </form>

        <p class="signup-link">
          Nouveau sur Clic&amp;Table ?
          <router-link to="/register">Créer mon restaurant</router-link>
        </p>

        <!-- Comptes de démonstration commentés pour le déploiement
        <div v-if="isDev" class="demo-section">
          <div class="demo-label">
            <div class="demo-line"></div>
            <span>Comptes de démonstration</span>
            <div class="demo-line"></div>
          </div>
          <div class="role-list">
            <button
              v-for="role in roles"
              :key="role.email"
              class="role-btn"
              :class="{ active: email === role.email }"
              @click="setRole(role)"
              type="button"
            >
              <div class="role-avatar" :style="{ background: role.bg, color: role.color }">
                {{ role.initials }}
              </div>
              <div class="role-info">
                <span class="role-name">{{ role.name }}</span>
                <span class="role-email">{{ role.email }}</span>
              </div>
              <svg v-if="email === role.email" class="role-check" width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M5 12l5 5L20 7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </button>
          </div>
        </div>
        -->
      </div>
    </div>
  </div>
</template>

<script setup>
import ClicTableLogo from '../components/ClicTableLogo.vue'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const authStore = useAuthStore()

// Comptes de démonstration (seeder) : désactivés pour le déploiement
// const isDev = false

const email = ref('')
const password = ref('')
const error = ref('')
const showPassword = ref(false)

/*
const roles = [
  {
    name: 'Administrateur',
    email: 'admin@clicettable.com',
    initials: 'AD',
    bg: '#E6ECE7',
    color: '#1F3D2B',
  },
  {
    name: 'Serveur',
    email: 'serveur@clicettable.com',
    initials: 'SR',
    bg: '#d1fae5',
    color: '#065f46',
  },
  {
    name: 'Cuisine',
    email: 'cuisine@clicettable.com',
    initials: 'CU',
    bg: '#fef3c7',
    color: '#92400e',
  },
  {
    name: 'Manager',
    email: 'manager@clicettable.com',
    initials: 'MG',
    bg: '#dbeafe',
    color: '#1d4ed8',
  },
  {
    name: 'Cashier',
    email: 'cashier@clicettable.com',
    initials: 'CS',
    bg: '#fee2e2',
    color: '#b91c1c',
  },
]

const setRole = (role) => {
  email.value = role.email
  password.value = 'password123'
  error.value = ''
}
*/

const handleLogin = async () => {
  error.value = ''
  const result = await authStore.login(email.value, password.value)
  if (result.success) {
    router.push(authStore.homeRoute)
  } else {
    error.value = result.message
  }
}
</script>

<style scoped>
/* ── Root ── */
.login-root {
  display: flex;
  min-height: 100vh;
  font-family: var(--font-sans);
  color: var(--text);
  background: var(--bg);
  position: relative;
  overflow: hidden;
}

/* ── Background grid ── */
.login-bg {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
}
.grid-lines {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(color-mix(in srgb, var(--brand-text) 5%, transparent) 1px, transparent 1px),
    linear-gradient(90deg, color-mix(in srgb, var(--brand-text) 5%, transparent) 1px, transparent 1px);
  background-size: 40px 40px;
}

/* ── Left panel ── */
.login-left {
  position: relative;
  z-index: 1;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 48px 56px;
  background:
    linear-gradient(
      to bottom,
      rgba(15, 26, 20, 0.55) 0%,
      rgba(15, 26, 20, 0.3) 40%,
      rgba(15, 26, 20, 0.72) 100%
    ),
    url('https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=1200&q=80') center / cover no-repeat;
  color: #ffffff;
  min-height: 100vh;
}

.brand-mark {
  display: flex;
  align-items: center;
  gap: 10px;
}
.brand-icon {
  width: 36px;
  height: 36px;
  background: rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.brand-name {
  font-size: 18px;
  font-weight: 600;
  color: #ffffff;
  letter-spacing: -0.02em;
}
.brand-name em {
  font-style: normal;
  color: var(--gold);
}

.tagline-block {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  max-width: 420px;
}
.tagline-block h2 {
  font-family: var(--font-serif);
  font-size: 48px;
  line-height: 1.15;
  font-weight: 400;
  color: #ffffff;
  margin: 0 0 20px;
}
.tagline-block p {
  font-size: 15px;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.72);
  margin: 0;
  font-weight: 300;
}

.stats-row {
  display: flex;
  align-items: center;
  gap: 24px;
  padding-top: 32px;
  border-top: 1px solid rgba(255, 255, 255, 0.14);
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.stat-value {
  font-size: 20px;
  font-weight: 600;
  color: #ffffff;
  letter-spacing: -0.02em;
}
.stat-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.stat-divider {
  width: 1px;
  height: 36px;
  background: rgba(255, 255, 255, 0.16);
}

/* ── Right panel ── */
.login-right {
  position: relative;
  z-index: 1;
  width: 480px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px 40px;
  background: var(--bg);
}

/* ── Card ── */
.login-card {
  width: 100%;
  max-width: 380px;
}

.card-header {
  margin-bottom: 32px;
}
.card-header h1 {
  font-size: 26px;
  font-weight: 600;
  color: var(--text);
  margin: 0 0 8px;
  letter-spacing: -0.03em;
}
.card-header p {
  font-size: 14px;
  color: var(--text-muted);
  margin: 0;
  line-height: 1.6;
}

/* ── Form ── */
.login-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-bottom: 28px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.field-group label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.label-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.forgot-link {
  font-size: 12px;
  color: var(--brand-text);
  text-decoration: none;
  font-weight: 500;
  transition: opacity 0.15s;
}
.forgot-link:hover {
  opacity: 0.75;
}

.input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.input-icon {
  position: absolute;
  left: 12px;
  color: var(--text-muted);
  pointer-events: none;
  flex-shrink: 0;
}
.input-wrap input {
  width: 100%;
  padding: 11px 40px 11px 38px;
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 14px;
  font-family: var(--font-sans);
  color: var(--text);
  background: var(--surface);
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
  box-sizing: border-box;
}
.input-wrap input::placeholder {
  color: var(--text-muted);
  opacity: 0.7;
}
.input-wrap input:focus {
  border-color: var(--brand-text);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--brand-text) 16%, transparent);
}
.toggle-pw {
  position: absolute;
  right: 12px;
  background: none;
  border: none;
  cursor: pointer;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  padding: 0;
  transition: color 0.15s;
}
.toggle-pw:hover {
  color: var(--text);
}

.error-msg {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--danger);
  background: color-mix(in srgb, var(--danger) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--danger) 35%, transparent);
  border-radius: 8px;
  padding: 10px 12px;
  margin: 0;
}

.submit-btn {
  width: 100%;
  padding: 12px;
  background: var(--brand-button);
  color: var(--sidebar-text-active);
  border: none;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  font-family: var(--font-sans);
  cursor: pointer;
  letter-spacing: 0.01em;
  transition: background 0.15s, transform 0.1s;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 44px;
}
.submit-btn:hover:not(:disabled) {
  background: var(--brand-hover);
}
.submit-btn:active:not(:disabled) {
  transform: scale(0.98);
}
.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* ── Loading dots ── */
.loading-dots {
  display: flex;
  gap: 5px;
  align-items: center;
}
.loading-dots span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--sidebar-text-active);
  animation: dot-bounce 1.2s infinite ease-in-out;
}
.loading-dots span:nth-child(2) { animation-delay: 0.2s; }
.loading-dots span:nth-child(3) { animation-delay: 0.4s; }
@keyframes dot-bounce {
  0%, 80%, 100% { transform: scale(0.7); opacity: 0.5; }
  40% { transform: scale(1); opacity: 1; }
}

.signup-link {
  font-size: 13px;
  color: var(--text-muted);
  text-align: center;
  margin: -12px 0 24px;
}
.signup-link a {
  color: var(--brand-text);
  font-weight: 600;
  text-decoration: none;
}
.signup-link a:hover {
  text-decoration: underline;
}

/* ── Demo section ── */
.demo-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.demo-label {
  display: flex;
  align-items: center;
  gap: 10px;
}
.demo-line {
  flex: 1;
  height: 1px;
  background: var(--border);
}
.demo-label span {
  font-size: 11px;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.role-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.role-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s, background 0.15s;
  font-family: var(--font-sans);
}
.role-btn:hover {
  background: var(--surface-2);
  border-color: color-mix(in srgb, var(--brand-text) 40%, var(--border));
}
.role-btn.active {
  background: var(--brand-soft);
  border-color: var(--brand-text);
}

.role-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  flex-shrink: 0;
}
.role-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.role-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
}
.role-email {
  font-size: 11px;
  color: var(--text-muted);
}
.role-check {
  color: var(--brand-text);
  flex-shrink: 0;
}

/* ── Responsive ── */
@media (max-width: 820px) {
  .login-left {
    display: none;
  }
  .login-right {
    width: 100%;
    padding: 40px 24px;
  }
}
/* ── Style de la maquette ── */
.login-bg { display: none; }
.login-left {
  flex: 1 1 0;
  background:
    linear-gradient(to bottom, rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.3) 40%, rgba(0, 0, 0, 0.72)),
    url('../assets/fond-connexion.jpg') center / cover no-repeat;
}
.login-right { flex: 1 1 0; width: auto; background: var(--bg); }
.login-logo { display: flex; justify-content: center; margin-bottom: 32px; }
.login-logo :deep(.ct-nom) { font-size: 30px; }
.card-header { text-align: center; }
.card-header h1 { font-family: var(--font-serif); font-weight: 400; font-size: 30px; }
.input-wrap input { background: var(--surface); }

@media (min-width: 821px) {
  .login-card { max-width: 420px; }
  .login-logo :deep(svg) { width: 64px; height: 64px; }
  .login-logo :deep(.ct-nom) { font-size: 44px; }
  .card-header p { font-size: 15px; }
  .input-wrap input { height: 48px; font-size: 15px; }
  .submit-btn { height: 50px; font-size: 15px; }
}
</style>
