import { describe, it, expect } from 'vitest'
import { archiveToReport, historyRows, zReportView } from '@/utils/zReport'
import { closedList, zReportClosed, zReportDrawer, zReportLive } from '@/tests/fixtures/zReport'

describe('zReportView : rapport en direct', () => {
  const view = zReportView(zReportLive)

  it('annonce la séquence prévisionnelle et l’identité fiscale', () => {
    expect(view).toMatchObject({
      closed: false,
      status: 'Journée non clôturée',
      badge: 'Séquence N° 1 · Z-20261130-0001',
      code: 'Z-20261130-0001',
      sequenceNumber: 1,
      identity: 'Chez Awa · IFU : 0201810034567 · Cotonou',
      dateLabel: 'lundi 30 novembre 2026',
      dateRaw: '2026-11-30',
      closedInfo: null,
      openSessionsWarning: '',
    })
  })

  it('construit les quatre cartes avec les chiffres du backend', () => {
    expect(view.cards).toEqual([
      { key: 'total', title: 'CA Total Encaissé (TTC)', value: '20 418 F CFA', caption: '1 ticket(s) clôturé(s)' },
      { key: 'ht', title: 'Base HT & TVA 18%', value: '16 600 F CFA', suffix: 'HT', caption: 'TVA : 2 988 F CFA' },
      { key: 'cash', title: 'Espèces en Caisse (Tiroir)', value: '0 F CFA', caption: 'Aucune session de caisse · Ventes 0 F CFA' },
      { key: 'mobile', title: 'Mobile Money Encaissé', value: '20 418 F CFA', caption: 'MTN, Moov & Celtiis réunis' },
    ])
    expect(view.totalsCards.map((card) => [card.key, card.value])).toEqual([
      ['ttc', '20 418 F CFA'], ['ht', '16 600 F CFA'], ['tax', '2 988 F CFA'], ['service', '830 F CFA'],
    ])
  })

  it('répartit les règlements par canal, carte bancaire comprise', () => {
    expect(view.channels).toHaveLength(5)
    expect(view.channels[2]).toMatchObject({
      key: 'moov_money', label: 'Moov Money', count: 1, amount: '20 418 F CFA',
      percent: 100, percentLabel: '100%', percentPrecise: '100.0%', isOperator: true,
    })
    expect(view.channels[0]).toMatchObject({ key: 'cash', percent: 0, percentLabel: '0%', isOperator: false })
    expect(view.channels[4].label).toBe('Carte bancaire')
  })

  it('décrit le journal des tickets', () => {
    expect(view.tickets).toEqual([
      {
        orderNumber: '#ORD-9', time: '29/10/2026 à 13:30', place: 'Table 8', waiter: 'Jean Serveur',
        payment: 'Mobile Money (Moov Money)', reference: 'TX-MOOV-994821', amount: '20 418 F CFA',
      },
    ])
  })

  it('calcule les indicateurs et signale les commandes non soldées', () => {
    expect(view.kpis).toEqual({ tickets: '1', average: '20 418 F CFA', guests: '2' })
    expect(view.unclosed).toEqual({ count: 3, amount: '57 810 F CFA' })
  })

  it('sans session de caisse, le dit au lieu d’afficher un écart', () => {
    expect(view.drawerStatus).toEqual({ tone: 'muted', label: 'Aucune session de caisse aujourd’hui' })
    expect(view.drawerLines).toEqual([])
    expect(view.drawerTotal).toBeNull()
  })
})

describe('zReportView : tiroir de caisse', () => {
  it('une session ouverte : espèces attendues, avertissement et écart en attente', () => {
    const view = zReportView(zReportDrawer)

    expect(view.cards[2]).toEqual({
      key: 'cash', title: 'Espèces en Caisse (Tiroir)', value: '58 840 F CFA', caption: 'Fond 50 000 F CFA + Ventes 9 840 F CFA',
    })
    expect(view.drawerStatus).toEqual({ tone: 'muted', label: 'Écart : en attente du comptage de clôture' })
    expect(view.openSessionsWarning).toBe('1 session(s) de caisse encore ouverte(s) : clôturez-les avant le Rapport Z.')
    expect(view.drawerLines.map((line) => [line.label, line.value])).toEqual([
      ['Fond d’ouverture de caisse :', '50 000 F CFA'],
      ['+ Espèces physiques encaissées :', '+9 840 F CFA'],
      ['- Retraits de caisse :', '-1 000 F CFA'],
    ])
    expect(view.drawerTotal).toEqual({ label: 'SOLDE THÉORIQUE EN TIROIR :', value: '58 840 F CFA' })
  })

  it('l’écart est conforme, en manquant ou en excédent', () => {
    const withDifference = (difference) =>
      zReportView({ ...zReportDrawer, cash_drawer: { ...zReportDrawer.cash_drawer, open_sessions_count: 0, counted_balance: 1, difference } })

    expect(withDifference(0).drawerStatus).toEqual({ tone: 'ok', label: 'Écart théorique : 0 F CFA (Conforme)' })
    expect(withDifference(-840).drawerStatus).toEqual({ tone: 'missing', label: 'Écart de caisse : -840 F CFA' })
    expect(withDifference(100).drawerStatus).toEqual({ tone: 'surplus', label: 'Écart de caisse : +100 F CFA' })
  })
})

describe('zReportView : rapport clôturé et cas limites', () => {
  it('une clôture affiche son code, l’heure et la personne', () => {
    const view = zReportView(zReportClosed)

    expect(view).toMatchObject({
      closed: true,
      status: 'Clôturé',
      badge: 'Séquence N° 1 · Z-20261130-0001',
      closedInfo: { at: '12:12', by: 'Awa Koffi' },
      openSessionsWarning: '',
    })
    expect(view.counted).toBe('58 000 F CFA')
  })

  it('ne casse pas et n’invente rien sans données', () => {
    expect(zReportView(null)).toBeNull()
    expect(zReportView([])).toBeNull()

    const empty = zReportView({})
    expect(empty.badge).toBe('')
    expect(empty.cards[0].value).toBe('0 F CFA')
    expect(empty.kpis.average).toBe('—')
    expect(empty.tickets).toEqual([])
  })
})

describe('archiveToReport', () => {
  it('reconstitue un rapport archivé à partir de GET /stats/z-report/closed/{id}', () => {
    const report = archiveToReport({
      id: 'z1', code: 'Z-20261130-0001', sequence_number: 1, cash_counted: 58000, cash_difference: -840,
      closed_at: '2026-11-30T11:12:30Z', closed_by: { id: 'u1', name: 'Awa Koffi' },
      snapshot: { date: '2026-11-30', total_revenue: 20418 },
    })

    expect(report).toMatchObject({
      date: '2026-11-30', total_revenue: 20418, closed: true, sequence_code: 'Z-20261130-0001',
      sequence_number: 1, closed_by_name: 'Awa Koffi', cash_difference: -840,
    })
    expect(archiveToReport(null)).toBeNull()
  })
})

describe('historyRows', () => {
  it('décrit chaque clôture archivée', () => {
    expect(historyRows(closedList)).toEqual([
      {
        id: 'z1', code: 'Z-20261130-0001', sequenceLabel: 'Séquence N° 1', dateLabel: '30/11/2026', closedAt: '12:14',
        closedBy: 'Awa Koffi', ifu: '0201810034567', ht: '16 600 F CFA', tax: '2 988 F CFA', service: '830 F CFA',
        total: '20 418 F CFA', tickets: '1 ticket(s)',
      },
    ])
  })

  it('une ancienne clôture sans totaux affiche un tiret', () => {
    const [row] = historyRows([{ id: 'z0', code: 'Z-1', date: '2026-10-01', sequence_number: 1 }])

    expect(row).toMatchObject({ ht: '—', total: '—', tickets: '0 ticket(s)', closedBy: '' })
  })
})
