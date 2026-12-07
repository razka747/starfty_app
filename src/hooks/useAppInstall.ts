import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __starftyInstallPrompt?: BeforeInstallPromptEvent | null;
    __starftyAppInstalled?: boolean;
  }
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.__starftyAppInstalled === true ||
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    nav.standalone === true
  );
}

function detectIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !('MSStream' in window);
}

function detectIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

/**
 * Tracks PWA installation state and captures the browser's `beforeinstallprompt`
 * event (including early events cached on `window.__starftyInstallPrompt`).
 */
export function useAppInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? window.__starftyInstallPrompt ?? null : null
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => isStandaloneMode());
  const [isIos] = useState<boolean>(() => detectIos());
  const [isInIframe] = useState<boolean>(() => detectIframe());

  useEffect(() => {
    if (window.__starftyInstallPrompt && !deferredPrompt) {
      setDeferredPrompt(window.__starftyInstallPrompt);
    }

    const syncFromGlobal = () => {
      if (window.__starftyInstallPrompt) {
        setDeferredPrompt(window.__starftyInstallPrompt);
      }
    };

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      window.__starftyInstallPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const onAppInstalled = () => {
      window.__starftyInstallPrompt = null;
      window.__starftyAppInstalled = true;
      setDeferredPrompt(null);
      setIsInstalled(true);
    };

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
    const onDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('starfty:installready', syncFromGlobal);
    window.addEventListener('appinstalled', onAppInstalled);
    mediaQuery?.addEventListener?.('change', onDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('starfty:installready', syncFromGlobal);
      window.removeEventListener('appinstalled', onAppInstalled);
      mediaQuery?.removeEventListener?.('change', onDisplayModeChange);
    };
  }, [deferredPrompt]);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = deferredPrompt ?? window.__starftyInstallPrompt ?? null;
    if (!promptEvent) return 'unavailable';
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        window.__starftyInstallPrompt = null;
        window.__starftyAppInstalled = true;
        setDeferredPrompt(null);
        setIsInstalled(true);
      }
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  }, [deferredPrompt]);

  return {
    canInstall: Boolean(deferredPrompt || (typeof window !== 'undefined' && window.__starftyInstallPrompt)) && !isInstalled,
    isInstalled,
    isIos,
    isInIframe,
    promptInstall,
  };
}
