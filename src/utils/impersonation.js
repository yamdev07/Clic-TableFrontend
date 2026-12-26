// Accès temporaire d'un compte plateforme à un restaurant
export function current() {
  try {
    return JSON.parse(localStorage.getItem('impersonation'))
  } catch {
    return null
  }
}

export function start(data, role) {
  localStorage.setItem('platform_token', localStorage.getItem('token'))
  localStorage.setItem('token', data.token)
  localStorage.setItem('impersonation', JSON.stringify({ name: data.restaurant.name, role }))
}

/** Oublie la visite et renvoie le jeton plateforme. */
export function clear() {
  const token = localStorage.getItem('platform_token')
  localStorage.removeItem('platform_token')
  localStorage.removeItem('impersonation')
  return token
}

export function stop() {
  const token = clear()
  if (token) localStorage.setItem('token', token)
  else localStorage.removeItem('token')
}
