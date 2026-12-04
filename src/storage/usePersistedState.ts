import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

export function usePersistedState<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(initialValue);
  const [loaded, setLoaded] = useState(false);

  // 1. On start: read the saved value, if there is one.
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((stored) => {
        if (stored !== null) setValue(JSON.parse(stored));
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [key]);

  // 2. Whenever the value changes (after loading): save it.
  useEffect(() => {
    if (loaded) {
      AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
    }
  }, [key, value, loaded]);

  return [value, setValue, loaded] as const;
}