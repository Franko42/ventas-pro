import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.franko42.ventaspro',
  appName: 'Ventas Pro',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#f6f8f7',
  },
  server: {
    androidScheme: 'https',
  },
}

export default config
