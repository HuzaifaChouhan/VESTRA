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

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string, name?: string) => Promise<AuthResult>;
  signInWithGoogle: () => Promise<AuthResult>;
  signOut: () => Promise<{ error: string | null }>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const inFlightOAuth = new Map<string, Promise<AuthResult>>();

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
      errorDescription: get("error_description") ?? get("error"),
    };
  } catch {
    return {
      code: null,
      accessToken: null,
      refreshToken: null,
      errorDescription: null,
    };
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

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setSession(null);
      setIsLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) {
          setSession(data.session ?? null);
        }
      })
      .catch((err) => {
        console.warn("Failed to restore auth session:", err);
      })
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        setSession(nextSession);
        setIsLoading(false);
      }
    });

    // Fallback Linking listener for OAuth redirects on native (cold start + background).
    let linkingSub: ReturnType<typeof Linking.addEventListener> | undefined;
    if (Platform.OS !== "web") {
      const handleFallbackUrl = (url: string | null) => {
        try {
          if (!mounted || !url || !hasOAuthCallbackData(url)) return;
          void completeOAuthFromUrl(url).then((res) => {
            if (mounted && res.error) {
              Alert.alert("Google sign-in failed", res.error);
            }
          });
        } catch (err) {
          console.warn("OAuth redirect handling error:", err);
        }
      };

      Linking.getInitialURL()
        .then(handleFallbackUrl)
        .catch(() => {});

      linkingSub = Linking.addEventListener("url", (event) => {
        handleFallbackUrl(event?.url ?? null);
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

  async function signOut(): Promise<{ error: string | null }> {
    const { error } = await supabase.auth.signOut();
    return { error: error ? error.message : null };
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        isLoading,
        signIn,
        signUp,
        signInWithGoogle,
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
