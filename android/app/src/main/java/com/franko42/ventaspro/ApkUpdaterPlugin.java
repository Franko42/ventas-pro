package com.franko42.ventaspro;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdaterPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void canRequestPackageInstalls(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", hasInstallPermission());
        call.resolve(result);
    }

    @PluginMethod
    public void openInstallPermissionSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent intent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName())
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        }
        call.resolve();
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String downloadUrl = call.getString("url");
        String requestedFileName = call.getString("fileName", "ventas-pro-update.apk");

        if (downloadUrl == null || downloadUrl.trim().isEmpty()) {
            call.reject("URL de descarga inválida");
            return;
        }

        if (!hasInstallPermission()) {
            JSObject result = new JSObject();
            result.put("installed", false);
            result.put("needsPermission", true);
            call.resolve(result);
            return;
        }

        String safeFileName = requestedFileName.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (!safeFileName.endsWith(".apk")) {
            safeFileName = safeFileName + ".apk";
        }
        final String finalFileName = safeFileName;

        executor.execute(() -> {
            HttpURLConnection connection = null;
            try {
                connection = openWithRedirects(downloadUrl, 5);
                int status = connection.getResponseCode();
                if (status < 200 || status >= 300) {
                    call.reject("Error al descargar APK (HTTP " + status + ")");
                    return;
                }

                long totalBytes = connection.getContentLengthLong();
                File updatesDir = new File(getContext().getCacheDir(), "updates");
                if (!updatesDir.exists() && !updatesDir.mkdirs()) {
                    call.reject("No se pudo crear el directorio temporal de actualizaciones");
                    return;
                }

                // Clean previous cached APKs to save storage
                File[] existing = updatesDir.listFiles();
                if (existing != null) {
                    for (File old : existing) {
                        //noinspection ResultOfMethodCallIgnored
                        old.delete();
                    }
                }

                File apkFile = new File(updatesDir, finalFileName);
                try (
                    InputStream in = new BufferedInputStream(connection.getInputStream());
                    FileOutputStream out = new FileOutputStream(apkFile)
                ) {
                    byte[] buffer = new byte[16384];
                    long downloaded = 0;
                    int lastReportedPct = -1;
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        downloaded += read;
                        if (totalBytes > 0) {
                            int pct = (int) Math.min(100, (downloaded * 100L) / totalBytes);
                            if (pct != lastReportedPct && (pct % 2 == 0 || pct == 100)) {
                                lastReportedPct = pct;
                                emitProgress(pct, downloaded, totalBytes);
                            }
                        }
                    }
                    out.flush();
                    emitProgress(100, downloaded, totalBytes > 0 ? totalBytes : downloaded);
                }

                Context ctx = getContext();
                Uri apkUri = FileProvider.getUriForFile(
                    ctx,
                    ctx.getPackageName() + ".fileprovider",
                    apkFile
                );

                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

                getActivity().runOnUiThread(() -> {
                    try {
                        ctx.startActivity(installIntent);
                        JSObject result = new JSObject();
                        result.put("installed", true);
                        call.resolve(result);
                    } catch (Exception uiErr) {
                        call.reject("No se pudo abrir el instalador: " + uiErr.getMessage());
                    }
                });
            } catch (Exception ex) {
                call.reject("Error descargando actualización: " + ex.getMessage());
            } finally {
                if (connection != null) {
                    connection.disconnect();
                }
            }
        });
    }

    private boolean hasInstallPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return getContext().getPackageManager().canRequestPackageInstalls();
        }
        return true;
    }

    private void emitProgress(int progress, long downloadedBytes, long totalBytes) {
        JSObject payload = new JSObject();
        payload.put("progress", progress);
        payload.put("downloadedBytes", downloadedBytes);
        payload.put("totalBytes", totalBytes);
        notifyListeners("downloadProgress", payload);
    }

    private HttpURLConnection openWithRedirects(String initialUrl, int maxRedirects) throws Exception {
        String currentUrl = initialUrl;
        for (int i = 0; i <= maxRedirects; i++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(currentUrl).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(60000);
            conn.setRequestProperty("User-Agent", "VentasPro-Android-Updater");
            conn.connect();

            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                || code == HttpURLConnection.HTTP_MOVED_TEMP
                || code == HttpURLConnection.HTTP_SEE_OTHER
                || code == 307
                || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new IllegalStateException("Redirección sin destino (HTTP " + code + ")");
                }
                currentUrl = new URL(new URL(currentUrl), location).toString();
                continue;
            }
            return conn;
        }
        throw new IllegalStateException("Demasiadas redirecciones al descargar la APK");
    }
}
