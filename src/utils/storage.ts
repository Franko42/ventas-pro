import type { AppData, AppSettings, Client, ClientPayment, Sale } from '../types'

const STORAGE_KEY = 'ventas_pro_data_v1'
export const CURRENT_SCHEMA_VERSION = 1

export const DEFAULT_SETTINGS: AppSettings = {
  businessName: 'Mi Negocio',
  currencySymbol: '$',
  currencyCode: 'ARS',
  githubRepo: typeof __GITHUB_REPO__ !== 'undefined' ? __GITHUB_REPO__ : 'Franko42/ventas-pro',
}

export function createEmptyData(): AppData {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    sales: [],
    clients: [],
    payments: [],
    settings: { ...DEFAULT_SETTINGS },
  }
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createEmptyData()
    const parsed = JSON.parse(raw) as Partial<AppData>
    return normalizeAppData(parsed)
  } catch {
    return createEmptyData()
  }
}

export function normalizeAppData(parsed: Partial<AppData>): AppData {
  const sales: Sale[] = Array.isArray(parsed.sales)
    ? parsed.sales.filter((s): s is Sale => Boolean(s && typeof s.id === 'string' && typeof s.description === 'string'))
    : []

  const clients: Client[] = Array.isArray(parsed.clients)
    ? parsed.clients.filter((c): c is Client => Boolean(c && typeof c.id === 'string' && typeof c.name === 'string'))
    : []

  const payments: ClientPayment[] = Array.isArray(parsed.payments)
    ? parsed.payments.filter((p): p is ClientPayment => Boolean(p && typeof p.id === 'string' && typeof p.clientId === 'string'))
    : []

  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(parsed.settings ?? {}),
    githubRepo: parsed.settings?.githubRepo?.trim() || DEFAULT_SETTINGS.githubRepo,
  }

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    sales,
    clients,
    payments,
    settings,
  }
}

export function saveAppData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function createSampleData(currentSettings: AppSettings): AppData {
  const now = Date.now()
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString()
  const daysAgo = (d: number, hourOffset = 3) =>
    new Date(now - d * 86400_000 - hourOffset * 3600_000).toISOString()

  const clients: Client[] = [
    {
      id: 'cli_martina',
      name: 'Martina Gómez',
      phone: '5491155551234',
      notes: 'Compra semanal, suele pagar los viernes',
      createdAt: daysAgo(18),
    },
    {
      id: 'cli_lucas',
      name: 'Lucas Fernández',
      phone: '5491144449876',
      notes: 'Cliente mayorista',
      createdAt: daysAgo(12),
    },
    {
      id: 'cli_sofia',
      name: 'Sofía Ruiz',
      phone: '5491166664321',
      createdAt: daysAgo(7),
    },
  ]

  const sales: Sale[] = [
    {
      id: 'sale_1',
      description: 'Combo Café + Medialunas',
      quantity: 3,
      unitPrice: 6500,
      unitCost: 2800,
      paymentMethod: 'efectivo',
      date: hoursAgo(1),
    },
    {
      id: 'sale_2',
      description: 'Auriculares Bluetooth Pro',
      quantity: 1,
      unitPrice: 38000,
      unitCost: 22500,
      paymentMethod: 'transferencia',
      clientId: 'cli_sofia',
      clientName: 'Sofía Ruiz',
      date: hoursAgo(3),
    },
    {
      id: 'sale_3',
      description: 'Pack Insumos x10',
      quantity: 2,
      unitPrice: 24000,
      unitCost: 14500,
      paymentMethod: 'fiado',
      clientId: 'cli_martina',
      clientName: 'Martina Gómez',
      date: daysAgo(1, 2),
      notes: 'Cancela este viernes',
    },
    {
      id: 'sale_4',
      description: 'Cargador Rápido 30W',
      quantity: 2,
      unitPrice: 15500,
      unitCost: 8200,
      paymentMethod: 'tarjeta',
      date: daysAgo(2, 4),
    },
    {
      id: 'sale_5',
      description: 'Pedido Reposición Local',
      quantity: 1,
      unitPrice: 65000,
      unitCost: 39000,
      paymentMethod: 'fiado',
      clientId: 'cli_lucas',
      clientName: 'Lucas Fernández',
      date: daysAgo(3, 1),
    },
    {
      id: 'sale_6',
      description: 'Funda Silicona Premium',
      quantity: 4,
      unitPrice: 9500,
      unitCost: 4100,
      paymentMethod: 'efectivo',
      date: daysAgo(4, 5),
    },
    {
      id: 'sale_7',
      description: 'Auriculares Bluetooth Pro',
      quantity: 2,
      unitPrice: 38000,
      unitCost: 22500,
      paymentMethod: 'transferencia',
      date: daysAgo(5, 2),
    },
  ]

  const payments: ClientPayment[] = [
    {
      id: 'pay_1',
      clientId: 'cli_lucas',
      amount: 25000,
      paymentMethod: 'transferencia',
      date: daysAgo(1, 5),
      notes: 'Seña inicial por transferencia',
    },
  ]

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    sales,
    clients,
    payments,
    settings: currentSettings,
  }
}
