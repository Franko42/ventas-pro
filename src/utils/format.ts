import type { PaymentMethod, PeriodFilter, Sale } from '../types'

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  fiado: 'Fiado',
}

export function formatMoney(amount: number, symbol = '$'): string {
  const isNeg = amount < 0
  const abs = Math.abs(amount)
  const formatted = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(abs)
  return `${isNeg ? '-' : ''}${symbol}${formatted}`
}

export function formatCompactMoney(amount: number, symbol = '$'): string {
  const abs = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''
  if (abs >= 1_000_000) {
    return `${sign}${symbol}${(abs / 1_000_000).toFixed(1).replace('.0', '')}M`
  }
  if (abs >= 1_000) {
    return `${sign}${symbol}${(abs / 1_000).toFixed(1).replace('.0', '')}k`
  }
  return `${sign}${symbol}${Math.round(abs)}`
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso)
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export function formatDateOnly(iso: string): string {
  const d = new Date(iso)
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)
}

export function toLocalDateTimeInputValue(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function getSaleTotal(sale: Pick<Sale, 'quantity' | 'unitPrice'>): number {
  return sale.quantity * sale.unitPrice
}

export function getSaleCost(sale: Pick<Sale, 'quantity' | 'unitCost'>): number {
  return sale.quantity * sale.unitCost
}

export function getSaleProfit(sale: Pick<Sale, 'quantity' | 'unitPrice' | 'unitCost'>): number {
  return getSaleTotal(sale) - getSaleCost(sale)
}

export function getSaleMargin(sale: Pick<Sale, 'quantity' | 'unitPrice' | 'unitCost'>): number {
  const total = getSaleTotal(sale)
  if (total <= 0) return 0
  return (getSaleProfit(sale) / total) * 100
}

export function isInPeriod(isoDate: string, period: PeriodFilter): boolean {
  if (period === 'all') return true
  const date = new Date(isoDate)
  const now = new Date()

  if (period === 'today') {
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
    )
  }

  if (period === 'week') {
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - 6)
    return date >= start
  }

  if (period === 'month') {
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()
  }

  return true
}

export function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return ''
  const mb = bytes / (1024 * 1024)
  if (mb >= 1) return `${mb.toFixed(1)} MB`
  return `${Math.round(bytes / 1024)} KB`
}

/**
 * Compares two semver strings (e.g. "1.0.1" vs "1.0.0", ignoring leading "v").
 * Returns 1 if a > b, -1 if a < b, 0 if equal.
 */
export function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((part) => Number.parseInt(part, 10) || 0)

  const pa = parse(a)
  const pb = parse(b)
  const len = Math.max(pa.length, pb.length, 3)

  for (let i = 0; i < len; i++) {
    const na = pa[i] ?? 0
    const nb = pb[i] ?? 0
    if (na > nb) return 1
    if (na < nb) return -1
  }
  return 0
}

export function buildSalesCsv(sales: Sale[], currencyCode: string): string {
  const headers = [
    'Fecha',
    'Concepto',
    'Cantidad',
    `Precio Unitario (${currencyCode})`,
    `Costo Unitario (${currencyCode})`,
    `Total Venta (${currencyCode})`,
    `Costo Total (${currencyCode})`,
    `Ganancia (${currencyCode})`,
    'Margen %',
    'Método de Pago',
    'Cliente',
    'Notas',
  ]

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '')
    if (/[;"\n\r,]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }

  const rows = sales
    .slice()
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .map((s) => {
      const total = getSaleTotal(s)
      const cost = getSaleCost(s)
      const profit = getSaleProfit(s)
      const margin = getSaleMargin(s).toFixed(1)
      return [
        formatDateShort(s.date),
        s.description,
        s.quantity,
        s.unitPrice,
        s.unitCost,
        total,
        cost,
        profit,
        margin,
        PAYMENT_LABELS[s.paymentMethod],
        s.clientName ?? '',
        s.notes ?? '',
      ]
        .map(escapeCsv)
        .join(';')
    })

  // UTF-8 BOM + semicolon separator opens cleanly in Spanish/Argentine Excel
  return '\uFEFF' + [headers.map(escapeCsv).join(';'), ...rows].join('\r\n')
}
