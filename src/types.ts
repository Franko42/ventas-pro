export type PaymentMethod = 'efectivo' | 'transferencia' | 'tarjeta' | 'fiado'

export type PeriodFilter = 'today' | 'week' | 'month' | 'all'

export type AppTab = 'dashboard' | 'sales' | 'clients' | 'settings'

export interface Sale {
  id: string
  description: string
  quantity: number
  unitPrice: number
  unitCost: number
  paymentMethod: PaymentMethod
  clientId?: string
  clientName?: string
  date: string // ISO string
  notes?: string
}

export interface Client {
  id: string
  name: string
  phone?: string
  notes?: string
  createdAt: string
}

export interface ClientPayment {
  id: string
  clientId: string
  amount: number
  paymentMethod: Exclude<PaymentMethod, 'fiado'>
  date: string
  notes?: string
}

export interface AppSettings {
  businessName: string
  currencySymbol: string
  currencyCode: string
  githubRepo: string
}

export interface AppData {
  schemaVersion: number
  sales: Sale[]
  clients: Client[]
  payments: ClientPayment[]
  settings: AppSettings
}

export interface GitHubReleaseInfo {
  tagName: string
  version: string
  name: string
  body: string
  htmlUrl: string
  publishedAt: string
  apkDownloadUrl: string | null
  apkFileName: string | null
  apkSizeBytes: number | null
  isUpdateAvailable: boolean
}
