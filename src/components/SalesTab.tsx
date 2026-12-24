import { Pencil, ReceiptText, Search, Trash2, User } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { PaymentMethod, Sale } from '../types'
import {
  formatDateShort,
  formatMoney,
  getSaleMargin,
  getSaleProfit,
  getSaleTotal,
  PAYMENT_LABELS,
} from '../utils/format'

interface SalesTabProps {
  sales: Sale[]
  currencySymbol: string
  onEditSale: (sale: Sale) => void
  onDeleteSale: (saleId: string) => void
  onNewSale: () => void
}

const METHOD_FILTERS: { value: PaymentMethod | 'all'; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'tarjeta', label: 'Tarjeta' },
  { value: 'fiado', label: 'Fiado' },
]

export function SalesTab({
  sales,
  currencySymbol,
  onEditSale,
  onDeleteSale,
  onNewSale,
}: SalesTabProps) {
  const [query, setQuery] = useState('')
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | 'all'>('all')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sales
      .filter((s) => {
        if (methodFilter !== 'all' && s.paymentMethod !== methodFilter) return false
        if (!q) return true
        return (
          s.description.toLowerCase().includes(q) ||
          (s.clientName ?? '').toLowerCase().includes(q) ||
          (s.notes ?? '').toLowerCase().includes(q)
        )
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  }, [sales, query, methodFilter])

  const totals = useMemo(() => {
    let rev = 0
    let prof = 0
    for (const s of filtered) {
      rev += getSaleTotal(s)
      prof += getSaleProfit(s)
    }
    return { rev, prof }
  }, [filtered])

  return (
    <>
      <div className="search-box">
        <Search size={17} />
        <input
          id="sales-search-input"
          type="search"
          className="search-input"
          placeholder="Buscar por producto, cliente o nota..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="chip-row" role="tablist" aria-label="Filtrar por método de pago">
        {METHOD_FILTERS.map((m) => (
          <button
            key={m.value}
            type="button"
            className={`chip ${methodFilter === m.value ? 'active' : ''}`}
            onClick={() => setMethodFilter(m.value)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="summary-mini-grid">
        <div className="mini-stat">
          <div className="mini-stat-label">Total mostrado ({filtered.length})</div>
          <div className="mini-stat-value tabular">{formatMoney(totals.rev, currencySymbol)}</div>
        </div>
        <div className="mini-stat">
          <div className="mini-stat-label">Ganancia mostrada</div>
          <div className="mini-stat-value profit tabular">
            {formatMoney(totals.prof, currencySymbol)}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon">
            <ReceiptText size={22} />
          </div>
          <h2 className="empty-title">Sin ventas encontradas</h2>
          <p className="empty-desc">
            {sales.length === 0
              ? 'Registrá tu primera venta para empezar a trackear tus ganancias.'
              : 'Probá limpiando los filtros o la búsqueda.'}
          </p>
          {sales.length === 0 && (
            <button type="button" className="btn btn-primary btn-sm" onClick={onNewSale}>
              Nueva venta
            </button>
          )}
        </div>
      ) : (
        <div className="sale-list">
          {filtered.map((sale) => {
            const total = getSaleTotal(sale)
            const profit = getSaleProfit(sale)
            const margin = getSaleMargin(sale)
            return (
              <article key={sale.id} className="sale-item">
                <div className="sale-item-top">
                  <div style={{ minWidth: 0 }}>
                    <h3 className="sale-desc">{sale.description}</h3>
                    <p className="sale-sub tabular">
                      {sale.quantity} u. × {formatMoney(sale.unitPrice, currencySymbol)}
                      {sale.unitCost > 0
                        ? ` · Costo ${formatMoney(sale.unitCost, currencySymbol)}`
                        : ' · Sin costo cargado'}
                    </p>
                    <p className="sale-sub">{formatDateShort(sale.date)}</p>
                    {sale.notes && (
                      <p className="sale-sub" style={{ fontStyle: 'italic' }}>
                        “{sale.notes}”
                      </p>
                    )}
                  </div>
                  <div className="sale-amounts tabular">
                    <span className="sale-total">{formatMoney(total, currencySymbol)}</span>
                    <span className={`sale-profit-badge ${profit < 0 ? 'negative' : ''}`}>
                      {profit >= 0 ? '+' : ''}
                      {formatMoney(profit, currencySymbol)} ({margin.toFixed(0)}%)
                    </span>
                  </div>
                </div>
                <div className="sale-item-bottom">
                  <div className="sale-tags">
                    <span className={`badge ${sale.paymentMethod}`}>
                      {PAYMENT_LABELS[sale.paymentMethod]}
                    </span>
                    {sale.clientName && (
                      <span className="badge client">
                        <User size={11} />
                        {sale.clientName}
                      </span>
                    )}
                  </div>
                  <div className="sale-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Editar venta ${sale.description}`}
                      onClick={() => onEditSale(sale)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      aria-label={`Eliminar venta ${sale.description}`}
                      onClick={() => onDeleteSale(sale.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}
