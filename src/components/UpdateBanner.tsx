import { Download, X } from 'lucide-react'
import type { GitHubReleaseInfo } from '../types'

interface UpdateBannerProps {
  release: GitHubReleaseInfo
  onOpenSettings: () => void
  onDismiss: () => void
}

export function UpdateBanner({ release, onOpenSettings, onDismiss }: UpdateBannerProps) {
  return (
    <div className="update-banner" role="status" aria-live="polite">
      <div className="update-banner-left">
        <div className="update-banner-icon">
          <Download size={18} />
        </div>
        <div>
          <p className="update-banner-title">Actualización {release.tagName} disponible</p>
          <p className="update-banner-sub">Nueva versión lista en GitHub Releases</p>
        </div>
      </div>
      <div className="update-banner-actions">
        <button type="button" className="btn-banner-go" onClick={onOpenSettings}>
          Actualizar
        </button>
        <button
          type="button"
          className="btn-banner-close"
          onClick={onDismiss}
          aria-label="Cerrar aviso de actualización"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
