import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function configureNativeStatusBar(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: '#0B2B7E' });
    await StatusBar.setStyle({ style: Style.Dark });
  } catch {
    // Gracefully ignore when running outside native container or unsupported API level
  }
}

export async function hideNativeSplashScreen(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await SplashScreen.hide({ fadeOutDuration: 250 });
  } catch {
    // Ignore when splash screen plugin is unavailable
  }
}

export function registerAndroidBackButton(onBack: () => void): () => void {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  let removed = false;
  let handle: { remove: () => Promise<void> } | null = null;

  CapApp.addListener('backButton', () => {
    onBack();
  })
    .then((listener) => {
      if (removed) {
        void listener.remove();
      } else {
        handle = listener;
      }
    })
    .catch(() => {
      // Ignore if listener registration fails
    });

  return () => {
    removed = true;
    if (handle) {
      void handle.remove();
    }
  };
}

export async function exitNativeApp(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await CapApp.exitApp();
  } catch {
    // Ignore on non-Android platforms
  }
}
