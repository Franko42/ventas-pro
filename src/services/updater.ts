import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import type { GitHubReleaseInfo } from '../types'
import { compareSemver } from '../utils/format'

export interface ApkDownloadProgressEvent {
  progress: number
  downloadedBytes: number
  totalBytes: number
}

interface ApkUpdaterPlugin {
  downloadAndInstall(options: { url: string; fileName: string }): Promise<{ installed: boolean; needsPermission?: boolean }>
  canRequestPackageInstalls(): Promise<{ granted: boolean }>
  openInstallPermissionSettings(): Promise<void>
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (event: ApkDownloadProgressEvent) => void,
  ): Promise<PluginListenerHandle>
}

export const ApkUpdater = registerPlugin<ApkUpdaterPlugin>('ApkUpdater')

export const CURRENT_APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0'

interface GitHubApiAsset {
  name: string
  browser_download_url: string
  size: number
}

interface GitHubApiRelease {
  tag_name: string
  name?: string
  body?: string
  html_url: string
  published_at: string
  draft?: boolean
  prerelease?: boolean
  assets?: GitHubApiAsset[]
}

export async function checkLatestGitHubRelease(repo: string): Promise<GitHubReleaseInfo | null> {
  const cleanRepo = repo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/$/, '')
  if (!cleanRepo || !cleanRepo.includes('/')) {
    throw new Error('Repositorio de GitHub inválido (usa formato usuario/repo)')
  }

  const response = await fetch(`https://api.github.com/repos/${cleanRepo}/releases/latest`, {
    headers: {
      Accept: 'application/vnd.github+json',
    },
  })

  if (response.status === 404) {
    return null
  }

  if (!response.ok) {
    throw new Error(`GitHub respondió HTTP ${response.status}`)
  }

  const data = (await response.json()) as GitHubApiRelease
  const assets = data.assets ?? []
  const apkAsset =
    assets.find((a) => a.name.toLowerCase().endsWith('.apk') && !a.name.toLowerCase().includes('unsigned')) ??
    assets.find((a) => a.name.toLowerCase().endsWith('.apk')) ??
    null

  const remoteVersion = data.tag_name.replace(/^v/i, '')
  const isUpdateAvailable = compareSemver(remoteVersion, CURRENT_APP_VERSION) > 0

  return {
    tagName: data.tag_name,
    version: remoteVersion,
    name: data.name || data.tag_name,
    body: data.body || '',
    htmlUrl: data.html_url,
    publishedAt: data.published_at,
    apkDownloadUrl: apkAsset?.browser_download_url ?? null,
    apkFileName: apkAsset?.name ?? null,
    apkSizeBytes: apkAsset?.size ?? null,
    isUpdateAvailable,
  }
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}
