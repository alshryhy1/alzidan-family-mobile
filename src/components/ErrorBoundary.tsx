import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type ErrorBoundaryProps = {
  children: ReactNode;
};

type ErrorBoundaryState = {
  failed: boolean;
};

/**
 * Fail-open UI for JS exceptions so a render throw is a screen, not a process kill.
 * Colors are hardcoded so this still mounts if theme or native modules fail.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('[launch] ErrorBoundary caught', error?.message, info?.componentStack);
  }

  private retry = () => {
    this.setState({ failed: false });
  };

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <View accessibilityLabel="عائلة الزيدان" style={styles.shell}>
        <Text style={styles.brand}>عائلة الزيدان</Text>
        <Text style={styles.title}>تعذر فتح الشاشة</Text>
        <Text style={styles.body}>حدث خطأ غير متوقع. يمكنك المحاولة مرة أخرى دون إغلاق التطبيق.</Text>
        <Pressable onPress={this.retry} style={styles.button}>
          <Text style={styles.buttonLabel}>إعادة المحاولة</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  shell: {
    alignItems: 'center',
    backgroundColor: '#1E2925',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  brand: {
    color: '#E8D5A3',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 18,
    writingDirection: 'rtl',
  },
  title: {
    color: '#E8D5A3',
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  body: {
    color: '#F3EBD9',
    fontSize: 16,
    lineHeight: 26,
    marginTop: 12,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  button: {
    backgroundColor: '#2F4A43',
    borderColor: '#C4A35A',
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 22,
    paddingHorizontal: 28,
    paddingVertical: 14,
  },
  buttonLabel: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    writingDirection: 'rtl',
  },
});
