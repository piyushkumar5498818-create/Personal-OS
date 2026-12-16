import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.personalos.app',
  appName: 'Personal OS',
  webDir: 'out',
  server: {
    androidScheme: 'https',
  },
};

export default config;
