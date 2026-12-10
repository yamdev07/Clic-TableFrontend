import { describe, it, expect } from 'vitest'
import { recentOrderRows } from '@/utils/dashboardDisplay'
import { placeLabel } from '@/utils/ordersDisplay'

describe("espace de la table : tableau de bord et commandes", () => {
  const row = (extra) => ({
    id: 'o1', order_number: 'ORD-1', table_number: '3', server_name: 'Awa', total: 1000,
    status: 'paid', created_at: '2026-12-02T09:35:09+00:00', ...extra,
  })

  it("le tableau de bord indique l'espace", () => {
    expect(recentOrderRows([row({ table_space: 'Terrasse' })])[0].place).toBe('Table 3 · Terrasse')
  })

  it("sans espace, le libellé du tableau de bord ne change pas", () => {
    expect(recentOrderRows([row({})])[0].place).toBe('Table 3')
    expect(recentOrderRows([row({ table_number: null })])[0].takeaway).toBe(true)
  })

  it("les commandes indiquent l'espace", () => {
    expect(placeLabel({ type: 'dine_in', table: { number: '3', space: 'Terrasse' } })).toBe('Table 3 · Terrasse')
    expect(placeLabel({ type: 'dine_in', table: { number: '3' } })).toBe('Table 3')
    expect(placeLabel({ type: 'takeaway', table: null })).toBe('À emporter')
  })
})
