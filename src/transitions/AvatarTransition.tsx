import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ComponentRef,
    type ReactNode,
} from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";

import { RADIUS } from "@/constants/radius";
import { useTheme } from "@/theme/ThemeProvider";

export const AVATAR_SIZE = 84;

type Point = { x: number; y: number };

type FlyArgs = {
  to: Point;
  letter: string;
  imageUri?: string;
  onLanded: () => void;
};

type Flight = {
  from: Point;
  to: Point;
  origin: Point;
  letter: string;
  imageUri?: string;
};

type AvatarTransitionValue = {
  setSource: (point: Point) => void;
  fly: (args: FlyArgs) => void;
};

const AvatarTransitionContext = createContext<AvatarTransitionValue | null>(null);

function FlyingAvatar({
  flight,
  onDone,
}: {
  flight: Flight;
  onDone: () => void;
}) {
  const { colors } = useTheme();
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onDone();
    });
  }, [progress, onDone]);

  const fromX = flight.from.x - flight.origin.x;
  const fromY = flight.from.y - flight.origin.y;
  const toX = flight.to.x - flight.origin.x;
  const toY = flight.to.y - flight.origin.y;

  return (
    <Animated.View
      style={[
        styles.flying,
        {
          backgroundColor: colors.primary,
          transform: [
            { perspective: 800 },
            {
              translateX: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [fromX, toX],
              }),
            },
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [fromY, toY],
              }),
            },
            {
              rotateY: progress.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: ["0deg", "-100deg", "0deg"],
              }),
            },
          ],
        },
      ]}
    >
      {flight.imageUri ? (
        <Image source={{ uri: flight.imageUri }} style={styles.flyingImage} />
      ) : (
        <Text style={[styles.letter, { color: colors.onPrimary }]}>
          {flight.letter}
        </Text>
      )}
    </Animated.View>
  );
}

export function AvatarTransitionProvider({ children }: { children: ReactNode }) {
    const { colors } = useTheme();
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const sourceRef = useRef<Point | null>(null);
  const landedRef = useRef<(() => void) | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);

  const setSource = useCallback((point: Point) => {
    sourceRef.current = point;
  }, []);

  const fly = useCallback(({ to, letter, imageUri, onLanded }: FlyArgs) => {
    const from = sourceRef.current;
    sourceRef.current = null;

    const root = rootRef.current;
    if (!from || !root) {
      onLanded();
      return;
    }

    root.measureInWindow((ox, oy) => {
      landedRef.current = onLanded;
      setFlight({ from, to, letter, imageUri, origin: { x: ox, y: oy } });
    });
  }, []);

  const handleDone = useCallback(() => {
    landedRef.current?.();
    landedRef.current = null;
    setFlight(null);
  }, []);

  const value = useMemo(() => ({ setSource, fly }), [setSource, fly]);

  return (
    <AvatarTransitionContext.Provider value={value}>
      <View
        ref={rootRef}
        collapsable={false}
        style={[styles.root, { backgroundColor: colors.background }]}
      >
        {children}
        {flight && <FlyingAvatar flight={flight} onDone={handleDone} />}
      </View>
    </AvatarTransitionContext.Provider>
  );
}

export function useAvatarTransition() {
  const value = useContext(AvatarTransitionContext);
  if (!value) {
    throw new Error("useAvatarTransition must be used inside AvatarTransitionProvider");
  }
  return value;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flying: {
    position: "absolute",
    left: 0,
    top: 0,
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    pointerEvents: "none",
  },
  flyingImage: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  },
  letter: { fontSize: 32, fontWeight: "600" },
});