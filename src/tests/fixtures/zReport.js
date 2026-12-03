export const zReportLive = {
  date: '2026-11-30',
  closed: false,
  next_sequence_number: 1,
  next_sequence_code: 'Z-20261130-0001',
  restaurant: { name: 'Chez Awa', ifu: '0201810034567', rccm: 'CI-ABJ-2022-B-12345', phone: '+22997001122', address: 'Cotonou' },
  total_orders: 4,
  paid_orders: 1,
  total_revenue: 20418,
  total_paid: 20418,
  total_subtotal: 16600,
  total_tax: 2988,
  total_service_charge: 830,
  payment_breakdown: [
    { key: 'cash', label: 'Espèces', amount: 0, count: 0 },
    { key: 'mtn_momo', label: 'MTN MoMo', amount: 0, count: 0 },
    { key: 'moov_money', label: 'Moov Money', amount: 20418, count: 1 },
    { key: 'celtiis_cash', label: 'Celtiis Cash', amount: 0, count: 0 },
    { key: 'card', label: 'Carte bancaire', amount: 0, count: 0 },
  ],
  unclosed_orders: 3,
  unclosed_amount: 57810,
  guests_count: 2,
  cash_drawer: {
    sessions_count: 0, open_sessions_count: 0, opening_balance: 0, cash_sales: 0,
    movements_in: 0, movements_out: 0, expected_balance: 0, counted_balance: null, difference: null,
  },
  tickets: [
    {
      order_id: 'o9', order_number: 'ORD-9', table_number: '8', waiter_name: 'Jean Serveur',
      opened_at: '2026-10-29T11:30:00Z', paid_at: '2026-10-29T12:30:00Z', total: 20418,
      payments: [{ method: 'mobile_money', operator: 'moov_money', reference: 'TX-MOOV-994821', amount: 20418 }],
    },
  ],
}

// Une session de caisse ouverte : fond 50 000, ventes 9 840, retrait 1 000
export const zReportDrawer = {
  ...zReportLive,
  cash_drawer: {
    sessions_count: 1, open_sessions_count: 1, opening_balance: 50000, cash_sales: 9840,
    movements_in: 0, movements_out: 1000, expected_balance: 58840, counted_balance: null, difference: null,
  },
}

export const zReportClosed = {
  ...zReportDrawer,
  closed: true,
  sequence_number: 1,
  sequence_code: 'Z-20261130-0001',
  closed_at: '2026-11-30T11:12:30Z',
  closed_by_name: 'Awa Koffi',
  cash_drawer: { ...zReportDrawer.cash_drawer, open_sessions_count: 0, counted_balance: 58000, difference: -840 },
}

export const closedList = [
  {
    id: 'z1', code: 'Z-20261130-0001', date: '2026-11-30', sequence_number: 1,
    total_revenue: 20418, total_subtotal: 16600, total_tax: 2988, total_service_charge: 830,
    paid_orders: 1, ifu: '0201810034567', closed_at: '2026-11-30T11:14:02Z',
    closed_by: { id: 'u1', name: 'Awa Koffi', role: 'admin' },
  },
]
