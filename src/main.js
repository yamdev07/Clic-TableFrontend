import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { Toaster } from 'vue-sonner'

import App from './App.vue'
import router from './router'
import { initTheme } from '@/composables/useTheme'
import './assets/skeleton.css'
import './assets/theme.css'

const app = createApp(App)

app.use(createPinia())
app.use(router)

// Toaster est un composant, pas un plugin
app.component('Toaster', Toaster)

initTheme()

app.mount('#app')
