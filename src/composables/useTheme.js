// Thème clair / sombre : le choix est mémorisé ; sans choix, on suit le réglage du navigateur.
import { ref } from 'vue'

export const THEME_STORAGE_KEY = 'clicettable-theme'

export function resolveInitialTheme(stored, prefersDark) {
  if (stored === 'dark' || stored === 'light') return stored
  return prefersDark ? 'dark' : 'light'
}

export function applyTheme(theme, root = document.documentElement) {
  root.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light')
}

const theme = ref('light')
let initialized = false

function readStoredTheme() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY)
  } catch {
    return null
  }
}

// À appeler une fois au démarrage de l'application (main.js)
export function initTheme() {
  const prefersDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches

  theme.value = resolveInitialTheme(readStoredTheme(), prefersDark)
  applyTheme(theme.value)
  initialized = true
  return theme.value
}

export function useTheme() {
  if (!initialized) initTheme()

  const setTheme = (value) => {
    theme.value = value === 'dark' ? 'dark' : 'light'
    applyTheme(theme.value)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme.value)
    } catch {
      // stockage indisponible : le thème reste valable jusqu'au rechargement
    }
  }

  return { theme, setTheme }
}
