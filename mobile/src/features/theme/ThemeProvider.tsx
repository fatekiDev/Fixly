import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { Platform, useColorScheme } from "react-native";
import * as SecureStore from "expo-secure-store";
import { darkColors, lightColors, type ThemeColors } from "@/constants/theme";

export type { ThemeColors } from "@/constants/theme";
export type ThemePreference = "system" | "light" | "dark";

type ThemeContextValue = {
  colors: ThemeColors;
  preference: ThemePreference;
  scheme: "light" | "dark";
  setPreference: (preference: ThemePreference) => Promise<void>;
};

const STORAGE_KEY = "fixly.theme.preference";
const ThemeContext = createContext<ThemeContextValue | null>(null);

function isThemePreference(value: string | null): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

async function readPreference() {
  if (Platform.OS === "web") {
    return globalThis.localStorage?.getItem(STORAGE_KEY) ?? null;
  }
  return SecureStore.getItemAsync(STORAGE_KEY);
}

async function storePreference(preference: ThemePreference) {
  if (Platform.OS === "web") {
    globalThis.localStorage?.setItem(STORAGE_KEY, preference);
    return;
  }
  await SecureStore.setItemAsync(STORAGE_KEY, preference);
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [isHydrated, setIsHydrated] = useState(false);
  const preferenceChanged = useRef(false);

  useEffect(() => {
    let active = true;
    void readPreference()
      .then((stored) => {
        if (active) {
          if (!preferenceChanged.current && isThemePreference(stored)) {
            setPreferenceState(stored);
          }
          setIsHydrated(true);
        }
      })
      .catch((error: unknown) => {
        console.error("No se pudo cargar la preferencia de apariencia.", error);
        if (active) {
          setIsHydrated(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback(async (next: ThemePreference) => {
    preferenceChanged.current = true;
    await storePreference(next);
    setPreferenceState(next);
  }, []);

  const scheme =
    preference === "system"
      ? isHydrated && systemScheme === "dark"
        ? "dark"
        : "light"
      : preference;
  const colors = useMemo(
    () => (scheme === "dark" ? darkColors : lightColors),
    [scheme],
  );
  const value = useMemo(
    () => ({ colors, preference, scheme, setPreference }),
    [colors, preference, scheme, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error("useTheme debe usarse dentro de ThemeProvider.");
  }
  return value;
}

export function useThemedStyles<T>(createStyles: (colors: ThemeColors) => T) {
  const { colors } = useTheme();
  return useMemo(() => createStyles(colors), [colors, createStyles]);
}
