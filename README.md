# Ventas Pro

Aplicación móvil Android (100% offline) para gestionar **ventas, ganancias netas, clientes/fiados y respaldos**, con compilación automática de APK mediante **GitHub Actions** y actualizaciones integradas vía **GitHub Releases**.

## Funcionalidades principales

- **Registro rápido de ventas**: carga de concepto (con sugerencias rápidas de ítems anteriores), cantidad, precio de venta, costo unitario y **cálculo automático en tiempo real de ganancia y margen %**.
- **Dashboard de métricas**: ganancia neta, facturación, costos, ticket promedio, gráfico interactivo de **Ventas vs. Ganancia** (Hoy, 7 días, Este mes, Todo) y desglose por método de pago (`Efectivo`, `Transferencia`, `Tarjeta`, `Fiado`).
- **Clientes y cuentas corrientes (fiados)**: control de saldos pendientes, historial cronológico de compras fiadas y abonos parciales/totales, y envío rápido de resumen de saldo por WhatsApp.
- **Respaldo y exportación**: exportación de ventas a **CSV compatible con Excel** y respaldo/restauración completa en **JSON** (compartible directo en Android).
- **Actualizaciones por GitHub Releases**: la app consulta `Franko42/ventas-pro`, muestra novedades y permite **descargar e instalar la nueva APK directamente desde el teléfono** con barra de progreso.

## Cómo publicar una nueva versión (APK automática)

Cada vez que quieras lanzar una actualización que llegue a los teléfonos instalados:

### Opción 1: Creando un tag desde git
```bash
# 1. Actualizá la versión en package.json (ej: 1.0.1) y hacé commit
git tag v1.0.1
git push origin main --tags
```

### Opción 2: Directo desde la web de GitHub
1. Entrá a la pestaña **Actions → Build & Release Android APK**.
2. Tocá **Run workflow**.
3. Escribí el tag (por ejemplo `v1.0.1`) y opcionalmente las notas del release.
4. GitHub Actions compila el bundle web, sincroniza Capacitor, genera la APK firmada y crea el **GitHub Release** con el archivo `.apk` listo para descargar e instalar desde la app.

## Firma persistente de APK (para actualizaciones sin desinstalar)

El workflow soporta los siguientes secretos de repositorio en **Settings → Secrets and variables → Actions**:
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

Mientras estén configurados, todas las APKs se firman con el mismo certificado para que Android permita actualizar en el lugar conservando todos los datos locales.

## Desarrollo local

```bash
npm install
npm run dev        # Servidor local de desarrollo
npm run build      # Compilación de producción
npm run cap:sync   # Compila web y sincroniza con android/
```
