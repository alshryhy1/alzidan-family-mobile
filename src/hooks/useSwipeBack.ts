import { useMemo, useRef } from 'react';
import { PanResponder, type GestureResponderHandlers } from 'react-native';

const SWIPE_BACK_DX = 48;
const SWIPE_BACK_RATIO = 1.15;

/**
 * Horizontal swipe (left or right) runs the same action as the back button.
 * Capture wins over nested vertical ScrollViews when the gesture is clearly horizontal.
 */
export function useSwipeBack(onBack?: (() => void) | null): GestureResponderHandlers | null {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: (_evt, gesture) => {
          if (!onBackRef.current) return false;
          return (
            Math.abs(gesture.dx) > 10 &&
            Math.abs(gesture.dx) > Math.abs(gesture.dy) * SWIPE_BACK_RATIO
          );
        },
        onMoveShouldSetPanResponderCapture: (_evt, gesture) => {
          if (!onBackRef.current) return false;
          return (
            Math.abs(gesture.dx) > 14 &&
            Math.abs(gesture.dx) > Math.abs(gesture.dy) * SWIPE_BACK_RATIO
          );
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_evt, gesture) => {
          if (!onBackRef.current) return;
          if (Math.abs(gesture.dx) < SWIPE_BACK_DX) return;
          onBackRef.current();
        },
      }),
    [],
  );

  if (!onBack) return null;
  return responder.panHandlers;
}
