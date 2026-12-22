import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.personalos.app',
  appName: 'Knowted',
  webDir: 'out',
  server: {
    androidScheme: 'https',
  },
};

export default config;
