import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useEffect,
  type PropsWithChildren,
} from "react";
import type { AuthUser } from "@/types/users";
import {
  apiRequest,
  getStoredToken,
  registerWithProfilePhoto,
  replaceProfilePhoto,
  setStoredToken,
} from "@/features/api/apiClient";
import { getExpoPushToken } from "@/features/notifications/pushNotifications";

type AuthContextValue = {
  user: AuthUser | null;
  isRestoring: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (
    name: string,
    email: string,
    password: string,
    photoUri: string,
  ) => Promise<string | null>;
  updateProfilePhoto: (photoUri: string) => Promise<string | null>;
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const pushToken = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;
    getStoredToken()
      .then((token) => {
        if (!token) return null;
        return apiRequest<{ user: AuthUser }>("/api/auth/me", { token });
      })
      .then((result) => {
        if (mounted && result) setUser(result.user);
      })
      .catch(async () => {
        await setStoredToken(null);
      })
      .finally(() => {
        if (mounted) setIsRestoring(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (isRestoring || !user) return;

    let active = true;
    void (async () => {
      try {
        const sessionToken = await getStoredToken();
        if (!sessionToken) return;
        const expoPushToken = await getExpoPushToken(true);
        if (!active || !expoPushToken) return;
        pushToken.current = expoPushToken;
        await apiRequest("/api/push-tokens/register", {
          method: "POST",
          body: { token: expoPushToken },
          token: sessionToken,
        });
      } catch (error) {
        console.error("No se pudo registrar el dispositivo para notificaciones.", error);
      }
    })();

    return () => {
      active = false;
    };
  }, [isRestoring, user]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const normalizedEmail = email.trim().toLowerCase();
      try {
        const result = await apiRequest<{ token: string; user: AuthUser }>(
          "/api/auth/login",
          {
            method: "POST",
            token: null,
            body: { email: normalizedEmail, password },
          },
        );
        await setStoredToken(result.token);
        setUser(result.user);
        return null;
      } catch (error) {
        return error instanceof Error
          ? error.message
          : "No pudimos iniciar sesión.";
      }
    },
    [],
  );

  const signUp = useCallback(
    async (
      name: string,
      email: string,
      password: string,
      photoUri: string,
    ) => {
      const normalizedEmail = email.trim().toLowerCase();
      try {
        const result = await registerWithProfilePhoto(
          name.trim(),
          normalizedEmail,
          password,
          photoUri,
        );
        await setStoredToken(result.token);
        setUser(result.user);
        return null;
      } catch (error) {
        return error instanceof Error
          ? error.message
          : "No pudimos crear tu cuenta.";
      }
    },
    [],
  );

  const updateProfilePhoto = useCallback(async (photoUri: string) => {
    try {
      const result = await replaceProfilePhoto(photoUri);
      setUser(result.user);
      return null;
    } catch (error) {
      return error instanceof Error
        ? error.message
        : "No pudimos actualizar tu foto de perfil.";
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const result = await apiRequest<{ user: AuthUser }>("/api/auth/me");
    setUser(result.user);
  }, []);

  const signOut = useCallback(async () => {
    if (pushToken.current) {
      const currentPushToken = pushToken.current;
      pushToken.current = null;
      try {
        await apiRequest("/api/push-tokens/unregister", {
          method: "POST",
          body: { token: currentPushToken },
        });
      } catch (error) {
        console.error("No se pudo quitar el token push al cerrar sesión.", error);
      }
    }
    try {
      await setStoredToken(null);
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isRestoring,
      signIn,
      signUp,
      updateProfilePhoto,
      refreshUser,
      signOut,
    }),
    [user, isRestoring, signIn, signUp, updateProfilePhoto, refreshUser, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth debe usarse dentro de AuthProvider.");
  }

  return context;
}
