import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { checkAppStoreGate } from '../services/appStoreGate';
import { spacing, typography } from '../theme';
import { useThemePalette } from '../theme/ThemeContext';

type ForceUpdateGateProps = {
  children: ReactNode;
};

export function ForceUpdateGate({ children }: ForceUpdateGateProps) {
  const theme = useThemePalette();
  const p = {
    heroDeep: theme?.heroDeep || '#1E2925',
    goldSoft: theme?.goldSoft || '#E8D5A3',
    cream: theme?.cream || '#F3EBD9',
    primaryDark: theme?.primaryDark || '#2F4A43',
    gold: theme?.gold || '#C4A35A',
    white: theme?.white || '#FFFFFF',
  };
  const [blocked, setBlocked] = useState(false);
  const [storeUrl, setStoreUrl] = useState('https://apps.apple.com/sa/app/id6797335229');

  const inspect = async () => {
    try {
      const result = await checkAppStoreGate();
      setStoreUrl(result.storeUrl);
      setBlocked(Boolean(result.required));
    } catch {
      setBlocked(false);
    }
  };

  useEffect(() => {
    void inspect();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void inspect();
    });
    return () => sub.remove();
  }, []);

  const openStore = () => {
    const itms = storeUrl.replace(/^https:\/\/apps\.apple\.com/i, 'itms-apps://apps.apple.com');
    Linking.openURL(itms).catch(() => {
      Linking.openURL(storeUrl).catch(() => {});
    });
  };

  if (!blocked) return <>{children}</>;

  return (
    <View style={[styles.shell, { backgroundColor: p.heroDeep }]}>
      <View style={styles.panel}>
        <Text style={[styles.title, { color: p.goldSoft }]}>يوجد تحديث جديد</Text>
        <Text style={[styles.body, { color: p.cream }]}>
          هذه النسخة لم تعد تُستخدم. حدّث التطبيق من المتجر لتفتحه.
        </Text>
        <Pressable
          onPress={openStore}
          style={[styles.button, { backgroundColor: p.primaryDark, borderColor: p.gold }]}
        >
          <Text style={[styles.buttonLabel, { color: p.white }]}>تحديث التطبيق</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
  },
  panel: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  body: {
    fontSize: typography.body,
    lineHeight: 26,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  button: {
    alignSelf: 'center',
    borderRadius: 16,
    borderWidth: 1,
    marginTop: spacing.sm,
    paddingHorizontal: 28,
    paddingVertical: 14,
  },
  buttonLabel: {
    fontSize: 17,
    fontWeight: '800',
    writingDirection: 'rtl',
  },
});
