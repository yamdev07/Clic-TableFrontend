import { describe, it, expect, vi, beforeEach } from 'vitest'

// Instances créées par le faux Echo. Le tableau est partagé et remis à zéro avant chaque test :
// Vitest garde le faux module d'un test à l'autre, un tableau rangé dans la classe s'accumulerait.
const fake = vi.hoisted(() => ({ instances: [] }))

// Faux Echo : un seul canal par nom (comme le vrai, qui le garde en cache), écouteurs retirables
vi.mock('laravel-echo', () => {
  class FakeChannel {
    constructor() {
      this.handlers = {}
    }
    listen(event, handler) {
      this.handlers[event] = [...(this.handlers[event] ?? []), handler]
      return this
    }
    stopListening(event, handler) {
      this.handlers[event] = (this.handlers[event] ?? []).filter((h) => h !== handler)
      return this
    }
    emit(event, data) {
      ;(this.handlers[event] ?? []).forEach((handler) => handler(data))
    }
  }

  class FakeEcho {
      constructor(options) {
      this.options = options
      this.channels = {}
      this.connectionHandlers = {} // écouteurs d'état de la connexion, pour les simuler dans les tests
      this.connector = {
        pusher: {
          connection: {
            bind: vi.fn((event, handler) => {
              this.connectionHandlers[event] = handler
            }),
          },
          disconnect: vi.fn(),
        },
      }
      fake.instances.push(this)
    }
    private(name) {
      this.channels[name] ??= new FakeChannel()
      return this.channels[name]
    }
  }

  return { default: FakeEcho }
})

vi.mock('pusher-js', () => ({ default: class FakePusher {} }))

// L'état de la connexion est global au module : on repart d'un module neuf pour chaque test
async function load() {
  vi.resetModules()
  const { useEcho } = await import('@/composables/useEcho')
  return { useEcho }
}

describe('useEcho', () => {
  beforeEach(() => {
    fake.instances.length = 0
    localStorage.clear()
    localStorage.setItem('token', 'tok-A')
  })

  it("écoute le canal privé de la cuisine avec les noms d'événements du backend", async () => {
    const { useEcho } = await load()
    const handler = vi.fn()

    await useEcho().subscribeKitchen('r1', { 'kitchen.order.updated': handler })

    fake.instances[0].channels['kitchen.r1'].emit('.kitchen.order.updated', { id: 'o1' })
    expect(handler).toHaveBeenCalledWith({ id: 'o1' })
  })

  it("envoie le jeton courant à l'endpoint d'autorisation des canaux", async () => {
    const { useEcho } = await load()

    await useEcho().subscribeKitchen('r1', {})

    const { options } = fake.instances[0]
    expect(options.auth.headers.Authorization).toBe('Bearer tok-A')
    expect(options.authEndpoint).toContain('/broadcasting/auth')
  })

  it('ouvre une seule connexion pour deux abonnements simultanés', async () => {
    const { useEcho } = await load()
    const a = useEcho()
    const b = useEcho()

    await Promise.all([a.subscribeKitchen('r1', {}), b.subscribeRestaurant('r1', {})])

    expect(fake.instances).toHaveLength(1)
    expect(fake.instances[0].channels).toHaveProperty('kitchen.r1')
    expect(fake.instances[0].channels).toHaveProperty('restaurant.r1')
  })

  it('ouvre une connexion neuve avec le nouveau jeton quand le compte change', async () => {
    const { useEcho } = await load()

    await useEcho().subscribeKitchen('r1', {})
    localStorage.setItem('token', 'tok-B')
    await useEcho().subscribeKitchen('r1', {})

    expect(fake.instances).toHaveLength(2)
    expect(fake.instances[0].connector.pusher.disconnect).toHaveBeenCalled()
    expect(fake.instances[1].options.auth.headers.Authorization).toBe('Bearer tok-B')
  })

  it("après disconnect puis un nouvel abonnement, chaque événement n'est reçu qu'une fois", async () => {
    const { useEcho } = await load()
    const handler = vi.fn()

    const first = useEcho()
    await first.subscribeKitchen('r1', { 'kitchen.order.updated': handler })
    first.disconnect()
    expect(first.connected.value).toBe(false)

    await useEcho().subscribeKitchen('r1', { 'kitchen.order.updated': handler })

    fake.instances[0].channels['kitchen.r1'].emit('.kitchen.order.updated', { id: 'o1' })
    expect(handler).toHaveBeenCalledTimes(1)
    expect(fake.instances).toHaveLength(1)
  })

  it("disconnect ne retire que les écouteurs de son composant, pas ceux d'un autre écran", async () => {
    const { useEcho } = await load()
    const a = useEcho()
    const b = useEcho()
    const handlerA = vi.fn()
    const handlerB = vi.fn()

    await a.subscribeRestaurant('r1', { 'order.status.changed': handlerA })
    await b.subscribeRestaurant('r1', { 'order.status.changed': handlerB })
    a.disconnect()

    fake.instances[0].channels['restaurant.r1'].emit('.order.status.changed', { id: 'o1' })
    expect(handlerA).not.toHaveBeenCalled()
    expect(handlerB).toHaveBeenCalledTimes(1)
  })
    it("un abonnement encore en cours quand disconnect est appelé ne pose aucun écouteur", async () => {
    const { useEcho } = await load()
    const handler = vi.fn()
    const api = useEcho()

    const pending = api.subscribeKitchen('r1', { 'kitchen.order.updated': handler })
    api.disconnect() // l'écran est quitté avant la fin de l'abonnement

    expect(await pending).toBeNull()
    expect(api.connected.value).toBe(false)
    expect(fake.instances[0].channels).toEqual({})
  })

  it('le même composant peut se réabonner après un disconnect', async () => {
    const { useEcho } = await load()
    const handler = vi.fn()
    const api = useEcho()

    await api.subscribeKitchen('r1', { 'kitchen.order.updated': handler })
    api.disconnect()
    await api.subscribeKitchen('r2', { 'kitchen.order.updated': handler })

    fake.instances[0].channels['kitchen.r1'].emit('.kitchen.order.updated', { id: 'x' })
    expect(handler).not.toHaveBeenCalled()

    fake.instances[0].channels['kitchen.r2'].emit('.kitchen.order.updated', { id: 'o1' })
    expect(handler).toHaveBeenCalledTimes(1)
    expect(api.connected.value).toBe(true)
  })
    it("Reverb indisponible : un avertissement, mais la connexion n'est pas coupée (pusher-js réessaie seul)", async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { useEcho } = await load()

    await useEcho().subscribeKitchen('r1', {})
    fake.instances[0].connectionHandlers.unavailable()

    expect(warn).toHaveBeenCalledTimes(1)
    expect(fake.instances[0].connector.pusher.disconnect).not.toHaveBeenCalled()

    // La connexion est conservée : un nouvel abonnement n'en rouvre pas une autre
    await useEcho().subscribeRestaurant('r1', {})
    expect(fake.instances).toHaveLength(1)

    warn.mockRestore()
  })

  it("navigateur sans WebSocket (failed) : connexion fermée, une nouvelle sera ouverte à l'abonnement suivant", async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { useEcho } = await load()

    await useEcho().subscribeKitchen('r1', {})
    fake.instances[0].connectionHandlers.failed()

    expect(fake.instances[0].connector.pusher.disconnect).toHaveBeenCalledTimes(1)

    await useEcho().subscribeKitchen('r1', {})
    expect(fake.instances).toHaveLength(2)

    warn.mockRestore()
  })
})
