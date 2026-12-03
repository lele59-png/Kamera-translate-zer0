import {useCallback, useEffect, useRef, useState} from 'react';
import {useRegisterSW} from 'virtual:pwa-register/react';

export type UpdateCheckStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'update-available'
  | 'offline'
  | 'error';

export function useAppUpdater() {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const [checkStatus, setCheckStatus] = useState<UpdateCheckStatus>('idle');
  const [isUpdating, setIsUpdating] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        registrationRef.current = registration;
      }
    },
    onNeedRefresh() {
      setCheckStatus('update-available');
    },
    onRegisterError() {
      setCheckStatus('error');
    },
  });

  useEffect(() => {
    if (needRefresh) {
      setCheckStatus('update-available');
    }
  }, [needRefresh]);

  // Automatically check for updates when the installed app returns to foreground while online
  useEffect(() => {
    const onVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        navigator.onLine &&
        registrationRef.current
      ) {
        registrationRef.current.update().catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const checkForUpdate = useCallback(async () => {
    if (!navigator.onLine) {
      setCheckStatus('offline');
      return;
    }

    setCheckStatus('checking');
    try {
      let reg = registrationRef.current;
      if (!reg && 'serviceWorker' in navigator) {
        reg = (await navigator.serviceWorker.getRegistration()) ?? null;
        if (reg) registrationRef.current = reg;
      }

      if (!reg) {
        setCheckStatus('up-to-date');
        return;
      }

      await reg.update();

      if (reg.waiting || reg.installing) {
        setNeedRefresh(true);
        setCheckStatus('update-available');
      } else {
        setCheckStatus('up-to-date');
      }
    } catch {
      setCheckStatus('error');
    }
  }, [setNeedRefresh]);

  const applyUpdate = useCallback(async () => {
    setIsUpdating(true);
    try {
      await updateServiceWorker(true);
    } finally {
      setIsUpdating(false);
    }
  }, [updateServiceWorker]);

  const dismissUpdatePrompt = useCallback(() => {
    setNeedRefresh(false);
  }, [setNeedRefresh]);

  return {
    needRefresh,
    offlineReady,
    checkStatus,
    isUpdating,
    checkForUpdate,
    applyUpdate,
    dismissUpdatePrompt,
  };
}
