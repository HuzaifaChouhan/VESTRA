import type { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { useCallback, useEffect, useState } from "react";

const WEATHER_CACHE_KEY = "vestra.weatherCache.v1";
const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 5000;

export type WeatherDisplay = {
  text: string;
  icon: keyof typeof Ionicons.glyphMap;
  tempC: number;
  conditionLabel: string;
  isRainy: boolean;
};

type CachedWeather = WeatherDisplay & {
  fetchedAt: number;
};

type OpenMeteoResponse = {
  current?: {
    time?: string;
    temperature_2m?: number;
    weather_code?: number;
  };
  hourly?: {
    time?: string[];
    precipitation_probability?: number[];
  };
};

function describeWeatherCode(code: number): {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  isRainy: boolean;
} {
  if (code === 0) {
    return { label: "Sunny", icon: "sunny-outline", isRainy: false };
  }
  if (code === 1) {
    return { label: "Mostly clear", icon: "sunny-outline", isRainy: false };
  }
  if (code === 2) {
    return {
      label: "Partly cloudy",
      icon: "partly-sunny-outline",
      isRainy: false,
    };
  }
  if (code === 3) {
    return { label: "Cloudy", icon: "cloudy-outline", isRainy: false };
  }
  if (code === 45 || code === 48) {
    return { label: "Foggy", icon: "cloudy-outline", isRainy: false };
  }
  if ([51, 53, 55, 56, 57].includes(code)) {
    return { label: "Drizzle", icon: "rainy-outline", isRainy: true };
  }
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return { label: "Rain", icon: "rainy-outline", isRainy: true };
  }
  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return { label: "Snow", icon: "snow-outline", isRainy: false };
  }
  if ([95, 96, 99].includes(code)) {
    return { label: "Storm", icon: "thunderstorm-outline", isRainy: true };
  }
  return { label: "Cloudy", icon: "cloudy-outline", isRainy: false };
}

function pickOutfitRecommendation(
  tempC: number,
  rainChance: number,
  isRainy: boolean
): string {
  if (isRainy || rainChance >= 45) {
    return tempC <= 15 ? "Rain jacket recommended" : "Umbrella recommended";
  }
  if (tempC <= 8) return "Heavy coat recommended";
  if (tempC <= 16) return "Warm layer recommended";
  if (tempC <= 23) return "Light jacket recommended";
  if (tempC <= 28) return "Light layers recommended";
  return "Breathable fit recommended";
}

function resolveCurrentRainChance(data: OpenMeteoResponse): number {
  const times = data.hourly?.time ?? [];
  const probs = data.hourly?.precipitation_probability ?? [];
  const currentTime = data.current?.time;

  if (currentTime && times.length === probs.length && times.length > 0) {
    const hourPrefix = currentTime.slice(0, 13);
    const matchIndex = times.findIndex((t) => t.startsWith(hourPrefix));
    if (matchIndex >= 0 && typeof probs[matchIndex] === "number") {
      return probs[matchIndex];
    }
  }

  return typeof probs[0] === "number" ? probs[0] : 0;
}

async function readValidCache(): Promise<WeatherDisplay | null> {
  try {
    const raw = await AsyncStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedWeather>;
    if (
      typeof parsed.text === "string" &&
      typeof parsed.icon === "string" &&
      typeof parsed.tempC === "number" &&
      typeof parsed.conditionLabel === "string" &&
      typeof parsed.isRainy === "boolean" &&
      typeof parsed.fetchedAt === "number" &&
      Date.now() - parsed.fetchedAt < WEATHER_CACHE_TTL_MS
    ) {
      return {
        text: parsed.text,
        icon: parsed.icon as WeatherDisplay["icon"],
        tempC: parsed.tempC,
        conditionLabel: parsed.conditionLabel,
        isRainy: parsed.isRainy,
      };
    }
  } catch {
    // Ignore corrupt cache entries and fetch fresh weather.
  }
  return null;
}

async function writeCache(display: WeatherDisplay): Promise<void> {
  try {
    const payload: CachedWeather = {
      ...display,
      fetchedAt: Date.now(),
    };
    await AsyncStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Cache failure should not block rendering live weather.
  }
}

async function fetchOpenMeteo(
  latitude: number,
  longitude: number
): Promise<WeatherDisplay> {
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(String(latitude))}` +
    `&longitude=${encodeURIComponent(String(longitude))}` +
    `&current=temperature_2m,weather_code` +
    `&hourly=precipitation_probability` +
    `&forecast_days=1&timezone=auto`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Weather request failed (${response.status})`);
    }

    const data = (await response.json()) as OpenMeteoResponse;
    const temp = data.current?.temperature_2m;
    const code = data.current?.weather_code;

    if (typeof temp !== "number" || typeof code !== "number") {
      throw new Error("Incomplete weather payload");
    }

    const rainChance = Math.max(
      0,
      Math.min(100, Math.round(resolveCurrentRainChance(data)))
    );
    const { label, icon, isRainy } = describeWeatherCode(code);
    const recommendation = pickOutfitRecommendation(temp, rainChance, isRainy);
    const roundedTemp = Math.round(temp);

    const parts = [`${roundedTemp}°C`, label];
    if (rainChance >= 20 || isRainy) {
      parts.push(`${rainChance}% rain`);
    }
    parts.push(recommendation);

    return {
      text: parts.join(" · "),
      icon,
      tempC: roundedTemp,
      conditionLabel: label,
      isRainy: isRainy || rainChance >= 45,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Loads current weather from Open-Meteo for the device's location, caching
 * results for 30 minutes and returning `null` if permission is denied or the
 * fetch fails.
 */

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const id = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(id);
        resolve(value);
      },
      () => {
        clearTimeout(id);
        resolve(null);
      }
    );
  });
}

export function useLocalWeather() {
  const [weather, setWeather] = useState<WeatherDisplay | null>(null);

  const loadWeather = useCallback(async (force = false) => {
    try {
      const existing = await Location.getForegroundPermissionsAsync();
      let granted = existing.status === "granted";

      if (!granted && existing.canAskAgain) {
        const requested = await Location.requestForegroundPermissionsAsync();
        granted = requested.status === "granted";
      }

      if (!granted) {
        setWeather(null);
        return;
      }

      if (!force) {
        const cached = await readValidCache();
        if (cached) {
          setWeather(cached);
          return;
        }
      }

      // Last known position is instant; only wait briefly for a fresh GPS fix.
      let position: Location.LocationObject | null =
        await Location.getLastKnownPositionAsync().catch(() => null);

      if (!position) {
        position = await withTimeout(
          Location.getCurrentPositionAsync({
            accuracy: Location.LocationAccuracy.Balanced,
          }),
          4000
        );
      }

      if (!position) {
        if (!force) setWeather(null);
        return;
      }

      const display = await fetchOpenMeteo(
        position.coords.latitude,
        position.coords.longitude
      );
      await writeCache(display);
      setWeather(display);
    } catch {
      if (!force) setWeather(null);
    }
  }, []);

  useEffect(() => {
    void loadWeather();
  }, [loadWeather]);

  return { weather, refreshWeather: loadWeather };
}
