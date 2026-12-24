import { useCallback, useEffect, useState } from 'react';

export interface UseIdleSessionMonitorOptions {
  enabled: boolean;
  warnAfterMs?: number;
  expireAfterMs?: number;
  onTimeout: () => void | Promise<void>;
}

const DEFAULT_WARN_MS = 25 * 60 * 1000;
const DEFAULT_EXPIRE_MS = 30 * 60 * 1000;

export function useIdleSessionMonitor({
  enabled,
  warnAfterMs = DEFAULT_WARN_MS,
  expireAfterMs = DEFAULT_EXPIRE_MS,
  onTimeout,
}: UseIdleSessionMonitorOptions): {
  expiringOpen: boolean;
  dismissExpiring: () => void;
} {
  const [expiringOpen, setExpiringOpen] = useState(false);
  const [activityTick, setActivityTick] = useState(0);

  const bumpActivity = useCallback(() => {
    setExpiringOpen(false);
    setActivityTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      setExpiringOpen(false);
      return;
    }

    let lastRecorded = Date.now();
    const onUserActivity = () => {
      const now = Date.now();
      if (now - lastRecorded < 5000) return;
      lastRecorded = now;
      setExpiringOpen(false);
      setActivityTick((n) => n + 1);
    };

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    events.forEach((evt) => window.addEventListener(evt, onUserActivity, { passive: true }));
    return () => {
      events.forEach((evt) => window.removeEventListener(evt, onUserActivity));
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const warnTimer = window.setTimeout(() => {
      setExpiringOpen(true);
    }, warnAfterMs);
    const expireTimer = window.setTimeout(() => {
      setExpiringOpen(false);
      void onTimeout();
    }, expireAfterMs);

    return () => {
      window.clearTimeout(warnTimer);
      window.clearTimeout(expireTimer);
    };
  }, [enabled, activityTick, warnAfterMs, expireAfterMs, onTimeout]);

  return {
    expiringOpen,
    dismissExpiring: bumpActivity,
  };
}
