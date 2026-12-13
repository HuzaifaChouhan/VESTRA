import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Session, User } from "@supabase/supabase-js";
import { makeRedirectUri } from "expo-auth-session";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Alert, Platform } from "react-native";

import { isSupabaseConfigured, supabase } from "@/lib/supabase";

WebBrowser.maybeCompleteAuthSession();

type AuthResult = {
  error: string | null;
  needsEmailConfirmation?: boolean;
};

export type PasswordRecoveryState = "none" | "verifying" | "ready" | "expired";

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  recoveryState: PasswordRecoveryState;
  isPasswordRecovery: boolean;
  authNotice: string | null;
  clearAuthNotice: () => void;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string, name?: string) => Promise<AuthResult>;
  signInWithGoogle: () => Promise<AuthResult>;
  sendPasswordResetEmail: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
  finishPasswordRecovery: () => void;
  cancelPasswordRecovery: () => Promise<void>;
  deleteAccount: () => Promise<{ error: string | null }>;
  signOut: () => Promise<{ error: string | null }>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const RESET_PASSWORD_REDIRECT_URL = "vestra://reset-password";
const ITEM_PHOTOS_BUCKET = "item-photos";
const STORAGE_PAGE_SIZE = 100;
const CLEARABLE_STORAGE_KEYS = [
  "vestra.weatherCache.v1",
  "vestra.photoTutorialSeen.v1",
  "vestra.notifications",
] as const;
const inFlightOAuth = new Map<string, Promise<AuthResult>>();
const inFlightRecovery = new Map<string, Promise<PasswordRecoveryState>>();

function extractOAuthParams(url: string) {
  try {
    const [withoutHash, hash = ""] = url.split("#");
    const queryIndex = withoutHash.indexOf("?");
    const query = queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : "";
    const queryParams = new URLSearchParams(query);
    const hashParams = new URLSearchParams(hash);

    const get = (key: string) => hashParams.get(key) ?? queryParams.get(key);

    return {
      code: queryParams.get("code") ?? hashParams.get("code"),
      accessToken: get("access_token"),
      refreshToken: get("refresh_token"),
      type: get("type"),
      errorCode: get("error_code"),
      errorDescription: get("error_description") ?? get("error"),
    };
  } catch {
    return {
      code: null,
      accessToken: null,
      refreshToken: null,
      type: null,
      errorCode: null,
      errorDescription: null,
    };
  }
}

function isResetPasswordUrl(url: string): boolean {
  try {
    const parsed = Linking.parse(url);
    const path = (parsed.path ?? "").replace(/^\/+/, "").toLowerCase();
    const host = (parsed.hostname ?? "").toLowerCase();
    if (path === "reset-password" || host === "reset-password") {
      return true;
    }
    const params = extractOAuthParams(url);
    return params.type?.toLowerCase() === "recovery";
  } catch {
    return url.toLowerCase().includes("reset-password");
  }
}

function hasOAuthCallbackData(url: string): boolean {
  const params = extractOAuthParams(url);
  return Boolean(
    params.code ||
      (params.accessToken && params.refreshToken) ||
      params.errorDescription
  );
}

function completeRecoveryFromUrl(url: string): Promise<PasswordRecoveryState> {
  const existing = inFlightRecovery.get(url);
  if (existing) return existing;

  const task = (async (): Promise<PasswordRecoveryState> => {
    try {
      const params = extractOAuthParams(url);
      if (params.errorDescription || params.errorCode) {
        return "expired";
      }

      if (params.code) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(
          params.code
        );
        return error || !data.session ? "expired" : "ready";
      }

      if (params.accessToken && params.refreshToken) {
        const { data, error } = await supabase.auth.setSession({
          access_token: params.accessToken,
          refresh_token: params.refreshToken,
        });
        return error || !data.session ? "expired" : "ready";
      }

      if (Platform.OS === "web") {
        const { data } = await supabase.auth.getSession();
        return data.session ? "ready" : "expired";
      }

      return "expired";
    } catch {
      return "expired";
    }
  })();

  inFlightRecovery.set(url, task);
  return task;
}

function completeOAuthFromUrl(url: string): Promise<AuthResult> {
  const existing = inFlightOAuth.get(url);
  if (existing) return existing;

  const task = (async (): Promise<AuthResult> => {
    try {
      const params = extractOAuthParams(url);
      if (params.errorDescription) {
        return { error: params.errorDescription };
      }

      if (params.code) {
        const { error } = await supabase.auth.exchangeCodeForSession(
          params.code
        );
        return { error: error ? error.message : null };
      }

      if (params.accessToken && params.refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: params.accessToken,
          refresh_token: params.refreshToken,
        });
        return { error: error ? error.message : null };
      }

      return { error: "Sign in did not complete. Please try again." };
    } catch (err) {
      return {
        error:
          err instanceof Error
            ? err.message
            : "Could not complete Google sign-in.",
      };
    }
  })();

  inFlightOAuth.set(url, task);
  return task;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [recoveryState, setRecoveryState] =
    useState<PasswordRecoveryState>("none");
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setSession(null);
      setIsLoading(false);
      return;
    }

    let mounted = true;
    let initialCheckDone = false;

    const handleIncomingUrl = (url: string | null): boolean => {
      if (!mounted || !url) return false;

      if (isResetPasswordUrl(url)) {
        setRecoveryState("verifying");
        void completeRecoveryFromUrl(url).then((nextState) => {
          if (mounted) {
            setRecoveryState(nextState);
          }
        });
        return true;
      }

      if (hasOAuthCallbackData(url)) {
        void completeOAuthFromUrl(url).then((res) => {
          if (mounted && res.error) {
            Alert.alert("Google sign-in failed", res.error);
          }
        });
      }
      return false;
    };

    const initSessionPromise = supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) {
          setSession(data.session ?? null);
        }
      })
      .catch((err) => {
        console.warn("Failed to restore auth session:", err);
      });

    const initUrlPromise =
      Platform.OS === "web"
        ? Promise.resolve().then(() => {
            if (typeof window !== "undefined") {
              handleIncomingUrl(window.location.href);
            }
          })
        : Linking.getInitialURL()
            .then((url) => {
              handleIncomingUrl(url);
            })
            .catch(() => {});

    Promise.all([initSessionPromise, initUrlPromise]).finally(() => {
      initialCheckDone = true;
      if (mounted) {
        setIsLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryState("ready");
      }
      setSession(nextSession);
      if (initialCheckDone) {
        setIsLoading(false);
      }
    });

    let linkingSub: ReturnType<typeof Linking.addEventListener> | undefined;
    if (Platform.OS !== "web") {
      linkingSub = Linking.addEventListener("url", (event) => {
        try {
          handleIncomingUrl(event?.url ?? null);
        } catch (err) {
          console.warn("Deep link auth handling error:", err);
        }
      });
    }

    return () => {
      mounted = false;
      subscription.unsubscribe();
      linkingSub?.remove();
    };
  }, []);

  async function signIn(email: string, password: string): Promise<AuthResult> {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return { error: error ? error.message : null };
  }

  async function signUp(
    email: string,
    password: string,
    name?: string
  ): Promise<AuthResult> {
    const trimmedName = name?.trim();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: trimmedName ? { data: { name: trimmedName } } : undefined,
    });

    if (error) {
      return { error: error.message };
    }

    return {
      error: null,
      needsEmailConfirmation: !data.session,
    };
  }

  async function signInWithGoogle(): Promise<AuthResult> {
    let tempSub: ReturnType<typeof Linking.addEventListener> | undefined;

    try {
      const redirectTo = makeRedirectUri({
        scheme: "vestra",
        path: "auth",
      });
      console.log("[GoogleAuth] redirectTo:", redirectTo);

      if (Platform.OS === "web") {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo },
        });
        return { error: error ? error.message : null };
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error) {
        return { error: error.message };
      }
      if (!data?.url) {
        return { error: "Could not start Google sign-in." };
      }

      let linkedUrl: string | null = null;
      tempSub = Linking.addEventListener("url", (event) => {
        try {
          if (event?.url && hasOAuthCallbackData(event.url)) {
            linkedUrl = event.url;
          }
        } catch {
          // Ignore malformed deep link URLs inside the listener.
        }
      });

      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectTo
      );

      if (result.type === "success" && result.url) {
        return await completeOAuthFromUrl(result.url);
      }

      // Give Android Linking events a brief moment to arrive after Custom Tab dismisses.
      if (!linkedUrl) {
        await new Promise((resolve) => setTimeout(resolve, 160));
      }

      if (linkedUrl) {
        return await completeOAuthFromUrl(linkedUrl);
      }

      if (result.type === "cancel" || result.type === "dismiss") {
        return { error: "Google sign-in was cancelled." };
      }

      return { error: "Google sign-in could not be completed. Please try again." };
    } catch (err) {
      return {
        error:
          err instanceof Error
            ? err.message
            : "Could not complete Google sign-in.",
      };
    } finally {
      tempSub?.remove();
    }
  }

  async function sendPasswordResetEmail(
    email: string
  ): Promise<{ error: string | null }> {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: RESET_PASSWORD_REDIRECT_URL,
    });
    return { error: error ? error.message : null };
  }

  async function updatePassword(
    password: string
  ): Promise<{ error: string | null }> {
    const { error } = await supabase.auth.updateUser({ password });
    return { error: error ? error.message : null };
  }

  function finishPasswordRecovery() {
    setRecoveryState("none");
  }

  async function cancelPasswordRecovery(): Promise<void> {
    setRecoveryState("none");
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore sign-out errors when leaving expired/cancelled recovery.
    }
  }

  function clearAuthNotice() {
    setAuthNotice(null);
  }

  async function deleteAllUserPhotos(userId: string): Promise<boolean> {
    const foldersToList: string[] = [userId];
    const filePaths: string[] = [];

    while (foldersToList.length > 0) {
      const folder = foldersToList.shift()!;
      let offset = 0;

      while (true) {
        const { data, error: listError } = await supabase.storage
          .from(ITEM_PHOTOS_BUCKET)
          .list(folder, { limit: STORAGE_PAGE_SIZE, offset });

        if (listError) {
          console.error("[DeleteAccount] storage.list failed:", {
            folder,
            message: listError.message,
            name: listError.name,
          });
          return false;
        }

        const entries = data ?? [];
        for (const entry of entries) {
          if (!entry.name) continue;
          const fullPath = `${folder}/${entry.name}`;
          if (entry.id === null) {
            foldersToList.push(fullPath);
          } else {
            filePaths.push(fullPath);
          }
        }

        if (entries.length < STORAGE_PAGE_SIZE) {
          break;
        }
        offset += STORAGE_PAGE_SIZE;
      }
    }

    for (let i = 0; i < filePaths.length; i += STORAGE_PAGE_SIZE) {
      const chunk = filePaths.slice(i, i + STORAGE_PAGE_SIZE);
      const { error: removeError } = await supabase.storage
        .from(ITEM_PHOTOS_BUCKET)
        .remove(chunk);

      if (removeError) {
        console.error("[DeleteAccount] storage.remove failed:", {
          message: removeError.message,
          name: removeError.name,
        });
        return false;
      }
    }

    return true;
  }

  async function deleteAccount(): Promise<{ error: string | null }> {
    const currentUserId = session?.user?.id ?? null;
    if (!currentUserId) {
      console.error("[DeleteAccount] No active user session.");
      return { error: "Couldn't delete your account. Please try again." };
    }

    try {
      const photosDeleted = await deleteAllUserPhotos(currentUserId);
      if (!photosDeleted) {
        return { error: "Couldn't delete your account. Please try again." };
      }

      const { error: rpcError } = await supabase.rpc("delete_my_account");
      if (rpcError) {
        console.error("[DeleteAccount] supabase.rpc('delete_my_account') failed:", {
          message: rpcError.message,
          details: rpcError.details,
          code: rpcError.code,
          hint: rpcError.hint,
        });
        return { error: "Couldn't delete your account. Please try again." };
      }

      try {
        await AsyncStorage.multiRemove([
          ...CLEARABLE_STORAGE_KEYS,
          `vestra.getStartedDismissed.v1:${currentUserId}`,
        ]);
      } catch {
        // Ignore AsyncStorage cleanup errors so sign-out still completes.
      }

      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Fallback to resetting local session state directly if signOut throws.
      }

      setRecoveryState("none");
      setSession(null);
      setAuthNotice("Your account has been deleted.");
      return { error: null };
    } catch (err) {
      console.error("[DeleteAccount] Unexpected error:", err);
      return { error: "Couldn't delete your account. Please try again." };
    }
  }

  async function signOut(): Promise<{ error: string | null }> {
    setRecoveryState("none");
    const { error } = await supabase.auth.signOut();
    return { error: error ? error.message : null };
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        isLoading,
        recoveryState,
        isPasswordRecovery: recoveryState !== "none",
        authNotice,
        clearAuthNotice,
        signIn,
        signUp,
        signInWithGoogle,
        sendPasswordResetEmail,
        updatePassword,
        finishPasswordRecovery,
        cancelPasswordRecovery,
        deleteAccount,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return value;
}
