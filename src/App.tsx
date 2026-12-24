import {
  ArrowDownToLine,
  LayoutDashboard,
  Plus,
  ReceiptText,
  Settings,
  TrendingUp,
  Users,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { ClientsTab } from './components/ClientsTab'
import { DashboardTab } from './components/DashboardTab'
import { SaleModal } from './components/SaleModal'
import { SalesTab } from './components/SalesTab'
import { SettingsTab } from './components/SettingsTab'
import { UpdateBanner } from './components/UpdateBanner'
import { checkLatestGitHubRelease, CURRENT_APP_VERSION } from './services/updater'
import type {
  AppData,
  AppSettings,
  AppTab,
  Client,
  ClientPayment,
  GitHubReleaseInfo,
  PaymentMethod,
  Sale,
} from './types'
import {
  createEmptyData,
  createSampleData,
  generateId,
  loadAppData,
  saveAppData,
} from './utils/storage'

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData())
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard')
  const [saleModalOpen, setSaleModalOpen] = useState(false)
  const [editingSale, setEditingSale] = useState<Sale | null>(null)
  const [defaultSaleClientId, setDefaultSaleClientId] = useState<string | undefined>(undefined)

  const [releaseInfo, setReleaseInfo] = useState<GitHubReleaseInfo | null>(null)
  const [checkingUpdate, setCheckingUpdate] = useState(false)
  const [updateError, setUpdateError] = useState<string | null>(null)
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null)
  const [dismissedBannerTag, setDismissedBannerTag] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    saveAppData(data)
  }, [data])

  const showToast = useCallback((message: string) => {
    setToast(message)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const runUpdateCheck = useCallback(
    async (silent = false) => {
      setCheckingUpdate(true)
      setUpdateError(null)
      try {
        const info = await checkLatestGitHubRelease(data.settings.githubRepo)
        setReleaseInfo(info)
        setLastCheckedAt(new Date().toISOString())
        if (!silent) {
          if (!info) {
            showToast('No hay releases publicados todavía en GitHub.')
          } else if (info.isUpdateAvailable) {
            showToast(`Nueva versión ${info.tagName} disponible.`)
          } else {
            showToast(`Estás al día con la versión v${CURRENT_APP_VERSION}.`)
          }
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Error consultando GitHub Releases'
        if (!silent) {
          setUpdateError(message)
          showToast(message)
        }
      } finally {
        setCheckingUpdate(false)
      }
    },
    [data.settings.githubRepo, showToast],
  )

  useEffect(() => {
    let cancelled = false
    const repo = data.settings.githubRepo
    void checkLatestGitHubRelease(repo)
      .then((info) => {
        if (cancelled) return
        setReleaseInfo(info)
        setLastCheckedAt(new Date().toISOString())
      })
      .catch(() => {
        // Silent on startup (e.g. offline mode)
      })
    return () => {
      cancelled = true
    }
  }, [data.settings.githubRepo])

  const openNewSale = (clientId?: string) => {
    setEditingSale(null)
    setDefaultSaleClientId(clientId)
    setSaleModalOpen(true)
  }

  const openEditSale = (sale: Sale) => {
    setEditingSale(sale)
    setDefaultSaleClientId(undefined)
    setSaleModalOpen(true)
  }

  const handleSaveSale = (
    saleInput: Omit<Sale, 'id'>,
    editingId?: string,
    newClient?: { name: string; phone?: string },
  ) => {
    setData((prev) => {
      let nextClients = prev.clients
      let resolvedClientId = saleInput.clientId
      let resolvedClientName = saleInput.clientName

      if (newClient) {
        const created: Client = {
          id: generateId('cli'),
          name: newClient.name,
          phone: newClient.phone,
          createdAt: new Date().toISOString(),
        }
        nextClients = [created, ...prev.clients]
        resolvedClientId = created.id
        resolvedClientName = created.name
      }

      const finalSale: Sale = {
        ...saleInput,
        id: editingId ?? generateId('sale'),
        clientId: resolvedClientId,
        clientName: resolvedClientName,
      }

      const nextSales = editingId
        ? prev.sales.map((s) => (s.id === editingId ? finalSale : s))
        : [finalSale, ...prev.sales]

      return { ...prev, clients: nextClients, sales: nextSales }
    })

    setSaleModalOpen(false)
    setEditingSale(null)
    showToast(editingId ? 'Venta actualizada.' : 'Venta registrada con éxito.')
  }

  const handleDeleteSale = (saleId: string) => {
    setData((prev) => ({
      ...prev,
      sales: prev.sales.filter((s) => s.id !== saleId),
    }))
    showToast('Venta eliminada.')
  }

  const handleAddClient = (input: { name: string; phone?: string; notes?: string }) => {
    const client: Client = {
      id: generateId('cli'),
      name: input.name,
      phone: input.phone,
      notes: input.notes,
      createdAt: new Date().toISOString(),
    }
    setData((prev) => ({ ...prev, clients: [client, ...prev.clients] }))
    showToast(`Cliente "${client.name}" creado.`)
  }

  const handleDeleteClient = (clientId: string) => {
    setData((prev) => ({
      ...prev,
      clients: prev.clients.filter((c) => c.id !== clientId),
      payments: prev.payments.filter((p) => p.clientId !== clientId),
    }))
    showToast('Cliente eliminado.')
  }

  const handleAddPayment = (input: {
    clientId: string
    amount: number
    paymentMethod: Exclude<PaymentMethod, 'fiado'>
    notes?: string
  }) => {
    const payment: ClientPayment = {
      id: generateId('pay'),
      clientId: input.clientId,
      amount: input.amount,
      paymentMethod: input.paymentMethod,
      date: new Date().toISOString(),
      notes: input.notes,
    }
    setData((prev) => ({ ...prev, payments: [payment, ...prev.payments] }))
    showToast('Abono registrado en la cuenta corriente.')
  }

  const handleDeletePayment = (paymentId: string) => {
    setData((prev) => ({
      ...prev,
      payments: prev.payments.filter((p) => p.id !== paymentId),
    }))
    showToast('Abono eliminado.')
  }

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }))
  }

  const handleLoadSampleData = () => {
    setData((prev) => createSampleData(prev.settings))
    showToast('Datos de demostración cargados.')
  }

  const handleClearAllData = () => {
    setData((prev) => ({
      ...createEmptyData(),
      settings: prev.settings,
    }))
    showToast('Todos los datos locales fueron borrados.')
  }

  const hasUpdate = Boolean(releaseInfo?.isUpdateAvailable)
  const showBanner = Boolean(hasUpdate && releaseInfo && dismissedBannerTag !== releaseInfo.tagName)

  return (
    <div className="app-shell">
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <header className="top-header">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <TrendingUp size={20} strokeWidth={2.5} />
          </div>
          <div className="brand-text">
            <h1 className="brand-title">{data.settings.businessName || 'Ventas Pro'}</h1>
            <p className="brand-subtitle">Ventas y ganancias · Offline</p>
          </div>
        </div>

        <button
          type="button"
          className={`version-chip tabular ${hasUpdate ? 'has-update' : ''}`}
          onClick={() => setActiveTab('settings')}
          title="Ver versión y actualizaciones"
        >
          {hasUpdate && <ArrowDownToLine size={12} />}
          v{CURRENT_APP_VERSION}
        </button>
      </header>

      {showBanner && releaseInfo && (
        <UpdateBanner
          release={releaseInfo}
          onOpenSettings={() => setActiveTab('settings')}
          onDismiss={() => setDismissedBannerTag(releaseInfo.tagName)}
        />
      )}

      <main className="main-content">
        {activeTab === 'dashboard' && (
          <DashboardTab
            sales={data.sales}
            clients={data.clients}
            payments={data.payments}
            currencySymbol={data.settings.currencySymbol}
            onGoToSales={() => setActiveTab('sales')}
            onGoToClients={() => setActiveTab('clients')}
            onNewSale={() => openNewSale()}
            onLoadSampleData={handleLoadSampleData}
          />
        )}

        {activeTab === 'sales' && (
          <SalesTab
            sales={data.sales}
            currencySymbol={data.settings.currencySymbol}
            onEditSale={openEditSale}
            onDeleteSale={handleDeleteSale}
            onNewSale={() => openNewSale()}
          />
        )}

        {activeTab === 'clients' && (
          <ClientsTab
            clients={data.clients}
            sales={data.sales}
            payments={data.payments}
            currencySymbol={data.settings.currencySymbol}
            businessName={data.settings.businessName}
            onAddClient={handleAddClient}
            onDeleteClient={handleDeleteClient}
            onAddPayment={handleAddPayment}
            onDeletePayment={handleDeletePayment}
            onNewSaleForClient={(clientId) => openNewSale(clientId)}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            data={data}
            releaseInfo={releaseInfo}
            checkingUpdate={checkingUpdate}
            updateError={updateError}
            lastCheckedAt={lastCheckedAt}
            onCheckUpdates={() => runUpdateCheck(false)}
            onUpdateSettings={handleUpdateSettings}
            onImportData={(imported) => setData(imported)}
            onLoadSampleData={handleLoadSampleData}
            onClearAllData={handleClearAllData}
            onNotify={showToast}
          />
        )}
      </main>

      {activeTab !== 'settings' && (
        <button
          id="fab-new-sale"
          type="button"
          className="fab-button"
          onClick={() => openNewSale()}
          aria-label="Registrar nueva venta"
        >
          <Plus size={20} strokeWidth={2.75} />
          Venta
        </button>
      )}

      <nav className="bottom-nav-wrap" aria-label="Navegación principal">
        <button
          id="nav-dashboard"
          type="button"
          className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('dashboard')}
        >
          <LayoutDashboard size={21} />
          <span>Inicio</span>
        </button>

        <button
          id="nav-sales"
          type="button"
          className={`nav-item ${activeTab === 'sales' ? 'active' : ''}`}
          onClick={() => setActiveTab('sales')}
        >
          <ReceiptText size={21} />
          <span>Ventas</span>
        </button>

        <button
          id="nav-clients"
          type="button"
          className={`nav-item ${activeTab === 'clients' ? 'active' : ''}`}
          onClick={() => setActiveTab('clients')}
        >
          <Users size={21} />
          <span>Clientes</span>
        </button>

        <button
          id="nav-settings"
          type="button"
          className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <Settings size={21} />
          {hasUpdate && <span className="nav-dot" aria-hidden="true" />}
          <span>Ajustes</span>
        </button>
      </nav>

      {saleModalOpen && (
        <SaleModal
          initialSale={editingSale}
          defaultClientId={defaultSaleClientId}
          clients={data.clients}
          existingSales={data.sales}
          currencySymbol={data.settings.currencySymbol}
          onSave={handleSaveSale}
          onClose={() => {
            setSaleModalOpen(false)
            setEditingSale(null)
          }}
        />
      )}
    </div>
  )
}
