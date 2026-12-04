import { useSafeAreaInsets } from "react-native-safe-area-context";

export const TAB_BAR_HEIGHT = 70;
export const TAB_BAR_GAP = 12;
export const ADD_BUTTON_SIZE = 60;
export const ADD_BUTTON_RAISE = 26;

export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + ADD_BUTTON_RAISE + TAB_BAR_GAP + insets.bottom + 16;
}