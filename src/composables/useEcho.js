/**
 * useEcho — composable Laravel Echo + Reverb (WebSocket)
 *
 * Import dynamique : si laravel-echo / pusher-js ne sont pas installés
 * (npm install pas encore fait), l'app continue de fonctionner normalement
 * avec le polling comme seul mécanisme de refresh.
 */

import { ref } from 'vue'
import { API_BASE_URL, REVERB } from '@/config'

let echoInstance = null
let echoToken = null // jeton avec lequel la connexion a été ouverte

const currentToken = () => localStorage.getItem('token') ?? ''

function closeEcho() {
  try {
    echoInstance?.connector?.pusher?.disconnect()
  } catch {
    // connexion déjà fermée
  }
  echoInstance = null
  echoToken = null
}

async function getEcho() {
  // Pas de temps réel pendant une visite plateforme : l'écran se recharge régulièrement
  if (localStorage.getItem('impersonation')) return null

  const token = currentToken()

  // Autre compte depuis l'ouverture (déconnexion puis reconnexion sans recharger la page) :
  // l'ancienne connexion porte l'ancien jeton, on en ouvre une neuve.
  if (echoInstance && echoToken !== token) closeEcho()
  if (echoInstance) return echoInstance

  try {
    const [{ default: Echo }, { default: Pusher }] = await Promise.all([
      import('laravel-echo'),
      import('pusher-js'),
    ])

    // Un autre abonnement a pu ouvrir la connexion pendant le chargement des modules
    if (echoInstance && echoToken === token) return echoInstance

    window.Pusher = Pusher

    const instance = new Echo({
      broadcaster: 'reverb',
      key: REVERB.key,
      wsHost: REVERB.host,
      wsPort: REVERB.port,
      wssPort: REVERB.port,
      forceTLS: REVERB.scheme === 'https',
      enabledTransports: ['ws', 'wss'],
      // Désactiver les retries automatiques de Pusher
      activityTimeout: 30000,
      pongTimeout: 10000,
      authEndpoint: `${API_BASE_URL}/broadcasting/auth`,
      auth: {
        headers: { Authorization: `Bearer ${token}` },
      },
    })
    echoInstance = instance
    echoToken = token
    const pusher = instance.connector.pusher

    // Reverb injoignable (arrêté, coupure réseau) : pusher-js réessaie seul avec un délai croissant
    // et relance une tentative dès que le réseau revient. On ne coupe donc PAS la connexion ici ;
    // le rechargement de secours de l'écran garde les données à jour pendant la coupure.
    pusher.connection.bind('unavailable', () => {
      console.warn('[WebSocket] Reverb indisponible — rechargement de secours actif, nouvelle tentative automatique. (En local : php artisan reverb:start)')
    })

    // Navigateur sans WebSocket : réessayer ne servirait à rien
    pusher.connection.bind('failed', () => {
      console.warn('[WebSocket] WebSocket non supporté par ce navigateur — rechargement de secours actif.')
      pusher.disconnect()
      if (echoInstance === instance) {
        echoInstance = null
        echoToken = null
      }
    })

    return instance
  } catch (err) {
    console.warn(
      '[useEcho] Laravel Echo non disponible — polling actif comme fallback.\n' +
        'Exécutez : npm install',
      err.message,
    )
    return null
  }
}
export function resetEcho() {
  if (echoInstance) {
    try {
      echoInstance.disconnect()
    } catch {
      // connexion déjà fermée
    }
    echoInstance = null
  }
}

export function useEcho() {
  const connected = ref(false)
   const bindings = [] // écouteurs posés par ce composant : { channel, event, handler }
  let generation = 0 // augmente à chaque disconnect : un abonnement démarré avant est abandonné

  async function subscribe(channelName, listeners) {
      const startedAt = generation
    const echo = await getEcho()
    // Pas de connexion, ou disconnect() appelé pendant l'attente (écran quitté) : on ne pose rien
    if (!echo || startedAt !== generation) return null

    const channel = echo.private(channelName)
    for (const [event, handler] of Object.entries(listeners)) {
      channel.listen(`.${event}`, handler)
      bindings.push({ channel, event: `.${event}`, handler })
    }
    connected.value = true
    return channel
  }

  const subscribeKitchen = (restaurantId, listeners) => subscribe(`kitchen.${restaurantId}`, listeners)
  const subscribeRestaurant = (restaurantId, listeners) => subscribe(`restaurant.${restaurantId}`, listeners)

  // Retire seulement les écouteurs de ce composant. Le canal n'est pas fermé : un autre écran
  // peut l'utiliser, et un canal fermé puis rouvert garderait un abonnement périmé.
   function disconnect() {
    generation++
    for (const { channel, event, handler } of bindings) {
      channel.stopListening(event, handler)
    }
    bindings.length = 0
    connected.value = false
  }

  return { connected, subscribeKitchen, subscribeRestaurant, disconnect }
}
