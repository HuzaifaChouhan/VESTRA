import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, type StyleProp, type ViewStyle } from "react-native";

type FadeInUpProps = {
  children: ReactNode;
  delay?: number;
  duration?: number;
  tiltX?: number;
  turnY?: number;
  style?: StyleProp<ViewStyle>;
};

export function FadeInUp({
  children,
  delay = 0,
  duration = 380,
  tiltX = 0,
  turnY = 0,
  style,
}: FadeInUpProps) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [delay, duration, progress]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            { perspective: 800 },
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [18, 0],
              }),
            },
            {
              rotateX: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [`${tiltX}deg`, "0deg"],
              }),
            },
            {
              rotateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [`${turnY}deg`, "0deg"],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}