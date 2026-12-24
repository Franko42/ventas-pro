import { ArrowUpRight, Clock, TrendingUp, Users, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Client, ClientPayment, PaymentMethod, PeriodFilter, Sale } from '../types'
import {
  formatCompactMoney,
  formatDateShort,
  formatMoney,
  getSaleCost,
  getSaleMargin,
  getSaleProfit,
  getSaleTotal,
  isInPeriod,
  PAYMENT_LABELS,
} from '../utils/format'

interface DashboardTabProps {
  sales: Sale[]
  clients: Client[]
  payments: ClientPayment[]
  currencySymbol: string
  onGoToSales: () => void
  onGoToClients: () => void
  onNewSale: () => void
  onLoadSampleData: () => void
}

interface ChartBucket {
  key: string
  label: string
  revenue: number
  profit: number
}

const PERIOD_OPTIONS: { value: PeriodFilter; label: string }[] = [
  { value: 'today', label: 'Hoy' },
  { value: 'week', label: 'Últimos 7 días' },
  { value: 'month', label: 'Este mes' },
  { value: 'all', label: 'Todo' },
]

export function DashboardTab({
  sales,
  clients,
  payments,
  currencySymbol,
  onGoToSales,
  onGoToClients,
  onNewSale,
  onLoadSampleData,
}: DashboardTabProps) {
  const [period, setPeriod] = useState<PeriodFilter>('month')
  const [selectedBucketKey, setSelectedBucketKey] = useState<string | null>(null)

  const filteredSales = useMemo(
    () => sales.filter((s) => isInPeriod(s.date, period)),
    [sales, period],
  )

  const metrics = useMemo(() => {
    let revenue = 0
    let cost = 0
    let profit = 0
    const byMethod: Record<PaymentMethod, { total: number; count: number }> = {
      efectivo: { total: 0, count: 0 },
      transferencia: { total: 0, count: 0 },
      tarjeta: { total: 0, count: 0 },
      fiado: { total: 0, count: 0 },
    }

    for (const s of filteredSales) {
      const t = getSaleTotal(s)
      const c = getSaleCost(s)
      const p = t - c
      revenue += t
      cost += c
      profit += p
      byMethod[s.paymentMethod].total += t
      byMethod[s.paymentMethod].count += 1
    }

    const margin = revenue > 0 ? (profit / revenue) * 100 : 0
    return { revenue, cost, profit, margin, byMethod }
  }, [filteredSales])

  const pendingFiado = useMemo(() => {
    const clientDebt = new Map<string, number>()
    for (const s of sales) {
      if (s.paymentMethod === 'fiado' && s.clientId) {
        clientDebt.set(s.clientId, (clientDebt.get(s.clientId) ?? 0) + getSaleTotal(s))
      }
    }
    for (const p of payments) {
      clientDebt.set(p.clientId, (clientDebt.get(p.clientId) ?? 0) - p.amount)
    }
    let total = 0
    let count = 0
    for (const bal of clientDebt.values()) {
      if (bal > 0.01) {
        total += bal
        count += 1
      }
    }
    return { total, count }
  }, [sales, payments])

  const [referenceDate] = useState(() => new Date())

  const chartBuckets = useMemo<ChartBucket[]>(() => {
    const now = referenceDate

    if (period === 'today') {
      const slots = [
        { key: '0-8', label: '00-08h', min: 0, max: 8 },
        { key: '8-12', label: '08-12h', min: 8, max: 12 },
        { key: '12-16', label: '12-16h', min: 12, max: 16 },
        { key: '16-20', label: '16-20h', min: 16, max: 20 },
        { key: '20-24', label: '20-24h', min: 20, max: 24 },
      ]
      return slots.map((slot) => {
        let revenue = 0
        let profit = 0
        for (const s of filteredSales) {
          const h = new Date(s.date).getHours()
          if (h >= slot.min && h < slot.max) {
            revenue += getSaleTotal(s)
            profit += getSaleProfit(s)
          }
        }
        return { key: slot.key, label: slot.label, revenue, profit }
      })
    }

    if (period === 'week') {
      const buckets: ChartBucket[] = []
      const dayFmt = new Intl.DateTimeFormat('es-AR', { weekday: 'short' })
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now)
        d.setDate(now.getDate() - i)
        const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
        let revenue = 0
        let profit = 0
        for (const s of filteredSales) {
          const sd = new Date(s.date)
          if (
            sd.getFullYear() === d.getFullYear() &&
            sd.getMonth() === d.getMonth() &&
            sd.getDate() === d.getDate()
          ) {
            revenue += getSaleTotal(s)
            profit += getSaleProfit(s)
          }
        }
        buckets.push({
          key,
          label: dayFmt.format(d).replace('.', ''),
          revenue,
          profit,
        })
      }
      return buckets
    }

    if (period === 'month') {
      const weeks = [
        { key: 's1', label: 'Sem 1', min: 1, max: 7 },
        { key: 's2', label: 'Sem 2', min: 8, max: 14 },
        { key: 's3', label: 'Sem 3', min: 15, max: 21 },
        { key: 's4', label: 'Sem 4', min: 22, max: 31 },
      ]
      return weeks.map((w) => {
        let revenue = 0
        let profit = 0
        for (const s of filteredSales) {
          const day = new Date(s.date).getDate()
          if (day >= w.min && day <= w.max) {
            revenue += getSaleTotal(s)
            profit += getSaleProfit(s)
          }
        }
        return { key: w.key, label: w.label, revenue, profit }
      })
    }

    // 'all': last 6 months
    const monthFmt = new Intl.DateTimeFormat('es-AR', { month: 'short' })
    const buckets: ChartBucket[] = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = `${d.getFullYear()}-${d.getMonth()}`
      let revenue = 0
      let profit = 0
      for (const s of sales) {
        const sd = new Date(s.date)
        if (sd.getFullYear() === d.getFullYear() && sd.getMonth() === d.getMonth()) {
          revenue += getSaleTotal(s)
          profit += getSaleProfit(s)
        }
      }
      buckets.push({
        key,
        label: monthFmt.format(d).replace('.', ''),
        revenue,
        profit,
      })
    }
    return buckets
  }, [filteredSales, period, referenceDate, sales])

  const maxChartVal = useMemo(() => {
    const vals = chartBuckets.flatMap((b) => [b.revenue, Math.max(0, b.profit)])
    return Math.max(...vals, 1)
  }, [chartBuckets])

  const selectedBucket = useMemo(() => {
    if (!selectedBucketKey) return null
    return chartBuckets.find((b) => b.key === selectedBucketKey) ?? null
  }, [chartBuckets, selectedBucketKey])

  const recentSales = useMemo(
    () =>
      sales
        .slice()
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 4),
    [sales],
  )

  return (
    <>
      <div className="chip-row" role="tablist" aria-label="Período de métricas">
        {PERIOD_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={period === opt.value}
            className={`chip ${period === opt.value ? 'active' : ''}`}
            onClick={() => {
              setPeriod(opt.value)
              setSelectedBucketKey(null)
            }}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Hero KPI Card */}
      <section className="hero-card" aria-label="Resumen de ganancias">
        <div className="hero-top">
          <span className="hero-label">Ganancia neta</span>
          <span className="hero-margin-pill tabular">
            <TrendingUp size={13} />
            {metrics.margin.toFixed(1)}% margen
          </span>
        </div>
        <p className="hero-profit tabular">{formatMoney(metrics.profit, currencySymbol)}</p>
        <div className="hero-metrics-grid">
          <div>
            <span className="hero-metric-label">Ventas ({filteredSales.length})</span>
            <span className="hero-metric-value tabular">
              {formatCompactMoney(metrics.revenue, currencySymbol)}
            </span>
          </div>
          <div>
            <span className="hero-metric-label">Costos</span>
            <span className="hero-metric-value tabular">
              {formatCompactMoney(metrics.cost, currencySymbol)}
            </span>
          </div>
          <div>
            <span className="hero-metric-label">Ticket prom.</span>
            <span className="hero-metric-value tabular">
              {formatCompactMoney(
                filteredSales.length ? metrics.revenue / filteredSales.length : 0,
                currencySymbol,
              )}
            </span>
          </div>
        </div>
      </section>

      {/* Pending Fiado Alert */}
      {pendingFiado.total > 0 && (
        <div
          className="fiado-strip"
          role="button"
          tabIndex={0}
          onClick={onGoToClients}
          onKeyDown={(e) => e.key === 'Enter' && onGoToClients()}
        >
          <div className="fiado-strip-left">
            <div className="fiado-strip-icon">
              <Users size={18} />
            </div>
            <div>
              <p className="fiado-strip-title">Cuentas por cobrar (Fiado)</p>
              <p className="fiado-strip-sub">
                {pendingFiado.count} {pendingFiado.count === 1 ? 'cliente con saldo' : 'clientes con saldo'}
              </p>
            </div>
          </div>
          <span className="fiado-strip-amount tabular">
            {formatMoney(pendingFiado.total, currencySymbol)}
          </span>
        </div>
      )}

      {/* Empty Welcome Helper */}
      {sales.length === 0 ? (
        <section className="card empty-state">
          <div className="empty-icon">
            <Wallet size={24} />
          </div>
          <h2 className="empty-title">Todavía no registraste ventas</h2>
          <p className="empty-desc">
            Tocá el botón <strong>+ Venta</strong> para cargar tu primera venta y ver tu ganancia en tiempo real.
          </p>
          <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={onNewSale}>
              Registrar primera venta
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onLoadSampleData}>
              Cargar datos de ejemplo
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Sales vs Profit Chart */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Ventas vs. Ganancia</h2>
              <div className="chart-legend">
                <span>
                  <i className="legend-dot" style={{ background: '#94a3b8' }} />
                  Ventas
                </span>
                <span>
                  <i className="legend-dot" style={{ background: '#10b981' }} />
                  Ganancia
                </span>
              </div>
            </div>

            {selectedBucket && (
              <div className="chart-selected-bar tabular">
                <strong>{selectedBucket.label}</strong>
                <span>
                  Ventas: <strong>{formatMoney(selectedBucket.revenue, currencySymbol)}</strong> · Ganancia:{' '}
                  <strong style={{ color: 'var(--emerald-700)' }}>
                    {formatMoney(selectedBucket.profit, currencySymbol)}
                  </strong>
                </span>
              </div>
            )}

            <div className="chart-bars">
              {chartBuckets.map((b) => {
                const revH = Math.max(4, Math.round((b.revenue / maxChartVal) * 100))
                const profH = Math.max(4, Math.round((Math.max(0, b.profit) / maxChartVal) * 100))
                const isSelected = selectedBucketKey === b.key
                return (
                  <button
                    key={b.key}
                    type="button"
                    className={`chart-col ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelectedBucketKey(isSelected ? null : b.key)}
                    aria-label={`${b.label}: ventas ${formatMoney(b.revenue, currencySymbol)}, ganancia ${formatMoney(b.profit, currencySymbol)}`}
                  >
                    <div className="chart-pair">
                      <div className="bar-rev" style={{ height: `${b.revenue > 0 ? revH : 3}%` }} />
                      <div className="bar-prof" style={{ height: `${b.profit > 0 ? profH : 3}%` }} />
                    </div>
                    <span className="chart-x-label">{b.label}</span>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Payment Method Breakdown */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Por método de pago</h2>
              <span className="breakdown-count">{clients.length} clientes</span>
            </div>
            <div className="breakdown-list">
              {(['efectivo', 'transferencia', 'tarjeta', 'fiado'] as PaymentMethod[]).map((method) => {
                const entry = metrics.byMethod[method]
                const pct = metrics.revenue > 0 ? (entry.total / metrics.revenue) * 100 : 0
                return (
                  <div key={method} className="breakdown-row">
                    <div className="breakdown-meta">
                      <span className="breakdown-label">
                        {PAYMENT_LABELS[method]}
                        <span className="breakdown-count">({entry.count})</span>
                      </span>
                      <span className="breakdown-amount tabular">
                        {formatMoney(entry.total, currencySymbol)}
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${method}`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Recent Sales */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Últimas ventas</h2>
              <button type="button" className="card-link" onClick={onGoToSales}>
                Ver todas <ArrowUpRight size={13} style={{ verticalAlign: '-2px' }} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recentSales.map((sale) => {
                const total = getSaleTotal(sale)
                const profit = getSaleProfit(sale)
                const margin = getSaleMargin(sale)
                return (
                  <div
                    key={sale.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      paddingBottom: 10,
                      borderBottom: '1px solid var(--border-light)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <p className="sale-desc" style={{ fontSize: 13.5 }}>
                        {sale.description}
                      </p>
                      <p className="sale-sub" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={11} />
                        {formatDateShort(sale.date)} · {PAYMENT_LABELS[sale.paymentMethod]}
                      </p>
                    </div>
                    <div className="sale-amounts tabular">
                      <span className="sale-total" style={{ fontSize: 14 }}>
                        {formatMoney(total, currencySymbol)}
                      </span>
                      <span className={`sale-profit-badge ${profit < 0 ? 'negative' : ''}`}>
                        {profit >= 0 ? '+' : ''}
                        {formatMoney(profit, currencySymbol)} ({margin.toFixed(0)}%)
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        </>
      )}
    </>
  )
}
