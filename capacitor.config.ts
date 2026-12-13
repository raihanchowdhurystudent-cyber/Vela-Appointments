import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: process.env.CAPACITOR_APP_ID || 'com.vela.appointments',
  appName: process.env.CAPACITOR_APP_NAME || 'Vela Appointments',
  webDir: process.env.CAPACITOR_WEB_DIR || 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: process.env.CAPACITOR_IOS_SCHEME || 'vela',
  },
  ios: {
    contentInset: 'automatic',
    preferredContentMode: 'mobile',
    allowsLinkPreview: false,
    scrollEnabled: true,
    backgroundColor: '#2A080C',
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_vela',
      iconColor: '#FB7185',
      sound: 'default',
    },
  },
};

export default config;
