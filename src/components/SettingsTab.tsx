import {
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileUp,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { ApkUpdater, CURRENT_APP_VERSION, isNativeAndroid } from '../services/updater'
import type { AppData, AppSettings, GitHubReleaseInfo } from '../types'
import { exportTextFile } from '../utils/exportFiles'
import { buildSalesCsv, formatBytes, formatDateOnly } from '../utils/format'
import { normalizeAppData } from '../utils/storage'

interface SettingsTabProps {
  data: AppData
  releaseInfo: GitHubReleaseInfo | null
  checkingUpdate: boolean
  updateError: string | null
  lastCheckedAt: string | null
  onCheckUpdates: () => Promise<void>
  onUpdateSettings: (patch: Partial<AppSettings>) => void
  onImportData: (imported: AppData) => void
  onLoadSampleData: () => void
  onClearAllData: () => void
  onNotify: (msg: string) => void
}

const CURRENCIES = [
  { code: 'ARS', symbol: '$', label: 'Peso Argentino (ARS $)' },
  { code: 'USD', symbol: 'US$', label: 'Dólar (USD US$)' },
  { code: 'EUR', symbol: '€', label: 'Euro (EUR €)' },
  { code: 'MXN', symbol: 'MX$', label: 'Peso Mexicano (MX$)' },
  { code: 'UYU', symbol: '$U', label: 'Peso Uruguayo ($U)' },
]

export function SettingsTab({
  data,
  releaseInfo,
  checkingUpdate,
  updateError,
  lastCheckedAt,
  onCheckUpdates,
  onUpdateSettings,
  onImportData,
  onLoadSampleData,
  onClearAllData,
  onNotify,
}: SettingsTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState(0)
  const [needsInstallPermission, setNeedsInstallPermission] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  const handleExportCsv = async () => {
    try {
      if (data.sales.length === 0) {
        onNotify('No hay ventas para exportar todavía.')
        return
      }
      const csv = buildSalesCsv(data.sales, data.settings.currencyCode)
      const stamp = new Date().toISOString().slice(0, 10)
      const mode = await exportTextFile(
        `ventas-pro-${stamp}.csv`,
        csv,
        'text/csv;charset=utf-8',
        'Exportar ventas CSV',
      )
      onNotify(
        mode === 'shared'
          ? 'Planilla CSV lista para guardar o compartir.'
          : 'Archivo CSV descargado.',
      )
    } catch (err) {
      onNotify(`No se pudo exportar CSV: ${err instanceof Error ? err.message : 'Error'}`)
    }
  }

  const handleExportJson = async () => {
    try {
      const payload = JSON.stringify(
        {
          ...data,
          exportedAt: new Date().toISOString(),
          appVersion: CURRENT_APP_VERSION,
        },
        null,
        2,
      )
      const stamp = new Date().toISOString().slice(0, 10)
      const mode = await exportTextFile(
        `ventas-pro-backup-${stamp}.json`,
        payload,
        'application/json',
        'Respaldo completo Ventas Pro',
      )
      onNotify(
        mode === 'shared'
          ? 'Respaldo JSON listo para guardar o compartir.'
          : 'Respaldo JSON descargado.',
      )
    } catch (err) {
      onNotify(`Error al exportar respaldo: ${err instanceof Error ? err.message : 'Error'}`)
    }
  }

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as Partial<AppData>
      if (!Array.isArray(parsed.sales) && !Array.isArray(parsed.clients)) {
        throw new Error('El archivo no tiene el formato de respaldo de Ventas Pro.')
      }
      const normalized = normalizeAppData(parsed)
      onImportData(normalized)
      onNotify(
        `Respaldo importado: ${normalized.sales.length} ventas y ${normalized.clients.length} clientes.`,
      )
    } catch (err) {
      onNotify(`No se pudo importar: ${err instanceof Error ? err.message : 'Archivo inválido'}`)
    }
  }

  const handleDownloadAndInstallApk = async () => {
    if (!releaseInfo?.apkDownloadUrl) {
      if (releaseInfo?.htmlUrl) {
        window.open(releaseInfo.htmlUrl, '_blank', 'noopener,noreferrer')
      }
      return
    }

    if (!isNativeAndroid()) {
      window.open(releaseInfo.apkDownloadUrl, '_blank', 'noopener,noreferrer')
      onNotify('Descargando APK desde GitHub Releases...')
      return
    }

    setNeedsInstallPermission(false)
    setDownloading(true)
    setDownloadProgress(0)

    let listenerHandle: { remove: () => Promise<void> } | null = null
    try {
      const perm = await ApkUpdater.canRequestPackageInstalls()
      if (!perm.granted) {
        setNeedsInstallPermission(true)
        setDownloading(false)
        onNotify('Habilitá "Instalar apps desconocidas" para actualizar directo.')
        return
      }

      listenerHandle = await ApkUpdater.addListener('downloadProgress', (ev) => {
        setDownloadProgress(Math.max(0, Math.min(100, Math.round(ev.progress))))
      })

      const result = await ApkUpdater.downloadAndInstall({
        url: releaseInfo.apkDownloadUrl,
        fileName: releaseInfo.apkFileName || `ventas-pro-${releaseInfo.tagName}.apk`,
      })

      if (result.needsPermission) {
        setNeedsInstallPermission(true)
        onNotify('Otorgá permiso para instalar paquetes y volvé a tocar Actualizar.')
      } else {
        onNotify('Instalador de Android abierto. Confirmá la actualización.')
      }
    } catch (err) {
      onNotify(
        `No se pudo instalar automáticamente: ${err instanceof Error ? err.message : 'Error'}. Podés bajar la APK desde GitHub.`,
      )
    } finally {
      if (listenerHandle) {
        await listenerHandle.remove().catch(() => {})
      }
      setDownloading(false)
    }
  }

  return (
    <>
      {/* GitHub Releases Auto-Updater */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Actualizaciones (GitHub Releases)</h2>
            <p className="sale-sub" style={{ margin: '2px 0 0' }}>
              Versión instalada: <strong className="tabular">v{CURRENT_APP_VERSION}</strong> ·{' '}
              {data.settings.githubRepo}
            </p>
          </div>
          <button
            id="check-updates-btn"
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={checkingUpdate}
            onClick={() => void onCheckUpdates()}
          >
            <RefreshCw size={14} className={checkingUpdate ? 'spin' : ''} />
            {checkingUpdate ? 'Buscando...' : 'Buscar'}
          </button>
        </div>

        {updateError && (
          <div
            className="release-box"
            style={{ background: 'var(--rose-50)', borderColor: 'rgba(220, 38, 38, 0.2)' }}
          >
            <span style={{ fontSize: 12.5, color: 'var(--rose-600)', fontWeight: 600 }}>
              {updateError}
            </span>
          </div>
        )}

        {releaseInfo ? (
          <div className="release-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <strong style={{ fontSize: 14 }}>
                  {releaseInfo.isUpdateAvailable
                    ? `Nueva versión ${releaseInfo.tagName}`
                    : `Al día (${releaseInfo.tagName})`}
                </strong>
                <p className="sale-sub" style={{ margin: '2px 0 0' }}>
                  Publicado el {formatDateOnly(releaseInfo.publishedAt)}
                  {releaseInfo.apkSizeBytes ? ` · APK ${formatBytes(releaseInfo.apkSizeBytes)}` : ''}
                </p>
              </div>
              {!releaseInfo.isUpdateAvailable && (
                <CheckCircle2 size={20} color="var(--emerald-600)" />
              )}
            </div>

            {releaseInfo.body.trim() && <pre className="release-notes">{releaseInfo.body.trim()}</pre>}

            {downloading && (
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    fontWeight: 700,
                    marginBottom: 5,
                  }}
                >
                  <span>Descargando APK...</span>
                  <span className="tabular">{downloadProgress}%</span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill efectivo"
                    style={{ width: `${downloadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {needsInstallPermission && (
              <button
                type="button"
                className="btn btn-dark btn-sm btn-block"
                onClick={() => void ApkUpdater.openInstallPermissionSettings()}
              >
                <ShieldAlert size={15} />
                Habilitar permiso de instalación en Android
              </button>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {releaseInfo.apkDownloadUrl && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ flex: 1 }}
                  disabled={downloading}
                  onClick={() => void handleDownloadAndInstallApk()}
                >
                  <Download size={15} />
                  {releaseInfo.isUpdateAvailable
                    ? isNativeAndroid()
                      ? 'Descargar e instalar'
                      : 'Descargar APK'
                    : 'Reinstalar APK'}
                </button>
              )}
              <a
                href={releaseInfo.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
                style={{ textDecoration: 'none' }}
              >
                <ExternalLink size={14} />
                Ver en GitHub
              </a>
            </div>
          </div>
        ) : (
          <p className="sale-sub" style={{ margin: 0 }}>
            {lastCheckedAt
              ? 'Todavía no hay releases publicados en GitHub o estás en la última versión.'
              : 'Tocá "Buscar" para consultar la última versión compilada en GitHub Releases.'}
          </p>
        )}
      </section>

      {/* Export & Backup */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Respaldo y Exportación</h2>
          <span className="breakdown-count tabular">
            {data.sales.length} ventas · {data.clients.length} clientes
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          <button
            id="export-csv-btn"
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => void handleExportCsv()}
          >
            <FileSpreadsheet size={17} color="var(--emerald-700)" />
            Exportar ventas a CSV (Excel)
          </button>

          <button
            id="export-json-btn"
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => void handleExportJson()}
          >
            <Database size={17} color="var(--blue-600)" />
            Guardar respaldo completo (JSON)
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => void handleImportFile(e)}
          />
          <button
            id="import-json-btn"
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => fileInputRef.current?.click()}
          >
            <FileUp size={17} />
            Restaurar respaldo (JSON)
          </button>
        </div>
      </section>

      {/* Business & Currency Config */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Configuración del negocio</h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label htmlFor="business-name-input" className="field-label">
              Nombre del negocio
            </label>
            <input
              id="business-name-input"
              type="text"
              className="input"
              value={data.settings.businessName}
              onChange={(e) => onUpdateSettings({ businessName: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="currency-select" className="field-label">
              Moneda
            </label>
            <select
              id="currency-select"
              className="select"
              value={data.settings.currencyCode}
              onChange={(e) => {
                const found = CURRENCIES.find((c) => c.code === e.target.value)
                if (found) {
                  onUpdateSettings({ currencyCode: found.code, currencySymbol: found.symbol })
                }
              }}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="github-repo-input" className="field-label">
              Repositorio de actualizaciones (GitHub)
            </label>
            <input
              id="github-repo-input"
              type="text"
              className="input"
              value={data.settings.githubRepo}
              onChange={(e) => onUpdateSettings({ githubRepo: e.target.value })}
              placeholder="Franko42/ventas-pro"
            />
          </div>
        </div>
      </section>

      {/* Data Tools */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Datos locales</h2>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm btn-block"
            onClick={onLoadSampleData}
          >
            <Sparkles size={15} />
            Cargar datos de demostración
          </button>

          {!confirmClear ? (
            <button
              type="button"
              className="btn btn-danger-outline btn-sm btn-block"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={15} />
              Borrar todos los datos del dispositivo
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                style={{ flex: 1 }}
                onClick={() => {
                  onClearAllData()
                  setConfirmClear(false)
                }}
              >
                Sí, borrar todo
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setConfirmClear(false)}
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  )
}
