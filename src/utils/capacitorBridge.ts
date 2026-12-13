import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function triggerHaptic(kind: 'light' | 'medium' = 'light'): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await Haptics.impact({
      style: kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light,
    });
  } catch {
    // Graceful no-op on browsers or simulators without haptic engine
  }
}

export async function syncNativeStatusBar(isLightTheme: boolean): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await StatusBar.setStyle({
      style: isLightTheme ? Style.Light : Style.Dark,
    });
  } catch {
    // Ignore when StatusBar plugin is unavailable
  }
}

export async function exitNativeApp(): Promise<boolean> {
  if (isNativePlatform()) {
    try {
      await CapApp.exitApp();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function registerNativeBackButton(handler: () => void): () => void {
  if (!isNativePlatform()) {
    return () => {};
  }
  let removeFn: (() => Promise<void>) | null = null;
  CapApp.addListener('backButton', () => {
    handler();
  }).then((listener) => {
    removeFn = () => listener.remove();
  }).catch(() => {});

  return () => {
    if (removeFn) {
      void removeFn();
    }
  };
}
