import { AuthProvider, useAuth } from "@/auth/AuthProvider";
import { RADIUS } from "@/constants/radius";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  WalkthroughProvider,
  useWalkthrough,
} from "@/onboarding/WalkthroughProvider";
import { OutfitsProvider } from "@/outfits/OutfitsProvider";
import { ProfileProvider } from "@/profile/ProfileProvider";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { AvatarTransitionProvider } from "@/transitions/AvatarTransition";
import { WardrobeProvider } from "@/wardrobe/WardrobeProvider";
import { Stack } from "expo-router";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationThemeProvider,
} from "expo-router/react-navigation";
import { StyleSheet, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

function RootStack() {
  const { colors, isDark } = useTheme();
  const { session, isLoading, isPasswordRecovery } = useAuth();
  const { hasSeenWalkthrough, isLoaded: walkthroughLoaded } = useWalkthrough();

  if (!isSupabaseConfigured) {
    return (
      <View style={[styles.setupContainer, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.setupCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.setupTitle, { color: colors.text }]}>
            Supabase setup needed
          </Text>
          <Text style={[styles.setupText, { color: colors.textMuted }]}>
            Create a .env file in the Vestra folder (copied from .env.example) with
            EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart
            Expo with npx expo start -c.
          </Text>
        </View>
      </View>
    );
  }

  if (isLoading || !walkthroughLoaded) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  const isSignedIn = Boolean(session);
  const signedOutRoute = hasSeenWalkthrough ? "/auth" : "/walkthrough";
  const activeRedirect = isPasswordRecovery
    ? "/reset-password"
    : isSignedIn
      ? "/"
      : signedOutRoute;

  const base = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      primary: colors.primary,
    },
  };

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <Stack
        screenOptions={{
          headerShown: false,
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Protected
          guard={isSignedIn && !isPasswordRecovery}
          redirectTo={activeRedirect}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="add-item"
            options={{ headerShown: true, title: "Add item" }}
          />
          <Stack.Screen
            name="item/[id]"
            options={{ headerShown: false, title: "Item" }}
          />
          <Stack.Screen
            name="create-outfit"
            options={{ headerShown: true, title: "Create outfit" }}
          />
          <Stack.Screen
            name="outfit/[id]"
            options={{ headerShown: true, title: "Outfit" }}
          />
          <Stack.Screen
            name="edit-profile"
            options={{
              headerShown: true,
              title: "Edit profile",
              animation: "fade",
            }}
          />
          <Stack.Screen
            name="notifications"
            options={{ headerShown: true, title: "Notifications" }}
          />
          <Stack.Screen
            name="privacy"
            options={{ headerShown: true, title: "Privacy" }}
          />
          <Stack.Screen
            name="help"
            options={{ headerShown: true, title: "Help and support" }}
          />
        </Stack.Protected>

        <Stack.Protected
          guard={!isSignedIn && !hasSeenWalkthrough && !isPasswordRecovery}
          redirectTo={activeRedirect}
        >
          <Stack.Screen
            name="walkthrough"
            options={{ animation: "fade" }}
          />
        </Stack.Protected>

        <Stack.Protected
          guard={!isSignedIn && hasSeenWalkthrough && !isPasswordRecovery}
          redirectTo={activeRedirect}
        >
          <Stack.Screen
            name="auth"
            options={{ animation: "fade" }}
          />
        </Stack.Protected>

        <Stack.Protected
          guard={isPasswordRecovery}
          redirectTo={isSignedIn ? "/" : signedOutRoute}
        >
          <Stack.Screen
            name="reset-password"
            options={{ animation: "fade" }}
          />
        </Stack.Protected>
      </Stack>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider>
        <WalkthroughProvider>
          <AuthProvider>
            <ProfileProvider>
              <WardrobeProvider>
                <OutfitsProvider>
                  <AvatarTransitionProvider>
                    <RootStack />
                  </AvatarTransitionProvider>
                </OutfitsProvider>
              </WardrobeProvider>
            </ProfileProvider>
          </AuthProvider>
        </WalkthroughProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  setupContainer: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  setupCard: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    padding: 20,
    gap: 10,
  },
  setupTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  setupText: {
    fontSize: 14,
    lineHeight: 21,
  },
});