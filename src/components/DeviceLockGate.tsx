import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  canUseDeviceLock,
  ensureLocalUnlock,
  isDeviceLockEnabled,
  subscribeDeviceLock,
} from '../services/deviceLock';
import { hasBoundSessionPhone } from '../services/deviceAuth';
import { spacing, typography } from '../theme';
import { useThemePalette } from '../theme/ThemeContext';

type DeviceLockGateProps = {
  children: ReactNode;
};

export function DeviceLockGate({ children }: DeviceLockGateProps) {
  const theme = useThemePalette();
  const p = {
    heroDeep: theme?.heroDeep || '#1E2925',
    goldSoft: theme?.goldSoft || '#E8D5A3',
    cream: theme?.cream || '#F3EBD9',
    primaryDark: theme?.primaryDark || '#2F4A43',
    gold: theme?.gold || '#C4A35A',
    white: theme?.white || '#FFFFFF',
  };
  // Fail-open: reviewers have no bound session and must never sit behind Face ID.
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);

  const tryUnlock = async () => {
    setBusy(true);
    try {
      const [enabled, hasSession, available] = await Promise.all([
        isDeviceLockEnabled().catch(() => false),
        hasBoundSessionPhone().catch(() => false),
        canUseDeviceLock().catch(() => false),
      ]);
      if (!enabled || !hasSession || !available) {
        setBlocked(false);
        return;
      }
      const ok = await ensureLocalUnlock().catch(() => true);
      setBlocked(!ok);
    } catch {
      setBlocked(false);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void tryUnlock();
    let unsub = () => {};
    try {
      unsub = subscribeDeviceLock(() => {
        void hasBoundSessionPhone()
          .then((hasSession) => {
            if (hasSession) setBlocked(true);
          })
          .catch(() => setBlocked(false));
      });
    } catch {
      setBlocked(false);
    }
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void tryUnlock();
    });
    return () => {
      unsub();
      appSub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!blocked) return <>{children}</>;

  return (
    <View style={[styles.shell, { backgroundColor: p.heroDeep }]}>
      <View style={[styles.overlay, { backgroundColor: p.heroDeep }]}>
        <View style={styles.panel}>
          <Text style={[styles.title, { color: p.goldSoft }]}>افتح حسابك</Text>
          <Text style={[styles.hint, { color: p.cream }]}>
            الدخول ببصمة الوجه أو رمز الجهاز. لا تُرسل صورة الوجه خارج جهازك.
          </Text>
          <Pressable
            disabled={busy}
            onPress={() => {
              void tryUnlock();
            }}
            style={[styles.button, { backgroundColor: p.primaryDark, borderColor: p.gold }]}
          >
            <Text style={[styles.buttonLabel, { color: p.white }]}>
              {busy ? 'جاري الفتح...' : 'فتح'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 80,
  },
  panel: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  hint: {
    fontSize: typography.body,
    lineHeight: 24,
    marginTop: spacing.sm,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  button: {
    alignItems: 'center',
    borderRadius: 15,
    borderWidth: 1,
    marginTop: spacing.lg,
    minHeight: 48,
    justifyContent: 'center',
  },
  buttonLabel: {
    fontSize: typography.body,
    fontWeight: '800',
    writingDirection: 'rtl',
  },
});
