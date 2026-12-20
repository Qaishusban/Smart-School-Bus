import { useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { createInboxRefreshGate } from './inboxRefreshGate';

// Push is the primary signal. A short, focus-only fallback also refreshes
// in-app-only events and devices whose push permission is off.
export const INBOX_FALLBACK_MS = 8000;

export function useLiveInboxRefresh(
  fetchInbox: (manual: boolean) => Promise<void>,
  accountKey: string,
) {
  const latest = useRef(fetchInbox);
  latest.current = fetchInbox;
  const gateRef = useRef<ReturnType<typeof createInboxRefreshGate> | null>(null);

  useFocusEffect(useCallback(() => {
    if (!accountKey) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const gate = createInboxRefreshGate(
      manual => latest.current(manual),
      () => live && AppState.currentState !== 'background' && AppState.currentState !== 'inactive',
    );
    gateRef.current = gate;

    async function tick() {
      try {
        await gate.refresh();
      } catch (error) {
        console.log('Inbox refresh failed:', error);
      } finally {
        if (live) timer = setTimeout(() => void tick(), INBOX_FALLBACK_MS);
      }
    }

    const signal = () => {
      void gate.refresh().catch(error => console.log('Inbox refresh failed:', error));
    };
    void tick();
    const state = AppState.addEventListener('change', next => {
      if (next === 'active') signal();
    });
    const push = Notifications.addNotificationReceivedListener(signal);

    return () => {
      live = false;
      if (timer !== undefined) clearTimeout(timer);
      state.remove();
      push.remove();
      gate.stop();
      if (gateRef.current === gate) gateRef.current = null;
    };
  }, [accountKey]));

  return useCallback((manual = false) =>
    gateRef.current?.refresh(manual) ?? Promise.resolve(), []);
}
