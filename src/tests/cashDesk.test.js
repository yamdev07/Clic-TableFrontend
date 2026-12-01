import { describe, it, expect } from 'vitest'
import { drawerSummary, headerLabels, kpiCards, registerCard } from '@/utils/cashDisplay'

const summary = {
  sales_today: 78228,
  orders_today_count: 4,
  collected_today: 20418,
  payments_count: 1,
  open_orders_amount: 57810,
  open_orders_count: 3,
}

const closedRegister = {
  id: 'c2',
  name: 'Caisse Bar',
  code: 'CAISSE-02',
  location: 'Comptoir Bar',
  open_session: null,
  closed_sessions_count: 1,
}

const openRegister = {
  id: 'c1',
  name: 'Caisse Principale',
  code: 'CAISSE-01',
  location: 'Accueil & Salle Principale',
  closed_sessions_count: 2,
  open_session: {
    code: 'SC-20261130-001',
    opening_balance: 50000,
    expected_balance: 50000,
    movements_in: 0,
    movements_out: 0,
  },
}

describe('kpiCards', () => {
  it('construit les trois cartes avec les chiffres du backend', () => {
    expect(kpiCards(summary)).toEqual([
      { key: 'sales', tone: 'brand', title: 'Chiffre d’affaires du jour', value: '78 228 F CFA', caption: '4 commande(s) active(s)' },
      { key: 'collected', tone: 'success', title: 'Encaissé & enregistré', value: '20 418 F CFA', caption: '1 ticket(s) réglé(s)' },
      { key: 'pending', tone: 'gold', title: 'En attente d’encaissement', value: '57 810 F CFA', caption: '3 commande(s) ouverte(s)' },
    ])
  })

  it('n’invente rien tant que les chiffres ne sont pas chargés', () => {
    for (const card of [...kpiCards(summary, false), ...kpiCards({}, true)]) {
      expect(card.value).toBe('')
      expect(card.caption).toBe('')
    }
  })

  it('affiche un zéro réel', () => {
    const card = kpiCards({ ...summary, open_orders_amount: 0, open_orders_count: 0 })[2]

    expect(card.value).toBe('0 F CFA')
    expect(card.caption).toBe('0 commande(s) ouverte(s)')
  })
})

describe('drawerSummary', () => {
  it('une session ouverte autorise les espèces', () => {
    expect(drawerSummary([openRegister, closedRegister], true)).toEqual({
      registersCount: 2,
      openCount: 1,
      archivedCount: 3,
      tone: 'ok',
      badge: '1 session(s) ouverte(s) · Espèces autorisées',
      subtitle: '2 caisse(s) configurée(s) · 3 rapport(s) archivé(s)',
    })
  })

  it('sans session et avec session exigée, les espèces sont bloquées', () => {
    expect(drawerSummary([closedRegister], true)).toMatchObject({
      tone: 'danger',
      openCount: 0,
      badge: 'Aucune session ouverte · Espèces bloquées',
      subtitle: 'Ouvrez une session en déclarant le fond initial pour autoriser les paiements en espèces.',
    })
  })

  it('sans session et sans exigence, le texte le dit', () => {
    const result = drawerSummary([closedRegister], false)

    expect(result.tone).toBe('warn')
    expect(result.badge).toBe('Aucune session ouverte')
    expect(result.subtitle).toContain('sans session')
  })

  it('n’affiche rien tant que le réglage est inconnu', () => {
    expect(drawerSummary([closedRegister], null)).toMatchObject({ tone: 'unknown', badge: '', subtitle: '' })
    expect(drawerSummary([closedRegister])).toMatchObject({ tone: 'unknown', badge: '' })
  })

  it('gère une liste de caisses vide', () => {
    expect(drawerSummary([], true)).toMatchObject({ registersCount: 0, openCount: 0, archivedCount: 0 })
  })
})

describe('registerCard', () => {
  it('décrit une caisse fermée avec son emplacement', () => {
    expect(registerCard(closedRegister)).toMatchObject({
      id: 'c2',
      name: 'Caisse Bar',
      isOpen: false,
      statusLabel: 'Fermée',
      location: 'Comptoir Bar',
      balance: '',
      sessionCode: '',
    })
  })

  it('décrit une caisse ouverte avec son solde théorique', () => {
    expect(registerCard(openRegister)).toMatchObject({
      isOpen: true,
      statusLabel: 'Ouverte',
      balance: '50 000 F CFA',
      opening: '50 000 F CFA',
      movementsIn: '+0 F CFA',
      movementsOut: '-0 F CFA',
      sessionCode: 'SC-20261130-001',
    })
  })

  it('sans emplacement, la carte le dit', () => {
    expect(registerCard({ ...closedRegister, location: null }).location).toBe('Aucune session active')
  })
})

describe('headerLabels', () => {
  it('construit les libellés de l’en-tête', () => {
    expect(headerLabels(1, 0)).toEqual({ pending: '1 demande(s) en attente', drawer: 'Fond de caisse (0 ouverte)' })
    expect(headerLabels(0, 1).drawer).toBe('Fond de caisse (1 ouverte)')
    expect(headerLabels(3, 2).drawer).toBe('Fond de caisse (2 ouvertes)')
  })
})
