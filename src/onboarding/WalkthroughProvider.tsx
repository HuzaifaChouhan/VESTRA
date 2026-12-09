import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const WALKTHROUGH_STORAGE_KEY = "hasSeenWalkthrough";

type WalkthroughContextValue = {
  hasSeenWalkthrough: boolean;
  isLoaded: boolean;
  completeWalkthrough: () => Promise<void>;
};

const WalkthroughContext = createContext<WalkthroughContextValue | null>(null);

/** Tracks once-per-device walkthrough completion in AsyncStorage. */
export function WalkthroughProvider({ children }: { children: ReactNode }) {
  const [hasSeenWalkthrough, setHasSeenWalkthrough] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(WALKTHROUGH_STORAGE_KEY)
      .then((value) => {
        if (!cancelled) {
          setHasSeenWalkthrough(value === "true");
          setIsLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const completeWalkthrough = useCallback(async () => {
    setHasSeenWalkthrough(true);
    try {
      await AsyncStorage.setItem(WALKTHROUGH_STORAGE_KEY, "true");
    } catch {
      // Non-fatal: in-memory flag still transitions cleanly to auth.
    }
  }, []);

  return (
    <WalkthroughContext.Provider
      value={{ hasSeenWalkthrough, isLoaded, completeWalkthrough }}
    >
      {children}
    </WalkthroughContext.Provider>
  );
}

export function useWalkthrough() {
  const value = useContext(WalkthroughContext);
  if (!value) {
    throw new Error("useWalkthrough must be used inside WalkthroughProvider");
  }
  return value;
}
