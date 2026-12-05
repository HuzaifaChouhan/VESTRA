import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type SetStateAction,
} from "react";

export function usePersistedState<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(initialValue);
  const [loaded, setLoaded] = useState(false);

  const loadedKeyRef = useRef<string | null>(null);
  const dirtyRef = useRef(false);
  const initialValueRef = useRef(initialValue);
  initialValueRef.current = initialValue;

  // 1. On start (or key change): read the saved value, if there is one.
  useEffect(() => {
    let cancelled = false;
    loadedKeyRef.current = null;
    dirtyRef.current = false;
    setLoaded(false);

    (async () => {
      try {
        const stored = await AsyncStorage.getItem(key);
        if (cancelled) return;
        if (stored !== null) {
          setValue(JSON.parse(stored) as T);
        } else {
          setValue(initialValueRef.current);
        }
      } catch (error) {
        console.warn(`Failed to load persisted state for "${key}":`, error);
      } finally {
        if (!cancelled) {
          loadedKeyRef.current = key;
          setLoaded(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [key]);

  // 2. Persist whenever the value was modified after loading.
  useEffect(() => {
    if (!loaded || loadedKeyRef.current !== key || !dirtyRef.current) {
      return;
    }

    AsyncStorage.setItem(key, JSON.stringify(value)).catch((error) => {
      console.warn(`Failed to save persisted state for "${key}":`, error);
    });
  }, [key, value, loaded]);

  const setPersistedValue = useCallback((next: SetStateAction<T>) => {
    dirtyRef.current = true;
    setValue(next);
  }, []);

  return [value, setPersistedValue, loaded] as const;
}